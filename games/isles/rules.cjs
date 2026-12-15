const {game,panel,stage,pick,randomInt}=require('../../arcade/thinking.cjs')
const goods=['چوب','سنگ','غذا','طلا']
const quests=['دو روستا بساز','چهار منطقه کشف کن','هشت طلا ذخیره کن','یک تجارت کامل کن']
function score(r){
 for(const p of r.players){
  const q=r.s.ports[p.id],task=r.logic.quest[p.id]
  if([q.huts+q.cities>=2,q.land>=4,q.stock[3]>=8,q.trades>0][task])r.logic.bonus[p.id]=true
  p.score=2*q.huts+5*q.cities+q.land+(r.logic.bonus[p.id]?2:0)
 }
 if(r.players.some(p=>p.score>=12))r.done='تمدن شکوفا شد'
}
function season(r){
 const s=r.s
 s.event=s.round===1?'آغاز سفر':pick(['باد موافق','خشکسالی','معدن تازه','طوفان','باران'])
 s.ports.forEach(q=>{
  q.left=2;q.offer=-1
  const a=q.stock
  a[2]+=q.huts;a[3]+=q.cities
  if(s.event==='خشکسالی')a[2]=Math.max(0,a[2]-2)
  if(s.event==='طوفان')a[0]=Math.max(0,a[0]-1)
  if(s.event==='معدن تازه')a[1]+=2
  if(s.event==='باران')a[2]+=2
  if(s.event==='باد موافق')q.left++
 })
 stage(r,'season',140,'فصل '+s.round+' • '+s.event)
 score(r)
}
function next(r){
 if(r.s.round>=18){r.done='پایان فصل هجدهم';return}
 r.s.round++;season(r)
}
function press(r,i,key){
 const {s}=r,q=s.ports[i],a=q.stock
 if(key==='pass')q.left=0
 else if(key[0]==='o'){q.offer=+key.slice(1);return}
 else{
  if(key[0]==='g')a[+key[1]]+=2
  if(key==='hut'){a[0]-=2;a[1]--;a[2]--;q.huts++}
  if(key==='city'){a[1]-=2;a[3]-=2;q.huts--;q.cities++}
  if(key==='land'){a[2]--;q.land++;a[randomInt(4)]++}
  if(key[0]==='t'){
   const b=s.ports[+key.slice(1)],j=b.offer
   b.stock[j]--;a[j]++;a[3]--;b.stock[3]++;b.trades++;q.trades++;b.offer=-1
  }
  q.left--
 }
 if(q.offer>=0&&!a[q.offer])q.offer=-1
 score(r)
 if(!r.done&&s.ports.every(x=>!x.left))next(r)
}
module.exports=game({
 init(r){
  r.s.ports=r.players.map(()=>({stock:[2,1,2,2],land:0,huts:0,cities:0,trades:0}))
  r.logic.quest=r.players.map(()=>randomInt(quests.length));r.logic.bonus={};season(r)
 },next,press,
 phone(r,i){
  const {s,logic:l}=r,q=s.ports[i],a=q.stock
  const lines=[goods.map((g,j)=>g+' '+a[j]).join(' • '),'هدف پنهان • '+quests[l.quest[i]]+(l.bonus[i]?' ✓':' • ۲ امتیاز')]
  if(!q.left)return panel('منتظر فصل بعد',lines)
  const buttons=[]
  if(a[0]>=2&&a[1]&&a[2])buttons.push(['hut','روستا • ۲ چوب، سنگ و غذا'])
  if(q.huts&&a[1]>=2&&a[3]>=2)buttons.push(['city','ارتقا • ۲ سنگ و ۲ طلا'])
  if(a[2])buttons.push(['land','کشف • یک غذا'])
  goods.forEach((g,j)=>buttons.push(['g'+j,'برداشت ۲ '+g]))
  if(a[3])s.ports.forEach((b,j)=>{if(j!==i&&b.offer>=0&&b.stock[b.offer])buttons.push(['t'+j,goods[b.offer]+' از '+r.players[j].name+' • ۱ طلا'])})
  goods.slice(0,3).forEach((g,j)=>{if(a[j])buttons.push(['o'+j,'فروش '+g+' به ۱ طلا'+(q.offer===j?' ✓':'')])})
  if(q.offer>=0)buttons.push(['o-1','لغو پیشنهاد'])
  buttons.push(['pass','پایان فصل من'])
  return panel(q.left+' حرکت مانده',lines,buttons)
 },
 sample(r,f){if(f%6===0){const j=f/6%4;press(r,j,f<24?'hut':f<48?'land':'g1')}}
})
