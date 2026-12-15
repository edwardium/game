const test=require('node:test')
const assert=require('node:assert/strict')
const {once}=require('node:events')
const WS=require('../games/tank/vendor/ws')
const E=require('./engine.cjs')
const registry=require('../release.json')
function play(id,n=E.find(id).min){
 const r=E.room(id)
 for(let i=0;i<n;i++)E.join(r,'بازیکن '+i,i%12)
 E.control(r,'start');tick(r,3.04)
 return r
}
function tick(r,secs){for(let i=0;i<Math.round(secs*50);i++)E.step(r,.02)}
for(const g of E.catalog){
 test(g.id+' • capacity, inputs, pause, timeout and restart',()=>{
  let r=play(g.id,g.max)
  const p=r.players[0]
  assert.equal(r.phase,'play')
  assert.throws(()=>E.join(r,'late',0))
  E.act(r,p,'move',[3,4]);assert.equal(p.u.x,.6)
  E.control(r,'pause');const t=r.t;tick(r,1);assert.equal(r.t,t);E.control(r,'pause')
  tick(r,g.time+1);assert.equal(r.phase,'result')
  for(let p of r.players)assert.ok(Number.isFinite(p.score)&&Number.isFinite(p.total))
  E.control(r,'lobby');E.control(r,'start');assert.equal(r.phase,'ready')
 })
 test(g.id+' • real room and mobile sockets',async ctx=>{
  const item=registry.games.find(a=>a.id===g.id)
  const srv=require('../games/'+g.id+'/server.cjs').createServer()
  srv.listen(0,'127.0.0.1');await once(srv,'listening')
  const url='127.0.0.1:'+srv.address().port
  const sockets=[]
  ctx.after(()=>{for(const ws of sockets)ws.terminate();srv.close()})
  for(const path of ['/','/app.js','/thinking.jpg','/thinking.js','/config','/stage.js','/arcade.jpg','/font.woff2','/models.js','/three.js','/qrcode.js','/demo']){
   const res=await fetch('http://'+url+path);assert.equal(res.status,200);await res.arrayBuffer()
  }
  async function connect(data){
   const ws=new WS('ws://'+url+'/play');sockets.push(ws)
   await once(ws,'open');ws.send(JSON.stringify(data))
   const msg=JSON.parse((await once(ws,'message'))[0])
   assert.ok(msg.seat);return {ws,...msg.seat}
  }
  const tv=await connect({k:'create'});assert.equal(tv.code.slice(0,2),item.prefix)
  let phone
  for(let i=0;i<g.min;i++)phone=await connect({k:'join',name:'p'+i,code:tv.code})
  const re=await connect({k:'resume',code:tv.code,token:phone.token})
  assert.equal(re.id,phone.id)
  const ready=new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>reject(Error('timeout')),2500)
   tv.ws.on('message',raw=>{const {state}=JSON.parse(raw);if(state?.phase==='ready'){clearTimeout(timer);resolve(state)}})
  })
  tv.ws.send(JSON.stringify({k:'start'}))
  assert.equal((await ready).players.length,g.min)
 })
}
test('drift requires sequential gates',()=>{
 const r=play('drift'),p=r.players[0]
 E.act(r,p,'turbo');assert.ok(p.boost>1)
 for(let i=0;i<12;i++){
  ;[p.x,p.y]=r.s.gates[i%4];tick(r,.02)
 }
 assert.ok(r.s.finish);tick(r,2.1);assert.equal(r.phase,'result');assert.equal(p.score,1200)
})
test('football goal and replay',()=>{
 const r=play('kooche')
 Object.assign(r.s.ball,{x:989,y:280,vx:260});tick(r,.04)
 assert.equal(r.players[0].score,1);assert.ok(r.s.replay)
 tick(r,2.1);assert.equal(r.s.ball.x,500)
})
test('neon loss and shield',()=>{
 const r=play('neon'),p=r.players[0]
 p.a=1;Object.assign(r.s.balls[0],{x:251,y:0})
 tick(r,.02);assert.equal(p.score,9)
 E.act(r,p,'shield');Object.assign(r.s.balls[0],{x:251,y:0})
 tick(r,.02);assert.equal(p.score,9)
})
test('last survivor elimination, votes and new stage',()=>{
 const r=play('last'),p=r.players[0];r.t=20;tick(r,.02);p.y=25;r.t=33;tick(r,.02)
 assert.ok(p.out);E.act(r,p,'vote',1);tick(r,.02);assert.equal(r.s.wind,55)
 tick(r,3);assert.ok(!p.out)
})
test('taxi delivery',()=>{
 const r=play('taxi'),p=r.players[0],q=r.s.riders[0]
 Object.assign(p,{x:q.x,y:q.y});tick(r,.02);assert.ok(p.trip)
 Object.assign(p,q.dest);tick(r,.02);assert.ok(!p.trip);assert.ok(p.score>0)
})
test('kitchen division of work and cooperative victory',()=>{
 const r=play('kebab'),[a,b]=r.players
 E.act(r,b,'سفارش',0);assert.ok(!r.s.tables[0].book)
 for(let i=0;i<8;i++){
  E.act(r,b,'power');E.act(r,a,'سفارش',0);E.act(r,a,'کباب',0);E.act(r,b,'برنج',0)
  tick(r,8.2);E.act(r,b,'power');E.act(r,b,'تحویل',0);E.act(r,a,'ظرف‌ها',0)
 }
 assert.ok(r.won)
})
test('train puzzle isolation and lock authorization',()=>{
 const r=play('express')
 for(let i=0;i<5;i++){
  assert.equal(E.view(r).private,undefined);assert.ok(!('answer' in E.view(r,r.players[0])))
  E.act(r,r.players[(r.s.lock+1)%3],'code',r.answer);assert.equal(r.s.stage,i)
  E.act(r,r.players[r.s.lock],'code',r.answer)
 }
 assert.equal(r.phase,'result');assert.ok(r.won)
})
test('beat prevents double scoring',()=>{
 const r=play('beat'),p=r.players[0];tick(r,32)
 for(let i=0;i<3;i++)E.act(r,p,'choose',r.answer)
 assert.equal(p.score,16)
})
test('tower stacking and swap',()=>{
 const r=play('build'),[a,b]=r.players
 const next=a.next;E.act(r,a,'trade');E.act(r,b,'trade');assert.equal(b.next,next)
 E.act(r,a,'drop');tick(r,.7);assert.equal(a.score,1)
})
test('dub private clips, vote, self-vote and cleanup',()=>{
 const r=play('dub'),[a,b,c]=r.players
 E.act(r,a,'clip','data:audio/webm;base64,YQ==')
 assert.equal(r.clips.size,1);assert.ok(!JSON.stringify(E.view(r,b)).includes('base64'))
 for(let p of [b,c])E.act(r,p,'caption','سلام')
 tick(r,19);assert.equal(r.clips.size,0)
 E.act(r,a,'vote',0);assert.equal(a.score,0)
 for(let p of [b,c])E.act(r,p,'vote',0)
 E.act(r,a,'vote',1);assert.equal(r.phase,'result');assert.equal(a.score,2)
})
test('league keeps seats between games',()=>{
 const r=play('neon',4);E.control(r,'lobby');E.control(r,'party');E.control(r,'start')
 assert.equal(r.queue.length,4);const next=r.queue[0]
 tick(r,104);assert.equal(r.game,next);assert.equal(r.players.length,4);assert.ok(r.players.every(p=>p.total>0))
})

test('penalty decisions private until shot',()=>{
 const r=play('kooche')
 r.t=90;tick(r,.04);assert.equal(r.s.penalty.index,0)
 E.act(r,r.players[0],'penalty',0)
 E.act(r,r.players[1],'penalty',2)
 assert.equal(E.view(r).aim,undefined);tick(r,4)
 assert.equal(r.s.goals[0],1)
})
test('car selection and preview state',()=>{
 const r=E.room('drift')
 E.join(r,'a',1,3,1);E.join(r,'b',2,3,2)
 E.control(r,'start')
 assert.equal(r.players[0].paint,3);assert.notEqual(r.players[1].paint,3)
 for(let g of E.catalog){
  const frames=JSON.parse(require('./demo.cjs')(g.id))
  assert.equal(frames.length,60)
  assert.ok(frames.every(f=>f.game===g.id&&f.players.length===Math.max(4,g.min)&&!f.private&&!f.answer))
 }
})
