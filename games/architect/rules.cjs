const {game,stage,panel,randomInt}=require('../../arcade/thinking.cjs')
const colors=['قرمز','زرد','آبی']
const blank=()=>Array.from({length:9},()=>({h:0,c:0}))
function puzzle(r){
 const {logic:l,s}=r
 l.target=blank().map((_,i)=>({h:randomInt(1,s.round<3?3:4),c:randomInt(3)}))
 l.paint=r.players.map(()=>0)
 s.boards=l.teams.map(()=>blank());s.complete=l.teams.map(()=>false)
 s.builders=l.teams.map(a=>a[(s.round-1)%a.length]);s.title='سازهٔ '+s.round
 stage(r,'build',160,s.round===5?'فقط با اشاره!':s.title)
}
function evaluate(r){
 const {s,logic:l}=r
 s.boards.forEach((b,team)=>{
  let correct=b.filter((q,j)=>q.h===l.target[j].h&&q.c===l.target[j].c).length
  if(correct===9)l.perfect[team]++
  for(const id of l.teams[team])r.players[id].score+=correct*10+(correct===9?l.bonus[team]:0)
 })
 s.solution=l.target
 stage(r,'review',8,'طرح اصلی')
}
function next(r){
 const {s,logic:l}=r
 if(s.mode==='build')return evaluate(r)
 if(s.round===5){r.won=l.perfect[0]>=3;r.done=s.boards.length===1?l.perfect[0]+' سازهٔ کامل':'پایان ساخت';return}
 delete s.solution;s.round++;puzzle(r)
}
function press(r,i,k){
 const {s,logic:l}=r,team=i%l.teams.length
 if(k[0]==='c'){l.paint[i]=+k[1];return}
 const q=s.boards[team][+k]
 if(q.c!==l.paint[i]){q.c=l.paint[i];q.h=1}
 else q.h=(q.h+1)%4
 if(s.boards[team].every((v,j)=>v.h===l.target[j].h&&v.c===l.target[j].c)){
  s.complete[team]=true;l.bonus[team]=Math.ceil((s.until-r.t)/8)
  if(s.complete.every(Boolean))evaluate(r)
 }
}
module.exports=game({
 init(r){
  const count=r.players.length<4?1:2
  r.logic.teams=Array.from({length:count},(_,j)=>r.players.map(p=>p.id).filter(i=>i%count===j))
  r.logic.bonus=[0,0];r.logic.perfect=[0,0];r.s.coop=count===1
  puzzle(r)
 },next,press,
 phone(r,i){
  const {s,logic:l}=r,team=i%l.teams.length
  const header='گروه '+(team+1)+' • '+r.players[s.builders[team]].name+' معمار است'
  if(s.mode==='review'||s.complete[team])return panel(header,[s.complete[team]?'عالی! سازه کامل شد.':'طرح اصلی رو روی میز ببین'])
  if(s.builders[team]===i){
   const buttons=colors.map((v,j)=>['c'+j,(j===l.paint[i]?'✓ ':'')+v])
   s.boards[team].forEach((q,j)=>buttons.push([j,(j+1)+' • '+(q.h?colors[q.c]+' '+q.h:'خالی')]))
   return panel(header,['اول رنگ و بعد خانه را بزن. هر لمس یک طبقه اضافه می‌کند. بعد از طبقه سوم خانه خالی می‌شود.'],buttons,null,3)
  }
  const peers=l.teams[team].filter(id=>id!==s.builders[team]),position=peers.indexOf(i)
  let lines=['شماره‌ها از راست به چپ و از ردیف عقب به جلو هستند.']
  const plan={}
  if(position===0)plan.colors=l.target.map(v=>colors[v.c])
  if(peers.length===1||position===1)plan.heights=l.target.map(v=>v.h)
  if(position>=2)lines.push('نمای روبه‌رو • بلندترین ستون هر ردیف از راست',...[0,1,2].map(j=>(j+1)+' • '+Math.max(...l.target.filter((_,i)=>i%3===j).map(v=>v.h))))
  if(s.round===5)lines.unshift('فقط با اشاره راهنمایی کن')
  return {...panel(header,lines),plan}
 },
 sample(r,f){
  if(f%3===0)r.s.boards.forEach((b,j)=>{const n=(f/3+j)%9;b[n]={...r.logic.target[n]}})
 }
})
