// Short, silent recordings built from the same rules as live tables.
// No room, network player or microphone is allocated for a preview.
const E=require('./engine.cjs')
const cache=new Map()
module.exports=function demo(game){
 if(cache.has(game))return cache.get(game)
 const r=E.room(game)
 const seats=Math.max(4,E.find(game).min)
 for(const [i,name] of ['باران','آراد','آوا','نیما','رها'].slice(0,seats).entries())E.join(r,name,i)
 E.control(r,'start')
 r.phase='play'
 if(game==='dub')r.players.forEach(p=>E.act(r,p,'caption',['کسی کیک رو ندید؟','پس این چیه؟','به من نگاه نکن!','یک تکه مونده!'][p.id]))
 if(game==='kebab')for(const q of r.s.tables)E.act(r,r.players[0],'سفارش',q.id)
 if(game==='last')r.t=54
 if(game==='beat')r.t=88
 const frames=[]
 for(let i=0;i<60;i++){
  E.sample(r,i)
  if(!r.logic)for(const p of r.players){
   const a=p.id*.24+i*.1
   let x=Math.cos(a),y=Math.sin(a)
   if(game==='drift'){x=Math.cos((i-12-p.id*2)*.059);y=Math.sin((i-7-p.id*2)*.065)*.52}
   if(game==='taxi'){x=0;y=-1}
   if(game==='kooche'){x=(r.s.ball.x-p.x)/90;y=(r.s.ball.y-p.y)/90}
   E.act(r,p,'move',[x,y])
   if(game==='build'&&Math.abs(p.x)<10)E.act(r,p,'drop')
   if(game==='last'&&i%20===p.id*3)E.act(r,p,'jump')
   if(game==='kebab'&&i%10===0)E.act(r,p,p.jobs[0],Math.min(3,i/10))
  }
  for(let n=0;n<5;n++)E.step(r,.02)
  const {players,s,t}=E.view(r)
  frames.push(JSON.stringify({game,t,players,s},(_,v)=>typeof v==='number'?Math.round(v*100)/100:v))
 }
 const body='['+frames.join(',')+']'
 cache.set(game,body)
 return body
}
