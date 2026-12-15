const {move,dist,separate,pick}=require('../../arcade/math.cjs')
function reset(r){
 r.s.ball={x:500,y:280,vx:0,vy:0}
 r.players.forEach((p,i)=>Object.assign(p,{team:i%2,x:i%2?705:295,y:560*(1+(i>>1))/(1+Math.ceil((r.players.length-i%2)/2)),a:i%2?Math.PI:0,ready:0}))
}
exports.init=r=>{r.s={goals:[0,0],field:pick(['کوچه','ساحل','پشت‌بام']),replay:0};r.history=[];reset(r)}
function kick(p,b,a,v){b.vx=Math.cos(a)*v;b.vy=Math.sin(a)*v;b.last=p.id}
exports.act=(r,p,k,v)=>{
 if(r.s.penalty){
  const q=r.s.penalty
  if(k==='penalty'&&!q.call&&!p.locked&&[q.striker,q.keeper].includes(p.id)&&[0,1,2].includes(v)){
   r.aim[p.id]=v;p.locked=true
  }
  return
 }
 if(r.s.replay||p.ready>r.t)return
 if(k==='tackle'){p.dash=r.t+.22;p.ready=r.t+1.4;return}
 const b=r.s.ball
 if(dist(p,b)>64)return
 if(k==='shoot')kick(p,b,p.a,640)
 if(k==='pass'){
  const mate=r.players.filter(q=>q!==p&&q.team===p.team).sort((a,b)=>dist(p,a)-dist(p,b))[0]
  kick(p,b,mate?Math.atan2(mate.y-p.y,mate.x-p.x):p.a,390)
 }
}
exports.step=(r,h)=>{
 const {players,s,t}=r
 if(s.penalty||(t>=90&&s.goals[0]===s.goals[1]&&!s.replay)){
  const index=Math.min(5,Math.floor((t-90)/5)),team=index%2
  if(!s.penalty||s.penalty.index!==index){
   const side=players.filter(p=>p.team===team),opponents=players.filter(p=>p.team!==team)
   const shooter=side[Math.floor(index/2)%side.length],keeper=opponents[Math.floor(index/2)%opponents.length]
   r.aim={};s.penalty={index,striker:shooter.id,keeper:keeper.id}
   players.forEach(p=>{p.locked=false;p.x=p.id===shooter.id?(team?200:800):p.id===keeper.id?(team?34:966):400+p.team*200;p.y=[shooter,keeper].includes(p)?280:290+p.id*24})
   s.ball={x:team?168:832,y:280}
  }
  const q=s.penalty
  if(t-90-index*5>=3.8&&!q.call){
   const shot=r.aim[q.striker],save=r.aim[q.keeper]
   if(shot!==undefined&&shot!==save){s.goals[team]++;q.call='گل شد!'}
   else q.call=shot===undefined?'زمان تمام شد':'مهار شد!'
   s.ball.x=team?18:982;s.ball.y=280+((shot??1)-1)*62
   players[q.keeper].y=280+((save??1)-1)*62
   players.forEach(p=>p.score=s.goals[p.team])
  }
  return
 }
 if(s.replay){
  s.replay=Math.max(0,s.replay-h);s.echo=r.history[Math.floor((1-s.replay/2)*r.history.length)]
  if(!s.replay){reset(r);r.history=[];delete s.echo}
  return
 }
 const b=s.ball
 for(const p of players){
  move(p,h,p.dash>t?440:225,25)
  if(dist(p,b)<32&&Math.hypot(b.vx,b.vy)<310){
   const a=Math.atan2(b.y-p.y,b.x-p.x)
   kick(p,b,a,Math.max(90,245*Math.hypot(p.u.x,p.u.y)))
   b.x=p.x+Math.cos(a)*32;b.y=p.y+Math.sin(a)*32
  }
 }
 separate(players,37)
 b.x+=b.vx*h;b.y+=b.vy*h;b.vx*=.983;b.vy*=.983
 r.history.push([b.x,b.y,...players.flatMap(p=>[p.x,p.y])]);if(r.history.length>36)r.history.shift()
 if(b.y<12||b.y>548){b.vy*=-1;b.y=b.y<12?12:548}
 if(b.x<10||b.x>990){
  if(Math.abs(b.y-280)<86){
   const side=b.x>500?0:1;s.goals[side]++;s.replay=2;s.call=pick(['چه گلی شد!','تور دروازه لرزید!','دروازه‌بان کجا بود؟'])+' • '+(side?'آبی':'قرمز')
   players.forEach(p=>p.score=s.goals[p.team])
  }else{b.vx*=-1;b.x=b.x<10?10:990}
 }
}
