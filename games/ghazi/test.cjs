'use strict';
const {test,before,after}=require('node:test');
const assert=require('node:assert/strict');
const server=require('./server.cjs');
let base;

before(async()=>{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  base='http://127.0.0.1:'+server.address().port;
});
after(()=>server.close());

async function call(actor,action='state',fields={},status=200) {
  const res=await fetch(base+'/api',{
    method:'POST',headers:{Authorization:actor?.token||'','Content-Type':'application/json'},
    body:JSON.stringify({code:actor?.code,action,...fields})
  });
  const result=await res.json();
  assert.equal(res.status,status,action+': '+(result.error||res.status));
  return result;
}
async function room(n) {
  const host=await call(null,'create');
  assert.match(host.code,/^[1-9]\d{3}$/);
  const clients=new Map();
  for(let i=0;i<n;i++) {
    const client=await call(host,'join',{name:'نفر '+i});
    clients.set((await call(client)).me,client);
  }
  return {host,clients};
}
test('assets, health and private files',async()=>{
  for(const path of ['/','/?room=1234','/court.svg','/qrcode.js','/game.js','/game.css','/font.css','/files/vazirmatn-arabic-wght-normal.woff2','/health']) {
    const r=await fetch(base+path);
    assert.equal(r.status,200);
    assert.ok((await r.arrayBuffer()).byteLength>0);
  }
  for(const path of ['/server.cjs','/cases.cjs','/test.cjs']) assert.equal((await fetch(base+path)).status,404);
});
test('lobby limits, identity and room isolation',async()=>{
  const {host,clients}=await room(3);
  const [id,p]=clients.entries().next().value;
  await call(host,'start',{version:0,rounds:3},400);
  await call(host,'join',{name:'نفر  1'},400);
  await call(host,'join',{name:'<test>'},400);
  await call({...host,token:id},'state',{},401);
  const second=await call(null,'create');
  await call({...p,code:second.code},'state',{},401);
  await call(p,'remove',{id},403);
  await call(host,'remove',{id});
  await call(p,'state',{},401);
  await call(host,'shutdown');
  await call(host,'state',{},404);
});
for (const n of [4,12]) test(n+' seats, full rotation, voting, privacy, scores and replay',async()=>{
  const {host,clients}=await room(n);
  const ids=[...clients.keys()];
  if(n===12) await call(host,'join',{name:'اضافی'},400);
  const files=new Set(),judges=new Set(),totals=new Map(ids.map(id=>[id,0]));
  let s=await call(host,'start',{version:0,rounds:n});
  await call(host,'join',{name:'دیر'},400);
  for(let round=1;round<=n;round++){
    assert.equal(s.phase,'brief');
    assert.equal(s.round,round);
    files.add(s.file[0]);
    assert.equal(s.file.length,2);
    assert.ok(!s.private && s.players.every(p=>!p.role&&!p.task&&!p.token));
    const tasks=new Set();
    for(const c of clients.values()){
      const card=(await call(c)).private;
      tasks.add(card.task);
      assert.equal(!!card.clue,['شاهد','وکیل'].includes(card.role));
      await call(c,'ready',{version:s.version});
    }
    assert.equal(tasks.size,n);
    s=await call(host);
    const judge=s.speaker;
    judges.add(judge);
    const wrong=clients.get(ids.find(id=>id!==judge));
    await call(wrong,'end',{version:s.version},403);
    const speakers=new Set();
    for(let i=0;i<n;i++) {
      assert.equal(s.phase,'speech');
      speakers.add(s.speaker);
      const old=s.version;
      s=await call(clients.get(s.speaker),'end',{version:old,quote:'دفاع'});
      await call(host,'skip',{version:old},409);
    }
    assert.equal(speakers.size,n);
    assert.equal(s.phase,'vote');
    const checked=new Set();
    for(let i=0;i<n;i++){
      const c=clients.get(ids[i]);
      const {role,review}= (await call(c)).private;
      assert.notEqual(review.id,ids[i]);
      assert.ok(tasks.has(review.task));
      checked.add(review.id);
      const fields={version:s.version,star:ids[(i+1)%n],done:true,vote:role==='متهم'?'pass':round%2?'free':'guilty'};
      if(i===0) await call(c,'vote',{...fields,star:ids[i]},400);
      await call(c,'vote',fields);
      if(i===0) await call(c,'vote',fields,400);
    }
    assert.equal(checked.size,n);
    s=await call(host);
    assert.equal(s.phase,'sentence');
    assert.equal(s.verdict.convicted,round%2===0);
    assert.equal(s.verdict.guilty+s.verdict.free,n-1);
    assert.ok(!s.players.some(p=>p.ballot||p.task));
    assert.equal((await call(clients.get(judge))).private.choices.length,3);
    await call(wrong,'rule',{version:s.version,index:1},403);
    s=await call(clients.get(judge),'rule',{version:s.version,index:1});
    assert.equal(s.phase,'result');
    for(const p of s.players) {
      totals.set(p.id,totals.get(p.id)+3+(round%2 && ['متهم','وکیل'].includes(p.role)?1:0));
      assert.equal(p.score,totals.get(p.id));
      assert.ok(tasks.has(p.task));
    }
    s=await call(host,'next',{version:s.version});
  }
  assert.equal(s.phase,'final');
  assert.equal(files.size,n);
  assert.equal(judges.size,n);
  s=await call(host,'reset',{version:s.version});
  assert.equal(s.phase,'lobby');
  assert.ok(s.players.every(p=>p.score===0&&!p.role));
  assert.equal((await call(host,'start',{version:s.version,rounds:2})).phase,'brief');
});
test('skips and deciding vote',async()=>{
  const {host,clients}=await room(5);
  let s=await call(host,'start',{version:0,rounds:2});
  do { s=await call(host,'skip',{version:s.version}); } while(s.phase==='speech');
  await call(host,'skip',{version:s.version},400);
  const judge=s.players.find(p=>p.role==='قاضی');
  const witness=s.players.find(p=>p.role==='شاهد');
  for(const p of [judge,witness]) {
    const star=s.players.find(q=>q.id!==p.id).id;
    await call(clients.get(p.id),'vote',{version:s.version,vote:p===judge?'guilty':'free',star,done:false});
  }
  s=await call(host,'skip',{version:s.version});
  assert.ok(s.verdict.tie&&s.verdict.convicted);
  assert.equal((await call(host,'skip',{version:s.version})).phase,'result');
});
