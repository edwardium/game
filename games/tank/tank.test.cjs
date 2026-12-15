'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {once}=require('node:events');
const WS=require('./vendor/ws');
const {createServer}=require('./server.cjs');
const {room,join,command,tick,control,view}=require('./arena.cjs');
function round(mode='solo',count=2){
  const r=room('123456789012');
  for(let i=0;i<count;i++)join(r,{name:'p'+i});
  command(r,{action:'mode',value:mode},true);
  command(r,{action:'start'},true);
  step(r,3.1);assert.equal(r.phase,'play');
  return r;
}
function step(r,t){for(let i=0;i<Math.round(t*50);i++)tick(r,.02)}
test('capacity, lobby permissions, privacy and two-player minimum',()=>{
  const r=room('first');
  assert.throws(()=>command(r,{action:'start'},true));
  assert.throws(()=>command(r,{action:'bot'},false));
  const p=join(r,{name:'A',color:1,skin:2});
  assert.equal(p.skin,2);
  assert.throws(()=>join(r,{name:'B',color:1}));
  assert.throws(()=>join(r,{name:'A'}));
  command(r,{action:'local'},true);
  assert.throws(()=>command(r,{action:'local'},true));
  for(let i=0;i<6;i++)command(r,{action:'bot'},true);
  assert.throws(()=>join(r,{name:'ninth'}));
  const data=JSON.stringify(view(r));assert(!data.includes(p.token)&&!data.includes(r.host));
  command(r,{action:'start'},true);
  assert.throws(()=>join(r,{name:'late'}));
});
test('input stops on disconnect, walls block vehicles, pause freezes time',()=>{
  const r=round(),p=r.players[0];
  Object.assign(p,{x:8.9,y:1});control(r,p,{x:0,y:1,a:0});
  step(r,.32);assert(p.y<1.97);
  const old=p.x;control(r,p,{x:1000,y:0,a:0});step(r,1);
  assert(p.x>old&&p.x-old<1.71);const save=p.x;step(r,.5);assert.equal(p.x,save);
  command(r,{action:'pause'},true);const before=view(r).time;
  step(r,1);assert.equal(r.time,before);
  command(r,{action:'pause'},true);step(r,1);assert(r.time>before);
});
test('breakable crates, impact, shield, elimination and rematch',()=>{
  const r=round(),[p,q]=r.players;
  r.items=[];const n=r.blocks.length;
  Object.assign(p,{x:-12,y:0});control(r,p,{x:0,y:0,a:0,fire:true});
  step(r,.4);assert.equal(r.blocks.length,n-1);
  Object.assign(q,{x:-8,y:0,guard:3});step(r,.2);
  control(r,p,{x:0,y:0,a:0,fire:true});step(r,.6);assert.equal(q.hp,3);
  q.guard=0;
  for(let i=0;i<3;i++){control(r,p,{x:0,y:0,a:0,fire:true});step(r,.6)}
  assert.equal(r.winner,p.name);assert.equal(p.kills,1);
  command(r,{action:'start'},true);assert.equal(r.players[1].hp,3);assert.equal(r.phase,'ready');
});
test('team allies cannot be hit and final team wins',()=>{
  const r=round('teams',4),[a,b,c,d]=r.players;
  assert.equal(a.side,c.side);
  Object.assign(a,{x:-7,y:-2});Object.assign(c,{x:-7,y:1,guard:0});
  control(r,a,{x:0,y:0,a:Math.PI/2,fire:true});step(r,.4);assert.equal(c.hp,3);
  d.hp=b.hp=0;step(r,.04);assert.equal(r.winner,'تیم آبی');
});
test('flag pickup, return on defeat, respawn and 3 captures',()=>{
  const r=round('flag'),[a,b]=r.players;
  Object.assign(a,{x:12,y:0,guard:0,hp:1});step(r,.02);assert.equal(r.flags[1].holder,a.id);
  r.shots.push({x:11.5,y:0,owner:b.id,dx:1,dy:0});
  step(r,.04);assert.equal(a.hp,0);assert.equal(r.flags[1].holder,null);
  step(r,3.1);assert.equal(a.hp,3);
  for(let i=0;i<3;i++){
    Object.assign(a,{x:12,y:0});step(r,.02);a.x=-12;step(r,.02);
  }
  assert.equal(r.scores[0],3);assert.equal(r.phase,'result');
});
test('survival contracts, deals damage, stops on win',()=>{
  const r=round('survival');
  Object.assign(r.players[0],{x:0,y:0});step(r,24);
  assert(r.size<1);assert.equal(r.winner,'p0');
});
test('three tournament rounds preserve points and clear for new competition',()=>{
  const r=round('cup');
  for(let i=1;i<=3;i++){
    assert.equal(r.round,i);r.players[1].hp=0;r.players[0].kills=1;step(r,.02);
    assert.equal(r.players[0].points,4*i);
    if(i<3){assert.equal(r.phase,'break');command(r,{action:'next'},true);step(r,3.1)}
  }
  assert.equal(r.phase,'result');assert.equal(r.winner,'p0');
  command(r,{action:'start'},true);assert.equal(r.players[0].points,0);
});
test('speed, shield and rapid pickups expire',()=>{
  for(const kind of ['speed','shield','rapid']){
    const r=round();const p=r.players[0];
    r.items=[{kind,x:p.x,y:p.y}];step(r,.02);
    if(kind==='shield')assert.equal(p.guard,5);else assert.equal(p.power,kind);
    step(r,7.2);assert.equal(p.power,'');assert.equal(p.guard,0);
  }
});
test('8 simultaneous WebSocket controllers, permissions, resuming, live movement', {timeout:11000},async t=>{
  const server=createServer();server.listen(0,'127.0.0.1');await once(server,'listening');
  const url='ws://127.0.0.1:'+server.address().port+'/play',clients=[];
  t.after(()=>{for(const ws of clients)ws.terminate();server.close()});
  async function connect(){
    const ws=new WS(url);clients.push(ws);await once(ws,'open');return ws;
  }
  function wait(ws,where){
    return new Promise(resolve=>{
      function receive(raw){const data=JSON.parse(raw);if(where(data)){ws.off('message',receive);resolve(data)}}
      ws.on('message',receive);
    });
  }
  const act=(ws,d)=>ws.send(JSON.stringify(d));
  const host=await connect();act(host,{action:'create'});
  const {seat:{code}}=await wait(host,x=>x.seat);assert.equal(code.length,12);
  const seats=await Promise.all(Array.from({length:8},async(_,i)=>{
    const ws=await connect();act(ws,{action:'join',code,name:'Player'+i});
    return (await wait(ws,x=>x.seat)).seat;
  }));
  assert.equal(new Set(seats.map(s=>s.id)).size,8);
  const ws=await connect();act(ws,{action:'resume',code,token:seats[0].token});
  await wait(ws,x=>x.seat);
  act(ws,{action:'start'});assert((await wait(ws,x=>x.error)).error);
  act(host,{action:'start'});const s=(await wait(host,x=>x.state?.phase==='play')).state;
  const mine=d=>d.players.find(p=>p.id===seats[0].id);
  const x=mine(s).x;act(ws,{action:'input',x:x>0?-1:1,y:0,a:0,fire:true});
  const moved=(await wait(host,z=>z.state&&mine(z.state).x!==x)).state;
  assert(moved.shots.length>0);
});
