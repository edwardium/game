const {dist,clamp,pick}=require('../../arcade/math.cjs')
const roads=[80,248,416,584,752,920],rows=[64,208,352,496]
const stop=()=>({x:pick(roads),y:pick(rows)})
function rider(s,i){
 const free=()=>{let q;do q=stop();while(s.riders.some(b=>dist(b,q)<1));return q}
 const q=free();let dest
 do dest=stop();while(dist(q,dest)<300)
 s.riders[i]={...q,dest,fare:Math.round(dist(q,dest)/6),who:pick(['دانشجو','گردشگر','آشپز','تاجر','نوازنده'])}
}
exports.init=r=>{
 r.s={roads,rows,riders:[],traffic:rows.map((y,i)=>({x:i*210,y:y+14,v:i%2?-135:120}))}
 for(let p of r.players){
  Object.assign(p,{x:roads[p.id%6],y:p.id<6?496:352,a:0,level:0,health:3,ready:0})
  rider(r.s,p.id)
 }
}
exports.act=(r,p,k)=>{
 if(k==='upgrade'&&p.score>=60&&p.level<3){p.score-=60;p.level++}
 if(k==='fix'&&p.health<3&&p.score>=15){p.score-=15;p.health=3}
}
exports.step=(r,h)=>{
 const {players,s,t}=r
 s.rain=t%45>32;s.night=t%60>30;s.red=t%10<4
 for(let c of s.traffic)c.x=(c.x+h*c.v+1000)%1000
 for(let p of players){
  const speed=(152+24*p.level)*(s.rain?.8:1)*(p.health?.99:.57)
  let x=p.u.x,y=p.u.y
  let tx=clamp(p.x+h*speed*x,60,940),ty=clamp(p.y+h*speed*y,44,516)
  if(rows.some(v=>Math.abs(p.y-v)<=20)||roads.some(v=>Math.abs(tx-v)<=20))p.x=tx
  if(roads.some(v=>Math.abs(p.x-v)<=20)||rows.some(v=>Math.abs(ty-v)<=20))p.y=ty
  if(x||y)p.a=Math.atan2(y,x)
  const hit=s.traffic.some(q=>dist(q,p)<24),red=s.red&&dist(p,{x:416,y:208})<26
  if((hit||red)&&t>p.ready){
   p.ready=t+2;p.health=Math.max(0,p.health-1);p.score=Math.max(0,p.score-10);p.note=red?'جریمه چراغ':'تصادف'
  }
  if(Math.hypot(x,y)>.25)continue
  if(p.trip&&dist(p,p.trip.dest)<40){p.score+=p.trip.fare;delete p.trip}
  else if(!p.trip){
   const i=s.riders.findIndex(q=>dist(q,p)<38)
   if(i>=0){p.trip=s.riders[i];rider(s,i)}
  }
 }
}
