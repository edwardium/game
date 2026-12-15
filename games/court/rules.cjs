const {game,panel,stage,options,shuffle,randomInt,majority}=require('../../arcade/thinking.cjs')
const roles=[
 ['خزانه‌دار','هر ۳ سکه در خزانهٔ عمومی ۱ امتیاز'],
 ['تاجر','هر بار رونق تجارت ۴ امتیاز'],
 ['شورشی','هر تغییر پادشاه ۶ امتیاز'],
 ['مشاور','هر فرمان تصویب‌شده ۳ امتیاز'],
 ['جاسوس دربار','هر رأی درست به وزیر منتخب ۳ امتیاز']
]
const edicts=['مالیات','تجارت آزاد','تقسیم خزانه']
function council(r){
 const {s,logic:l}=r
 l.votes={};l.rebels={}
 s.edict=null;s.received=0;s.news='پادشاه فرمان این شورا را انتخاب می‌کند.'
 stage(r,'decree',50,'فرمان سلطنتی')
}
function next(r){
 const {s,players,logic:l}=r
 if(s.mode==='decree'){
  s.edict??=1;s.news=edicts[s.edict]+' • رأی مخفی و انتخاب وزیر'
  return stage(r,'council',120,'مجلس دربار')
 }
 if(s.mode==='council'){
  const votes=Object.values(l.votes)
  const winner=majority(votes.map(v=>v.nominee))
  if(winner!=null&&winner!==s.king)s.minister=winner
  const passed=votes.filter(v=>v.ok).length>players.length/2
  for(let p of players){
   const b=l.stats[p.id]
   if(l.votes[p.id]?.nominee===s.minister)b.guesses++
   if(p.id===s.king)b.influence+=2
   if(p.id===s.minister)b.influence+=1
  }
  if(passed){
   l.passed++
   if(s.edict===0)for(let b of l.stats)if(b.coins){b.coins--;s.bank++}
   if(s.edict===1){l.trade++;l.stats.forEach(b=>b.coins+=2)}
   if(s.edict===2){let gift=Math.floor(s.bank/players.length);l.stats.forEach(b=>b.coins+=gift);s.bank-=gift*players.length}
  }
  s.news=edicts[s.edict]+(passed?' تصویب شد':' رد شد')
  s.received=0
  return stage(r,'rebellion',70,'تغییر پادشاه؟')
 }
 if(s.mode==='rebellion'){
  const change=Object.values(l.rebels).filter(Boolean).length>players.length/2
  if(change){[s.king,s.minister]=[s.minister,s.king];l.changes++}
  s.news=change?'تاج به وزیر رسید':'پادشاه در قدرت ماند'
  if(s.round===6){
   for(const p of players){
    const b=l.stats[p.id]
    p.score=b.coins+b.influence+[Math.floor(s.bank/3),l.trade*4,l.changes*6,l.passed*3,b.guesses*3][b.role]
   }
   s.roles=l.stats.map(q=>roles[q.role][0])
  }
  return stage(r,'reveal',10,'نتیجهٔ شورا')
 }
 if(s.round===6){r.done='پایان فرمانروایی';return}
 s.round++;council(r)
}
function press(r,i,key){
 const {s,logic:l,players}=r
 if(s.mode==='decree'){s.edict=+key;return next(r)}
 if(s.mode==='council'){
  if(!l.votes[i]){l.votes[i]={ok:key==='0'};return}
  l.votes[i].nominee=+key
 }else l.rebels[i]=key==='0'
 if(++s.received===players.length)next(r)
}
module.exports=game({
 init(r){
  const n=r.players.length,king=randomInt(n)
  Object.assign(r.s,{king,minister:(king+1)%n,bank:2*n})
  Object.assign(r.logic,{changes:0,trade:0,passed:0,stats:shuffle(r.players.map(p=>({role:p.id%5,coins:5,guesses:0,influence:0})))})
  council(r)
 },next,press,
 phone(r,i){
  const {s,logic:l}=r,b=l.stats[i],role=roles[b.role]
  const lines=['هدف مخفی • '+role.join(' • '),'سکه '+b.coins+' • نفوذ '+b.influence,s.news]
  let buttons=[]
  if(s.mode==='decree'&&i===s.king)buttons=options(edicts)
  if(s.mode==='council'){
   if(!l.votes[i])buttons=options(['موافقم','مخالفم'])
   else if(l.votes[i].nominee==null){lines.push('وزیر رو انتخاب کن');buttons=options(r.players.map(p=>p.name)).filter(a=>+a[0]!==s.king)}
  }
  if(s.mode==='rebellion'&&l.rebels[i]==null)buttons=options(['برکناری','ابقا'])
  return panel(i===s.king?'پادشاه':i===s.minister?'وزیر':'عضو شورا',lines,buttons)
 },
 sample(r,f){
  if(f===10)press(r,r.s.king,'1')
  if(f===25)for(const p of r.players){press(r,p.id,'0');press(r,p.id,String(r.s.minister))}
  if(f===39)for(const p of r.players)press(r,p.id,'0')
 }
})
