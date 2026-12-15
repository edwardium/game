'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { act, advance, snapshot, order } = require('./rounds.cjs');
const { createServer } = require('./server.cjs');

function table() {
  const r={host:'tv',players:[],phase:'lobby',index:-1,teams:false,decks:{},serial:0};
  const join=name=>act(r,null,{action:'join',value:name},0);
  const a=join('آوا'), b=join('امیر');
  return {r,a,b};
}

test('۷ مرحلهٔ فردی، پاسخ خصوصی، رتبه و بازگشت',()=>{
  const {r,a,b}=table();
  const host=action=>act(r,'tv',{action,round:r.round},100);
  const answer=(token,value,time)=>act(r,token,{action:'answer',value,round:r.round},time);
  for (const kind of order) {
    host(kind==='reaction'?'start':'next');
    assert.equal(r.kind,kind);
    assert.equal(r.phase,'intro');
    assert.equal(advance(r,r.until-1),false);
    advance(r,r.until);
    if(kind==='reaction') {
      assert.equal(snapshot(r,a,0).until,null);
      answer(b,null,r.until-1);
      assert.throws(()=>answer(b,null,r.until-1));
      advance(r,r.until);
    }
    if(kind==='memory') {
      assert.equal(snapshot(r,a,0).sequence.length,5);
      advance(r,r.until);
      assert.equal(snapshot(r,a,0).sequence,undefined);
      assert.throws(()=>answer(a,[1,1,1,1,1],r.started));
    }
    assert.equal(r.phase,'play');
    const phone=snapshot(r,a,r.started);
    for(const key of ['music','picture','correct','key']) assert.equal(phone[key],undefined);
    if(kind==='song') assert.ok(snapshot(r,r.host,r.started).music.notes.length);
    if(kind==='blur') assert.ok(snapshot(r,r.host,r.started).picture);
    if(kind==='tap') {
      for(let i=0;i<110;i++) answer(a,null,r.started+50*i);
      assert.equal(r.players[0].taps,100);
      advance(r,r.until);
    } else {
      answer(a,r.q.key,r.started+100);
      assert.throws(()=>answer(a,r.q.key,r.started+200));
      if(kind!=='reaction') {
        const view=snapshot(r,b,r.started+200);
        assert.equal(view.players[0].gain,undefined);
        assert.equal(view.players[0].answer,undefined);
        assert.equal(view.answer,null);
        advance(r,r.until);
      }
    }
    assert.equal(r.phase,kind==='tap'?'final':'result');
    assert.ok(r.players[0].gain>800);
    assert.equal(r.players[1].score,0);
    assert.throws(()=>answer(b,null,10000));
  }
  assert.ok(r.players[0].score>6000);
  host('reset');
  assert.equal(r.phase,'lobby');
  assert.deepEqual(r.players.map(p=>p.score),[0,0]);
  host('start');
  assert.equal(r.kind,'reaction');
});

test('اتمام مهلت و جلوگیری از ثبت پاسخ دور قبل',()=>{
  const {r,a}=table();
  act(r,'tv',{action:'start'},0);
  const round=r.round;
  while(r.until) advance(r,r.until);
  assert.equal(r.phase,'result');
  act(r,'tv',{action:'next',round},30000);
  advance(r,r.until);
  assert.throws(()=>act(r,a,{action:'answer',round,value:1},r.started));
  assert.equal(r.players[0].answer,null);
});

test('اتصال موقت شبکه، ۲۰ بازیکن، تیم‌ها و کنترل میزبان',async t=>{
  const server=createServer();
  await new Promise(resolve=>server.listen(0,'0.0.0.0',resolve));
  t.after(()=>{server.closeAllConnections();server.close();});
  const base='http://127.0.0.1:'+server.address().port;
  let code;
  async function send(action,token,value,status=200,extra={}) {
    const response=await fetch(base+'/api',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({code,token,action,value,...extra})});
    assert.equal(response.status,status);
    return response.json();
  }
  for(const path of ['/','/qrcode.js','/font.css','/files/vazirmatn-arabic-wght-normal.woff2','/style.css','/art.js','/audio.js','/app.js'])
    assert.equal((await fetch(base+path)).status,200);
  assert.equal((await fetch(base+'/rounds.cjs')).status,404);
  const tv=await send('create');
  code=tv.code;
  assert.match(code,/^\d{11}$/);
  assert.ok(tv.addresses.length);
  const first=await send('join',null,'بازیکن');
  await send('join',null,'بازیکن',400);
  await send('start',tv.token,null,400);
  await send('state','',null,401);
  const lobby=await send('state',first.token);
  const update=send('state',first.token,null,200,{rev:lobby.rev});
  await send('teams',tv.token,true);
  assert.equal((await update).teams,true);
  const rest=await Promise.all(Array.from({length:19},(_,i)=>send('join',null,'نفر '+i)));
  await send('join',null,'اضافی',400);
  const state=await send('state',first.token);
  assert.equal(state.players.length,20);
  assert.equal(state.players.filter(p=>p.team===0).length,10);
  assert.equal(JSON.stringify(state).includes(rest[0].token),false);
  assert.equal(JSON.stringify(state).includes(tv.token),false);
  await send('start',first.token,null,400);
  await send('remove',tv.token,state.players.at(-1).id);
  await send('leave',first.token);
  await send('state',first.token,null,401);
  await send('start',tv.token);
  await send('join',null,'دیر',400);
  await send('reset',tv.token);
  assert.equal((await send('state',tv.token)).players.length,18);
});
