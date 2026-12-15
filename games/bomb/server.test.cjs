'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');

// Shorten only the round clock for the scoring test. Production has no test mode.
let shortRounds = false;
const random = crypto.randomInt;
crypto.randomInt = (...args) => shortRounds && args[0] === 25000 && args[1] === 60001
  ? 180 : random(...args);
const { createServer } = require('./server.cjs');
crypto.randomInt = random;

async function table(t) {
  const server = createServer();
  await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
  t.after(() => {
    server.closeAllConnections();
    server.close();
    shortRounds = false;
  });
  const base = 'http://127.0.0.1:'+server.address().port;
  let code, version;
  async function api(action, token='', fields={}, status=200) {
    const response = await fetch(base+'/api', {
      method:'POST', headers:{'content-type':'application/json',authorization:token},
      body:JSON.stringify({code,version,action,...fields})
    });
    const data = await response.json();
    assert.equal(response.status,status,JSON.stringify(data));
    if (data.state) version = data.state.version;
    return data;
  }
  const {token:host,state} = await api('create');
  code = state.code;
  const keys = new Map();
  async function join(name) {
    const user = await api('join','',{name});
    keys.set(user.state.me,user.token);
  }
  return {api,base,host,state,keys,join};
}

test('assets, eight-digit link, lobby capacity and name validation',async t => {
  const {api,base,host,state,join,keys} = await table(t);
  assert.match(state.code,/^\d{8}$/);
  assert.equal(new URL(state.url).search,'?room='+state.code);
  for (const file of ['/?room='+state.code,'/qrcode.js','/vazirmatn.woff2','/clock.svg','/game.css','/game.js']) {
    const response = await fetch(base+file);
    assert(response.ok && (await response.arrayBuffer()).byteLength > 100);
  }
  await api('state','',{},403);
  await api('join','',{name:'<script>'},400);
  await join('کیان');
  await api('join','',{name:'كيان'},400);
  await join('ندا');
  await api('start',host,{rounds:3},400);
  for (let n=3;n<=12;n++) await join('بازیکن '+n);
  await api('join','',{name:'سیزدهم'},400);
  await api('remove',host,{target:1});
  await api('state',keys.get(1),{},403);
  await join('کیان');
  const {state:live} = await api('start',host,{rounds:7});
  assert.equal(live.players.length,12);
  await api('join','',{name:'دیر'},400);
  await api('reset',host);
  await api('closeRoom',host);
  await api('state',host,{},404);
});

test('private controls, turn order, one-use powers and stale actions',async t => {
  const {api,host,keys,join} = await table(t);
  for (const name of ['سام','رویا','علی']) await join(name);
  await api('start',keys.get(1),{rounds:3},403);
  const {state:s} = await api('start',host,{rounds:5});
  const me = s.current, key = keys.get(me);
  const prev = (me+1)%3+1;
  for (const prop of ['due','timer','duration','deck','powers']) assert(!(prop in s));
  for (const p of s.players) assert.deepEqual(Object.keys(p),['id','name','score']);
  await api('pass',keys.get(prev),{},403);
  await api('send',key,{target:me},400);
  const {state:changed} = await api('swap',key);
  assert.equal(changed.powers.swap,false);
  assert.notEqual(changed.topic,s.topic);
  assert.equal(changed.current,me);
  await api('swap',key,{},400);
  await api('pass',key,{version:s.version},409);
  const {state:r} = await api('reverse',key);
  assert.equal(r.direction,-1);
  assert.equal(r.current,prev);
  const {state:sent} = await api('send',keys.get(prev),{target:me});
  assert.equal(sent.current,me);
  assert.equal(sent.direction,-1);
  await api('reverse',key,{},400);
  const {state:passed} = await api('pass',key);
  assert.equal(passed.current,prev);
  assert.equal(passed.passes,3);
  assert.equal(passed.powers.reverse,false);
  assert.equal(passed.powers.send,true);
});

test('server expiry, long polling, scores and replay',async t => {
  const {api,host,join,keys} = await table(t);
  for (const name of ['سارا','آرزو','مریم']) await join(name);
  shortRounds = true;
  let loser;
  for (let round=1;round<=3;round++) {
    const {state} = await api(round===1?'start':'next',host,{rounds:3});
    loser ??= state.current;
    assert.equal(state.current,loser);
    const {state:result} = await api('state',host);
    assert.equal(result.phase,round===3?'final':'break');
    assert.equal(result.history.length,round);
    for (const p of result.players) assert.equal(p.score,p.id===loser?0:round);
    await api('pass',keys.get(loser),{version:state.version},409);
  }
  const {state} = await api('reset',host);
  assert.equal(state.phase,'lobby');
  assert.equal(state.players.length,3);
  assert(state.players.every(p=>p.score===0));
  assert.equal(state.history.length,0);
});
