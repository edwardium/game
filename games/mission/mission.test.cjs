'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {createRoom,action,view,GameError} = require('./game.cjs');
const server = require('./server.cjs');

function setup(n=4) {
  const room = createRoom('123456789');
  const run = (p,a,d={},now=0) => action(room,p?.token || room.host,{action:a,round:room.round,...d},now);
  for (let i=0; i<n; i++) run(null,'join',{name:'نفر '+i});
  const start = () => run(null,'start',{minutes:5});
  if (n >= 4) start();
  return {room,run,start,players:room.players};
}
function roles(players) {
  const agent = players[0];
  const target = players.find(p => p.id===agent.card.target);
  const jury = players.filter(p => p!==agent && p!==target);
  return {agent,target,jury};
}
test('lobby boundaries, ownership, names, removal and leave',()=>{
  const {room,players,run,start} = setup(3);
  assert.throws(start,GameError);
  run(null,'join',{name:'کیان'});
  assert.throws(()=>run(null,'join',{name:'كيان'}),GameError);
  assert.throws(()=>run(players[0],'start',{minutes:5}),GameError);
  const removed = players[3];
  run(null,'remove',{id:removed.id});
  assert.throws(()=>run(removed,'state'),GameError);
  run(players[0],'leave');
  assert.equal(room.players.length,2);
});
test('twenty unique cards, one incoming target each, private views, fresh replay',()=>{
  const {room,players,run,start} = setup(20);
  assert.throws(()=>run(null,'join',{name:'نفر دیگر'}),GameError);
  assert.equal(new Set(players.map(p=>p.card.target)).size,20);
  const deck = new Set(players.map(p=>p.card.text));
  assert.equal(deck.size,20);
  const host = view(room,room.host);
  for (const p of players) {
    assert.notEqual(p.card.target,p.id);
    assert.ok(!JSON.stringify(host).includes(p.card.text));
    assert.ok(!JSON.stringify(host).includes(p.token));
    const s = view(room,p.token);
    assert.equal(s.mine.text,p.card.text);
    assert.ok(s.players.every(x=>!x.card && !x.token));
  }
  run(null,'finish');
  assert.equal(view(room,room.host).players[0].card.text,players[0].card.text);
  run(null,'replay');
  assert.throws(()=>run(null,'join',{name:'نفر دیگر'}),GameError);
  start();
  assert.ok(players.every(p=>!deck.has(p.card.text) && p.score===0));
  assert.throws(()=>run(players[0],'claim',{round:1}),GameError);
});
test('only target approves, no double claim, no counter-accusation after disclosure',()=>{
  const {room,players,run} = setup();
  const {agent,target,jury} = roles(players);
  run(agent,'claim');
  const id = view(room,target.token).tasks[0].id;
  assert.equal(view(room,jury[0].token).tasks.length,0);
  assert.throws(()=>run(jury[0],'vote',{id,yes:true}),GameError);
  assert.throws(()=>run(agent,'claim'),GameError);
  run(target,'vote',{id,yes:false});
  assert.throws(()=>run(target,'accuse',{id:agent.id,text:agent.card.text}),GameError);
  run(agent,'claim');
  const retry = agent.card.review.id;
  run(target,'vote',{id:retry,yes:true});
  assert.equal(agent.score,3);
  assert.throws(()=>run(target,'vote',{id:retry,yes:true}),GameError);
  assert.throws(()=>run(agent,'claim'),GameError);
});
test('anonymous jury, duplicate vote protection, review finishes after last vote',()=>{
  const {room,players,run} = setup();
  const {agent,target,jury} = roles(players);
  run(target,'accuse',{id:agent.id,text:agent.card.text});
  const task = view(room,jury[0].token).tasks[0];
  assert.deepEqual(Object.keys(task).sort(),['guess','id','kind','mission','until']);
  const vote = {id:task.id,yes:true};
  assert.throws(()=>run(target,'vote',vote),GameError);
  assert.throws(()=>run(agent,'vote',vote),GameError);
  assert.throws(()=>run(agent,'claim'),GameError);
  run(jury[0],'vote',vote);
  assert.throws(()=>run(jury[0],'vote',vote),GameError);
  run(null,'finish');
  assert.equal(room.phase,'review');
  assert.throws(()=>run(jury[0],'claim'),GameError);
  run(jury[1],'vote',vote);
  assert.equal(target.score,2);
  assert.equal(agent.card.status,'caught');
  assert.equal(room.phase,'final');
});
test('miss, tie and two guess limit',()=>{
  const {players,run} = setup();
  const {agent,target,jury} = roles(players);
  run(target,'accuse',{id:jury[0].id,text:'یک حدس'});
  const guess = {id:agent.id,text:'یک حدس دیگر'};
  run(target,'accuse',guess);
  const id = agent.card.review.id;
  run(jury[0],'vote',{id,yes:true});
  run(jury[1],'vote',{id,yes:false});
  assert.equal(target.score,-2);
  assert.equal(agent.card.status,'open');
  assert.throws(()=>run(target,'accuse',guess),GameError);
});
test('expiry, no votes, partial majority and automatic time limit',()=>{
  const {room,players,run} = setup();
  const {agent,target,jury} = roles(players);
  run(target,'accuse',{id:agent.id,text:'یک حدس'});
  run(null,'state',{},90000);
  assert.equal(target.score,0);
  run(target,'accuse',{id:agent.id,text:'حدس بعدی'},95000);
  run(jury[0],'vote',{id:agent.card.review.id,yes:true},100000);
  run(jury[1],'claim',{},290000);
  assert.equal(target.score,2);
  run(null,'state',{},300000);
  assert.equal(room.phase,'review');
  run(null,'state',{},380000);
  assert.equal(room.phase,'final');
  assert.equal(jury[1].score,0);
});
test('automatic reveal when all cards close',()=>{
  const {room,players,run} = setup(20);
  for (const agent of players) {
    run(agent,'claim');
    run(players.find(p=>p.id===agent.card.target),'vote',{id:agent.card.review.id,yes:true});
  }
  assert.equal(room.phase,'final');
  assert.ok(players.every(p=>p.score===3));
});
test('temporary HTTP server, assets, private access, 20 simultaneous joins',async t=>{
  await new Promise(resolve=>server.listen(0,'0.0.0.0',resolve));
  t.after(()=>server.close());
  const base = 'http://127.0.0.1:'+server.address().port;
  const post = (body,key='')=>fetch(base+'/api',{method:'POST',
    headers:{'Content-Type':'application/json',Authorization:key},body:JSON.stringify(body)});
  for (const path of ['/','/agent.svg','/app.js','/vazir.woff2','/game.css','/qrcode.js']) {
    const response = await fetch(base+path);
    assert.equal(response.status,200);
    assert.ok((await response.arrayBuffer()).byteLength>100);
  }
  assert.equal((await fetch(base+'/missions.cjs')).status,404);
  const {code,token} = await (await post({action:'create'})).json();
  assert.match(code,/^[1-9]\d{8}$/);
  assert.equal((await post({action:'state',code})).status,400);
  const joins = await Promise.all(Array.from({length:20},(_,i)=>
    post({code,action:'join',name:'مهمان '+i}).then(res=>res.json())));
  assert.equal(new Set(joins.map(x=>x.token)).size,20);
  const live = await (await post({action:'start',code,round:0,minutes:20},token)).json();
  assert.equal(live.phase,'live');
  assert.equal(live.players.length,20);
  assert.ok(!live.mine && !live.token && !live.players.some(p=>p.card || p.token));
});
