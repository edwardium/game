const {clamp}=require('../../arcade/math.cjs')
const ball=(a)=>({x:0,y:0,vx:185*Math.cos(a),vy:185*Math.sin(a)})
exports.init=r=>{
 r.s={balls:[ball(Math.random()*6.28)],radius:244,span:Math.PI*2/r.players.length}
 for(let p of r.players)Object.assign(p,{a:p.id*r.s.span,score:10,ready:0,shield:0,magnet:0})
}
exports.act=(r,p,k)=>{
 if(['shield','magnet'].includes(k)&&r.t>=p.ready){p[k]=r.t+2;p.ready=r.t+8}
}
exports.step=(r,h)=>{
 const {s,t,players}=r
 s.radius=234+12*Math.sin(t*.6)
 const w=s.span
 if(s.balls.length<1+Math.floor(t/24))s.balls.push(ball(t))
 for(let p of players){
  const mid=p.id*w;p.a=mid+clamp(p.a-mid+p.u.x*h*w*1.35,-w*.44,w*.44)
 }
 for(let b of s.balls){
  for(let p of players)if(p.magnet>t){b.vx+=h*230*Math.cos(p.a);b.vy+=h*230*Math.sin(p.a)}
  const v=Math.hypot(b.vx,b.vy)||1,f=clamp(v,170,380)/v
  b.vx*=f;b.vy*=f;b.x+=h*b.vx;b.y+=h*b.vy
  if(Math.hypot(b.x,b.y)<s.radius)continue
  let a=Math.atan2(b.y,b.x),i=(Math.round(a/w)+players.length)%players.length,p=players[i]
  let delta=Math.atan2(Math.sin(a-p.a),Math.cos(a-p.a))
  if(p.shield<=t&&Math.abs(delta)>Math.min(.4,w*.24)){
   p.score--;s.flash=t+.45;s.loser=i;Object.assign(b,ball(a+Math.PI+.38));continue
  }
  const bounce=a+Math.PI-clamp(delta*2,-.9,.9)
  b.x=(s.radius-6)*Math.cos(a);b.y=(s.radius-6)*Math.sin(a)
  b.vx=Math.cos(bounce)*(v+15);b.vy=Math.sin(bounce)*(v+15)
 }
}
