const test=require('node:test');
const assert=require('node:assert/strict');
const {room,join,command,tick,view,point,groundY}=require('./duel.cjs');
const {createServer}=require('./server.cjs');
const WS=require('../tank/vendor/ws');
const {once}=require('node:events');
function step(r,n){for(let i=0;i<Math.round(n*50);i++)tick(r,.02)}
function shopping(n=2,options={}){
  const r=room('321',options);
  for(let i=0;i<n;i++)join(r,{name:'p'+i});
  command(r,{action:'start'},true);
  return r;
}
function ready(r){
  for(const p of r.players)if(!p.ready)command(r,{action:'ready',id:p.id,shopId:r.shopId},false,p);
}
function start(n=2,options){
  const r=shopping(n,options);ready(r);return r;
}
function shot(r,kind='star'){return {...r.aim,kind,action:'fire',turn:r.turn}}
test('no trajectory preview at turn start or after adjusting the controls',()=>{
  const r=start();
  assert(!('dots' in view(r)));
  command(r,{...shot(r),action:'aim',angle:63,power:50},false,r.players[0]);
  assert(!('dots' in view(r)));
  assert.deepEqual(view(r).balls,[]);
  command(r,shot(r),false,r.players[0]);
  assert.equal(view(r).balls.length,1);
});
test('terrain spans the stage and supports the full width of every tank',()=>{
  for(let map=0;map<3;map++)for(let n=2;n<=6;n++){
    const {players,ground}=view(start(n,{map}));
    for(let x=0;x<=1440;x++)assert(groundY(ground,x)>0&&groundY(ground,x)<720);
    for(const p of players){
      for(const q of players)if(q!==p)assert(Math.hypot(p.x-q.x,p.y-q.y)>=280);
      for(let dx=-54;dx<=54;dx++)assert.equal(groundY(ground,p.x+dx),p.y);
    }
  }
});
test('a short throw lands on the slope between players',()=>{
  const r=start();
  r.wind=0;
  command(r,{...shot(r),power:25},false,r.players[0]);
  step(r,2.4);
  assert.equal(r.phase,'impact');
  assert.equal(r.bursts.length,1);
  const [b]=r.bursts;
  assert(b.x>216&&b.x<720);
  assert.equal(b.y,groundY(r.ground,b.x));
  assert.equal(r.hits.length,0);
});
test('capacity, lobby permissions, privacy and input checks',()=>{
  const r=room('123');
  assert.throws(()=>command(r,{action:'start'},true));
  for(let i=0;i<6;i++)join(r,{name:'p'+i});
  assert.throws(()=>join(r,{name:'p6'}));
  assert.throws(()=>command(r,{action:'start'},false));
  command(r,{action:'start'},true);
  ready(r);
  const a=r.players[0];
  assert.throws(()=>command(r,{...shot(r),angle:NaN},false,a));
  assert.throws(()=>command(r,{...shot(r),power:-1},false,a));
  assert.throws(()=>command(r,{...shot(r),kind:'unknown'},false,a));
  const body=JSON.stringify(view(r));assert(!body.includes(a.token)&&!body.includes(r.host));
});
test('only active controller may act, duplicate and outdated shots are refused',()=>{
  const r=start(),[a,b]=r.players;
  const d=shot(r);
  assert.throws(()=>command(r,d,false,b));
  assert.throws(()=>command(r,d,true));
  command(r,d,false,a);
  assert.throws(()=>command(r,d,false,a));
  step(r,6);
  assert.equal(r.active,1);assert.throws(()=>command(r,d,false,b));
});
test('wind alters the trail, remains constant per shot, changes with the turn and tanks never move',()=>{
  const r=start(4),p=r.players[0],w=r.wind;
  const pos=r.players.map(({x,y})=>[x,y]);
  assert(point(p,r.aim,4,.85).x>point(p,r.aim,-4,.85).x);
  command(r,shot(r),false,p);step(r,1);
  assert.equal(r.wind,w);step(r,6);
  assert.notEqual(w,r.wind);assert.deepEqual(r.players.map(({x,y})=>[x,y]),pos);
});
test('all four kinds, purchase price, consumption and split in flight',()=>{
  for(const [kind,cost] of Object.entries({star:0,bubble:20,bloom:35,comet:50})){
    const r=shopping(),a=r.players[0];
    if(cost)command(r,{action:'buy',kind,id:a.id,shopId:r.shopId},false,a);
    ready(r);
    assert.equal(a.coins,50-cost);
    r.wind=0;command(r,shot(r,kind),false,a);
    if(cost)assert.equal(a.stock[kind],0);
    step(r,1.08);assert.equal(r.balls.length,kind==='bloom'?3:1);
    step(r,5);assert.equal(r.active,1);
  }
});
test('hit, elimination, victory and rematch with fresh lives',()=>{
  const r=start(),[a,b]=r.players;
  r.wind=0;b.hp=1;command(r,{...shot(r),power:91},false,a);
  step(r,6);assert.equal(b.hp,0);assert.equal(r.phase,'result');assert.equal(r.winner,a.name);
  assert.equal(a.coins,50+10+15+50);
  assert.equal(b.coins,50+15);
  command(r,{action:'start'},true);
  assert.equal(b.hp,100);assert.equal(a.total,0);assert.equal(r.phase,'shop');assert.equal(a.coins,125);
  command(r,{action:'lobby'},true);command(r,{action:'start'},true);assert.equal(a.coins,50);
});
test('pause, timeout, dead players skipped, shop and final ranking',()=>{
  const r=start(3);r.players[1].hp=0;
  command(r,{action:'pause'},true);step(r,50);assert.equal(r.left,35);
  command(r,{action:'pause'},true);step(r,37);assert.equal(r.active,2);
  step(r,37);assert.equal(r.round,2);assert.equal(r.phase,'shop');assert.equal(r.players[0].coins,65);
  ready(r);
  r.round=10;r.players[2].total=10;step(r,75);
  assert.equal(r.phase,'result');assert.equal(r.winner,'p2');
});
test('only the host can select valid settings and every team needs a member',()=>{
  for(const opts of [{budget:-1},{budget:10000},{budget:2.5},{teamCount:1},{map:3}]){
    assert.throws(()=>room('123',opts));
  }
  const r=room('321',{teamCount:3,budget:0,map:2});
  const a=join(r,{name:'a'}),b=join(r,{name:'b'});
  assert.throws(()=>command(r,{action:'start'},true));
  const c=join(r,{name:'c'});
  const change={action:'team',id:c.id,team:0};
  assert.throws(()=>command(r,change,false,c));
  assert.throws(()=>command(r,{action:'settings',budget:1},false,b));
  command(r,change,true);
  assert.throws(()=>command(r,{action:'start'},true));
  command(r,{...change,id:a.id,team:2},true);
  command(r,{action:'start'},true);
  assert.deepEqual(r.players.map(p=>p.team),[0,1,2]);
  assert.equal(a.coins,0);
  assert.throws(()=>command(r,{action:'buy',kind:'bubble',id:a.id,shopId:r.shopId},false,a));
  step(r,26);assert.equal(r.phase,'aim');
  command(r,shot(r),false,r.players[r.active]);
});
test('shop enforces owner, phase, pause, price, ready and stock',()=>{
  const r=shopping(2,{budget:35}),[a,b]=r.players;
  const buy={action:'buy',id:a.id,shopId:r.shopId,kind:'bloom',cost:0};
  assert.throws(()=>command(r,buy,false,b));
  assert.throws(()=>command(r,buy,true));
  assert.throws(()=>command(r,{...buy,kind:'unknown'},false,a));
  assert.throws(()=>command(r,{...buy,shopId:0},false,a));
  command(r,{action:'pause'},true);step(r,30);
  assert.throws(()=>command(r,buy,false,a));assert.equal(r.left,25);
  command(r,{action:'pause'},true);command(r,buy,false,a);
  assert.equal(a.coins,0);assert.equal(a.stock.bloom,1);
  assert.throws(()=>command(r,buy,false,a));
  command(r,{...buy,action:'ready',id:b.id},false,b);
  assert.throws(()=>command(r,{...buy,id:b.id},false,b));
  ready(r);
  assert.throws(()=>command(r,buy,false,a));
  assert.throws(()=>command(r,shot(r,'comet'),false,a));
  step(r,74);assert.equal(r.phase,'shop');assert.equal(a.stock.bloom,1);
  assert.equal(b.coins,50);assert.throws(()=>command(r,{...buy,id:b.id},false,b));
});
test('friendly players take no damage and a successful split earns only one hit reward',()=>{
  const r=shopping(4,{teamCount:2}),[a,b,ally]=r.players;
  command(r,{action:'buy',kind:'bloom',id:a.id,shopId:r.shopId},false,a);
  ready(r);r.wind=0;
  // Place an ally and a rival in the same effect area to isolate team filtering.
  Object.assign(ally,{x:520,y:550});Object.assign(b,{x:520,y:550});
  r.ground=[[0,552],[1440,552]];
  command(r,{...shot(r,'bloom'),power:25},false,a);step(r,3);
  assert(r.hits.length>1);assert.equal(ally.hp,100);assert(b.hp<100);
  assert.equal(a.earned,10);
});
test('a team wins as a group and the best scorer receives the individual bonus',()=>{
  for(const teamCount of [2,3]){
    const r=start(6,{teamCount}),winners=r.players.filter(p=>p.team===0);
    for(const p of r.players)if(p.team!==0)p.hp=0;
    winners[0].total=70;winners[1].hp=0;
    step(r,38);
    assert.equal(r.phase,'result');assert.equal(r.winner,'تیم آبی');
    assert.equal(winners[0].bonus,80);assert.equal(winners[1].bonus,30);
    assert.equal(winners[1].coins,95);assert.equal(r.players[1].bonus,0);
    step(r,60);assert.equal(winners[0].coins,145);
  }
});
test('bots complete solo and team matches with two to six participants',()=>{
  for(const teamCount of [0,2,3])for(let n=Math.max(2,teamCount);n<=6;n++){
    const r=room('111',{teamCount,map:n%3});
    for(let i=0;i<n;i++)command(r,{action:'bot'},true);
    command(r,{action:'start'},true);
    for(let i=0;i<25000&&r.phase!=='result';i++)tick(r,.02);
    assert.equal(r.phase,'result');assert(r.winner);
  }
});
test('six concurrent phone seats, turn enforcement and session recovery over WebSocket',{timeout:8500},async t=>{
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
  const {seat:{code}}=await wait(host,x=>x.seat);assert.equal(code.length,3);
  const seats=await Promise.all(Array.from({length:6},async(_,i)=>{
    const ws=await connect();act(ws,{action:'join',code,name:'Player'+i});
    return {ws,...(await wait(ws,x=>x.seat)).seat};
  }));
  assert.equal(new Set(seats.map(s=>s.id)).size,6);
  act(host,{action:'start'});const shop=(await wait(host,x=>x.state?.phase==='shop')).state;
  act(seats[0].ws,{action:'buy',kind:'bubble',shopId:shop.shopId,id:seats[0].id});
  await wait(host,x=>x.state?.players[0].stock.bubble===1);
  for(const seat of seats)act(seat.ws,{action:'ready',id:seat.id,shopId:shop.shopId});
  const r=(await wait(host,x=>x.state?.phase==='aim')).state;
  assert.equal(r.players[0].coins,30);
  const first=seats.find(s=>s.id===r.players[r.active].id);
  const other=seats.find(s=>s!==first);
  act(other.ws,shot(r));assert((await wait(other.ws,x=>x.error)).error);
  const ws=await connect();act(ws,{action:'resume',code,token:first.token});await wait(ws,x=>x.seat);
  act(ws,shot(r));const fly=await wait(host,x=>x.state?.phase==='flight');assert.equal(fly.state.balls.length,1);
});
