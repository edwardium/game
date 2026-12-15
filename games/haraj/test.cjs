'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {makeServer} = require('./server.cjs');
const {room,action,view,tick} = require('./auction.cjs');

test('local HTTP assets, room contract, capacity, authorization and private views',async t=>{
  const server = makeServer();
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(()=>{server.closeAllConnections();server.close();});
  const base = 'http://127.0.0.1:'+server.address().port;
  for (const path of ['/?room=1234567890','/qrcode.js','/vazir.woff2','/app.js','/case.svg','/style.css']) {
    const res = await fetch(base+path);
    assert.equal(res.status,200);
    assert.ok((await res.arrayBuffer()).byteLength>1000);
  }
  assert.equal((await fetch(base+'/server.cjs')).status,404);
  let code;
  async function send(action,token,extra={},status=200) {
    const res = await fetch(base+'/api',{method:'POST',
      headers:{'Content-Type':'application/json',...(token?{authorization:token}:{})},
      body:JSON.stringify({code,action,...extra})});
    const data = await res.json();
    assert.equal(res.status,status,JSON.stringify(data));
    return data;
  }
  const created = await send('create');
  code = created.code;
  const host = created.token;
  assert.match(code,/^\d{10}$/);
  assert.ok(created.url.endsWith(':'+server.address().port+'/?room='+code));
  await send('state',null,{},401);
  await send('join',null,{name:'<script>'},400);
  const a = await send('join',null,{name:'پریسا'});
  await send('join',null,{name:' پریسا '},400);
  await send('start',host,{stage:0,rounds:9},400);
  const others = await Promise.all(Array.from({length:11},(_,i)=>send('join',null,{name:'بازیکن '+i})));
  await send('join',null,{name:'سیزدهم'},400);
  await send('start',a.token,{stage:0,rounds:9},400);
  const talk = await send('start',host,{stage:0,rounds:9});
  assert.equal(talk.players.length,12);
  assert.ok(!talk.clue && !talk.result && !talk.item && !talk.value && !talk.deck);
  const bluff = await send('claim',a.token,{stage:1,index:2});
  assert.ok(bluff.clue && bluff.players[0].claim);
  await send('open',host,{stage:1});
  await send('bid',a.token,{stage:2,amount:101},400);
  await send('bid',a.token,{stage:2,amount:31});
  await send('bid',a.token,{stage:2,amount:80},400);
  for (const token of [host,others[0].token]) {
    const data = await send('state',token);
    assert.ok(data.players[0].ready);
    assert.ok(data.bid==null && !data.result);
    assert.ok(data.players.every(p=>!('bid' in p || 'clue' in p || 'token' in p)));
  }
  await Promise.all(others.map(p=>send('bid',p.token,{stage:2,amount:31})));
  const reveal = await send('state',host);
  assert.equal(reveal.phase,'reveal');
  assert.equal(reveal.result.tied,true);
  assert.equal(reveal.players.filter(p=>p.cash===69).length,1);
  assert.equal(reveal.players.reduce((n,p)=>n+p.wealth,0),1200-31+reveal.result.value);
});

function table() {
  const r = room('1234567890');
  const play = (token,verb,extra={})=>action(r,token,{action:verb,stage:r.stage,...extra});
  const players = ['یک','دو','سه'].map(name=>play(null,'join',{name}));
  play(r.host,'start',{rounds:5});
  return {r,play,players};
}
test('timeout, stale bids, zero budgets, unsold lots and replay',()=>{
  const {r,play,players:[a,b,c]} = table();
  const lots = new Set();
  for (let n=1;n<=5;n++) {
    assert.equal(r.round,n);
    lots.add(r.lot.title);
    for(const token of [a,b,c]) {
      const [min,max] = view(r,token).clue.match(/[۰-۹]+/g).map(s=>Number(s.replace(/[۰-۹]/g,d=>d.charCodeAt(0)-1776)));
      assert.ok(min<=r.lot.value && max>=r.lot.value && min<max);
    }
    play(r.host,'open');
    for (const amount of [-1,0.5,'100',null,101]) assert.throws(()=>play(b,'bid',{amount}));
    if (n===1) {
      play(a,'bid',{amount:100});
      play(b,'bid',{amount:1});
      tick(r,r.end-1);
      assert.equal(r.phase,'bid');
      tick(r,r.end);
      assert.equal(r.result.winner,r.players[0].id);
      assert.equal(view(r,c).players[2].bid,null);
      assert.equal(r.players[0].cash,0);
    } else {
      assert.throws(()=>play(a,'bid',{amount:1}));
      assert.throws(()=>play(b,'bid',{stage:2,amount:50}));
      play(b,'bid',{amount:0});
      play(c,'bid',{amount:0});
      assert.equal(r.result.winner,null);
      assert.equal(r.result.tied,false);
    }
    assert.equal(r.phase,'reveal');
    play(r.host,'next');
  }
  assert.equal(lots.size,5);
  assert.equal(r.phase,'final');
  play(r.host,'again');
  assert.equal(r.phase,'lobby');
  assert.ok(r.players.every(p=>p.cash===100 && p.collection===0 && p.bid===null));
  play(r.host,'remove',{id:r.players[1].id});
  assert.equal(r.players.length,2);
  assert.throws(()=>play(b,'state'));
});
