'use strict'
const catalog=require('./catalog.json').filter(g=>!g.prefix||require('node:fs').existsSync(__dirname+'/../games/'+g.id+'/rules.cjs')).filter(g=>process.env.ARCADE_ENABLED===undefined||process.env.ARCADE_ENABLED.split(',').includes(g.id))
const rules=Object.fromEntries(catalog.map(g=>[g.id,require('../games/'+g.id+'/rules.cjs')]))
const find=id=>catalog.find(g=>g.id===id)
const fits=(g,n)=>g&&n>=g.min&&n<=g.max
const u=()=>({x:0,y:0,at:0})
function room(game,party=false){
 return {game,phase:'lobby',players:[],s:{},secret:[],t:0,round:0,queue:[],party:!!party,paused:false,done:'',won:false}
}
function join(r,name,avatar,paint,skin){
 if(r.phase!=='lobby')throw Error('بازی شروع شده')
 if(r.players.length>=find(r.game).max)throw Error('ظرفیت این بازی پر است')
 if(typeof name!=='string'||!name.trim())throw Error('نامت را بنویس')
 name=name.trim().slice(0,16)
 if(r.players.some(p=>p.name===name))throw Error('این نام قبلاً انتخاب شده')
 const p={name,id:r.players.length,avatar:Number.isInteger(avatar)&&avatar>=0&&avatar<12?avatar:0,score:0,total:0,u:u()}
 p.skin=[0,1,2].includes(skin)?skin:0
 const used=new Set(r.players.map(q=>q.paint))
 p.paint=Number.isInteger(paint)&&paint>=0&&paint<12&&!used.has(paint)?paint:Array.from({length:20},(_,i)=>i).find(i=>!used.has(i))
 r.players.push(p);return p
}
function start(r){
 const g=find(r.game)
 if(!fits(g,r.players.length))throw Error('برای این بازی '+g.min+' تا '+g.max+' بازیکن لازم است')
 if(r.players.some(p=>p.offline))throw Error('منتظر اتصال دوبارهٔ بازیکن‌ها هستیم')
 r.players.forEach(p=>{
  const {name,id,avatar,total,paint,skin}=p
  for(const k of Object.keys(p))delete p[k]
  Object.assign(p,{name,id,avatar,total,paint,skin,u:u(),score:0})
 })
 Object.assign(r,{t:0,phase:'ready',delay:3,round:r.round+1,done:'',won:false,paused:false,s:{},secret:[],logic:null,clips:null})
 rules[g.id].init(r)
}
function finish(r){
 r.phase='result';r.done=r.done||'زمان تمام شد';r.clips?.clear()
 for(let p of r.players){
  p.score=Math.round(p.score)
 }
 for(let p of r.players){
  const rank=r.players.filter(q=>q.score>p.score).length
  p.points=(r.s.coop??(find(r.game).genre==='همکاری'))?(r.won?5:0):rank===0?5:rank===1?3:rank===2?2:1
  p.total+=p.points
 }
 r.delay=10
}
function control(r,k,v){
 if(k==='lobby'){
  r.logic=null;r.phase='lobby';r.paused=false;r.queue=[];r.clips?.clear();r.secret=[];r.s={};return
 }
 if(k==='pause'&&['play','ready'].includes(r.phase)){r.paused=!r.paused;return}
 if(!['lobby','result'].includes(r.phase))return
 if(k==='select'&&find(v)){
  if(r.players.length>find(v).max)throw Error('برای این تعداد بازیکن جا نیست')
  control(r,'lobby');r.game=v
 }
 if(k==='party')r.party=!r.party
 if(k==='start'){
  if(r.party&&fits(find(r.game),r.players.length)&&!r.players.some(p=>p.offline))r.players.forEach(p=>p.total=0)
  r.queue=r.party?catalog.filter(g=>g.id!==r.game&&fits(g,r.players.length)).sort(()=>Math.random()-.5).slice(0,4).map(g=>g.id):[]
  start(r)
 }
 if(k==='next'&&r.phase==='result'&&r.queue.length&&!r.players.some(p=>p.offline)){r.game=r.queue.shift();start(r)}
}
function act(r,p,k,v){
 if(r.phase!=='play'||r.paused||!p)return
 if(k==='move'){
  if(!Array.isArray(v)||!Number.isFinite(v[0])||!Number.isFinite(v[1]))return
  const n=Math.max(1,Math.hypot(v[0],v[1]))
  p.u={x:v[0]/n,y:v[1]/n,at:r.t};return
 }
 rules[r.game].act(r,p,k,v)
 if(r.done)finish(r)
}
function step(r,h){
 if(r.paused||r.phase==='lobby')return
 if(r.phase==='ready'){r.delay-=h;if(r.delay<=0)r.phase='play';return}
 if(r.phase==='result'){
  if(r.queue.length&&!r.players.some(p=>p.offline)&&(r.delay-=h)<=0)control(r,'next')
  return
 }
 r.t+=h
 for(const p of r.players)if(r.t-p.u.at>.65)p.u=u()
 rules[r.game].step(r,h)
 if(r.done||r.t>=find(r.game).time)finish(r)
}
function view(r,p){
 const {phase,game,players,paused,party,queue,round,won,done,t,s,delay}=r
 return {phase,game,paused,party,queue,round,won,done,t,s,delay,
  captain:players.find(q=>!q.offline)?.id,private:p&&['play','ready'].includes(phase)?(rules[game].phone?.(r,p)??r.secret[p.id]):undefined,
  players:players.map(({u,...q})=>q)}
}
const sample=(r,i)=>rules[r.game].sample?.(r,i)
module.exports={sample,catalog,find,room,join,act,step,control,view}
