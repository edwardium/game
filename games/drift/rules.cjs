const {dist,separate,pick}=require('../../arcade/math.cjs')
const gates=[[904,280],[500,481],[96,280],[500,79]]
const radius=p=>Math.hypot((p.x-500)/404,(p.y-280)/201)
exports.init=r=>{
 r.s={gates,map:pick(['تهران','کویر','شمال','شب نئونی']),weather:'صاف'}
 r.players.forEach((p,i)=>Object.assign(p,{x:482-79*Math.floor(i/2),y:64+i%2*34+Math.floor(i/2)**2*4,a:0,vx:0,vy:0,boost:0,slide:0,ready:0,gate:0}))
}
exports.act=(r,p,k)=>{
 if(k==='turbo'&&r.t>=p.ready){p.boost=r.t+1.25;p.ready=r.t+6}
 if(k==='slide')p.slide=r.t+.7
}
function step(r,h){
 if(r.s.finish){if(r.t>=r.s.finish)r.done=r.s.call;return}
 const {players,s,t}=r
 s.weather=t%35>25?'باران':'صاف'
 for(const p of players){
  const k=radius(p),shortcut=Math.abs(p.x-500)>155&&Math.abs(p.y-280)>72&&k<.83&&k>.62
  const off=(k<.75||k>1.25)&&!shortcut,vel=off?85:p.boost>t?445:shortcut?340:266
  const drag=Math.min(1,h*(p.slide>t?2.4:s.weather==='باران'?5:10))
  p.vx+=(vel*p.u.x-p.vx)*drag;p.vy+=(vel*p.u.y-p.vy)*drag
  p.x+=h*p.vx;p.y+=h*p.vy
  if(p.u.x||p.u.y)p.a=Math.atan2(p.u.y,p.u.x)
  const q=radius(p)
  if(q<.61||q>1.38||p.x<16||p.x>984||p.y<16||p.y>544){p.x-=h*p.vx;p.y-=h*p.vy;p.vx*=.2;p.vy*=.2}
  if(dist(p,gatesAsPoint(p.gate))<106){
   p.gate++;if(p.gate===12){s.finish=t+2;s.call='پرچم شطرنجی • '+p.name;s.champ=p.id;p.score=1200;return}
  }
  p.score=p.gate*100+Math.max(0,99-Math.floor(dist(p,gatesAsPoint(p.gate))/5))
 }
 separate(players,34)
 for(const p of players){
  let k=radius(p)
  if(k<.63||k>1.35){let f=(k<.63?.63:1.35)/k;p.x=500+(p.x-500)*f;p.y=280+(p.y-280)*f}
  p.x=Math.min(983,Math.max(17,p.x));p.y=Math.min(543,Math.max(17,p.y))
 }
}
function gatesAsPoint(i){const [x,y]=gates[i%4];return {x,y}}
exports.step=step
