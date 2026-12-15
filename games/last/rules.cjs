const {move,dist,separate,pick}=require('../../arcade/math.cjs')
const titles=['زمین لرزان','سیل اومد','رنگ درست','فرار از بهمن','پل متحرک','تاج طلایی']
function start(r,i){
 const s=r.s={i,title:titles[i],tiles:Array.from({length:40},(_,j)=>j%4),haz:[],wind:0,crown:{x:500,y:280},owner:-1,until:0}
 for(let p of r.players)Object.assign(p,{x:187.5+p.id%6*125,y:210+140*(p.id%2),out:false,ready:0,jump:0,vote:0})
}
exports.init=r=>start(r,0)
exports.act=(r,p,k,v)=>{
 if(p.out&&k==='vote')p.vote=v===1?1:-1
 if(k==='jump'&&!p.out&&p.ready<=r.t){p.jump=r.t+.62;p.ready=r.t+1.6}
}
exports.step=(r,h)=>{
 const i=Math.min(5,Math.floor(r.t/18)),u=r.t%18
 if(i!==r.s.i)start(r,i)
 const {players,s,t}=r
 s.wind=Math.sign(players.reduce((n,p)=>n+p.vote,0))*55
 s.safe= Math.floor(u/4)%4;s.wave=u%4
 s.bridge=280+116*Math.sin(u*1.14)
 s.water=Math.max(0,(u-2)*13)
 if(i===0&&Math.floor(u/.53)>s.haz.length){
  const n=pick(s.tiles.map((v,j)=>v>=0?j:-1).filter(j=>j>=0))
  s.haz.push({n,at:t+1.5});s.tiles[n]=-1
 }
 if(i===3&&s.haz.length<Math.floor(u*2.7))s.haz.push({x:Math.random()*970+15,y:-20})
 if(i===3)for(let q of s.haz)q.y+=h*(166+u*10)
 if(i===5&&s.owner>=0){let a=players[s.owner];s.crown={x:a.x,y:a.y};a.score+=h*3}
 const live=players.filter(p=>!p.out);separate(live,36)
 for(let p of live){
  p.x+=s.wind*h;move(p,h,235)
  let n=Math.floor(p.x/125)+8*Math.floor(p.y/112)
  let lost=i===0?s.haz.some(q=>q.n===n&&q.at<t):
   i===1?Math.abs(p.y-280)>280-s.water:
   i===2?s.wave>3.32&&s.tiles[n]!==s.safe:
   i===3?s.haz.some(q=>dist(q,p)<43):
   i===4?u>2&&Math.abs(p.y-s.bridge-44*Math.sin(p.x/140+u))>124-u*3:false
  if(lost&&p.jump<=t){p.out=true;continue}
  if(i===5&&s.owner!==p.id&&s.until<t&&dist(p,s.crown)<49){s.owner=p.id;s.until=t+1.25}
  p.score+=h
 }
}
