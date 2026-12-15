const {game,stage,panel,randomInt,pick}=require('../../arcade/thinking.cjs')
const headlines=['رونق گردشگری','افزایش تقاضا','افت صادرات','رکود فصلی','قرارداد تازه','رونق جشنواره']
function value(r){
 const {s}=r
 for(const p of r.players){
  const w=r.logic.wallets[p.id]
  p.score=w.cash+w.units.reduce((sum,n,j)=>sum+n*s.assets[j].price,0)
 }
}
function day(r){
 const s=r.s
 const ix=randomInt(s.assets.length),event=pick(headlines)
 s.news=s.round===1?'افتتاح بازار • سرمایهٔ اولیه ۱۰۰۰ سکه':event+' • '+s.assets[ix].name
 if(s.round>1){
  for(const [j,a] of s.assets.entries()){
   const shock=j===ix?(['افت صادرات','رکود فصلی'].includes(event)?-19:21):0
   a.prev=a.price
   a.price=Math.max(15,Math.round(a.price*(100+randomInt(-9,10)+shock+Math.max(-6,Math.min(6,a.flow)))/100))
   a.history.push(a.price);a.flow=0
  }
 }
 for(const p of r.players){
  const w=r.logic.wallets[p.id]
  if(w.ally>=0)w.cash+=15
  w.left=4;w.invite=-1;w.ally=-1
 }
 value(r);s.ready=0;stage(r,'day',95,'روز '+s.round+' از ۲۰')
}
function next(r){
 if(r.s.round===20){value(r);r.done='زنگ پایان بازار';return}
 r.s.round++;day(r)
}
function press(r,i,key){
 const {s,logic:l}=r,w=l.wallets[i],j=+key.slice(1),a=s.assets[j]
 if(key.startsWith('p')){
  const other=l.wallets[j]
  if(other.invite===i){other.ally=i;w.ally=j;other.invite=w.invite=-1}
  else w.invite=j
  return
 }
 if(key==='end')w.left=0
 else{
  const qty=key.startsWith('b')?1:-1
  w.units[j]+=qty;w.cash-=qty*a.price;a.flow+=qty;w.left--
 }
 value(r)
 s.ready=l.wallets.filter(v=>!v.left).length
 if(s.ready===r.players.length)next(r)
}
module.exports=game({
 init(r){
  const names=['طلا','ملک',...r.players.map(p=>'شرکت '+p.name)]
  r.s.assets=names.map((name,i)=>{
   const price=i===0?135:i===1?260:100
   return {name,price,prev:price,history:[price],flow:0}
  })
  r.logic.wallets=r.players.map(p=>({cash:1000,units:names.map((_,j)=>j===p.id+2?1:0)}));day(r)
 },next,press,
 phone(r,i){
  const {s,logic:l}=r,w=l.wallets[i],buttons=[]
  const lines=['ارزش کل '+r.players[i].score+' • '+w.left+' سفارش',s.news]
  if(w.ally>=0)lines.push('شریک امروز • '+r.players[w.ally].name)
  if(w.left){
   for(const [j,a] of s.assets.entries()){
    if(w.cash>=a.price)buttons.push(['b'+j,'خرید '+a.name+' • '+a.price])
    if(w.units[j])buttons.push(['s'+j,'فروش '+a.name+' • '+a.price+' ('+w.units[j]+')'])
   }
   if(w.ally<0&&s.round<20)r.players.forEach(p=>{
    const v=l.wallets[p.id]
    if(i!==p.id&&v.ally<0&&(v.left||v.invite===i))buttons.push(['p'+p.id,(v.invite===i?'قبول همکاری با ':w.invite===p.id?'دعوت شد • ':'دعوت ')+p.name])
   })
   buttons.push(['end','پایان روز من'])
  }
  lines.push('سبد • '+w.units.map((n,j)=>n?s.assets[j].name+' × '+n:'').filter(Boolean).join('، '))
  return panel('نقد • '+w.cash+' سکه',lines,buttons)
 },
 sample(r,f){if(f%6===1)next(r)}
})
