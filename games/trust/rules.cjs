const {game,stage,panel,options,shuffle}=require('../../arcade/thinking.cjs')
function match(r){
 const {s,logic:l,players}=r
 s.pair=[l.order[s.round-1],l.order[s.round%players.length]]
 s.deals=[];s.gain=[];s.moves=[];l.choices={};s.received=0
 stage(r,'deal',30,'مذاکره و پیمان')
}
function next(r){
 const {s,logic:l,players}=r
 if(s.mode==='deal')return stage(r,'decide',20,'اعتماد یا خیانت؟')
 if(s.mode==='reveal'){
  if(s.round>=players.length){r.done='پایان پیمان‌ها';return}
  s.round++;return match(r)
 }
 const [a,b]=s.pair.map(id=>l.choices[id]??2)
 s.moves=[a,b]
 const fee=s.deals.length===2?100:0
 s.gain=a===2||b===2?[0,0]:a===b?(a?[0,0]:[300,300]):a?[500-fee,fee]:[fee,500-fee]
 s.pair.forEach((id,j)=>{
  if(s.moves[j]===0&&l.last[id]===0&&a<2&&b<2)s.gain[j]+=50
  players[id].score+=s.gain[j];l.last[id]=s.moves[j]
 })
 for(const p of players)if(!s.pair.includes(p.id)&&a<2&&b<2&&l.choices[p.id]===a+b)p.score+=50
 stage(r,'reveal',8,a===2||b===2?'تصمیم ناقص • بدون پرداخت':'نتیجهٔ دوئل')
}
function press(r,i,k){
 if(r.s.mode==='deal'){r.s.deals.push(i);return}
 r.logic.choices[i]=+k
 if(++r.s.received===r.players.length)next(r)
}
module.exports=game({
 init(r){r.logic.order=shuffle(r.players.map(p=>p.id));r.logic.last={};match(r)},press,next,
 phone(r,i){
  const {s,logic:l}=r,duel=s.pair.includes(i)
  if(s.mode==='deal')return panel(duel?'مذاکره کن':'به گفت‌وگو گوش بده',['پیمان دوطرفه ۱۰۰ سکه از خائن به طرف مقابل می‌دهد.',s.deals.includes(i)?'پیمان را پذیرفتی':''],duel&&!s.deals.includes(i)?[['sign','قبول پیمان']]:[])
  if(s.mode==='reveal'||l.choices[i]!=null)return panel(s.mode==='reveal'?s.title:'تصمیم ثبت شد')
  return duel?panel('تصمیمت مخفی است',[],options(['اعتماد','خیانت'])):panel('پیش‌بینی کن • ۵۰ سکه',[],options(['هر دو اعتماد','یک خیانت','هر دو خیانت']))
 },
 sample(r,f){if(f===9||f===15)press(r,r.s.pair[f===9?0:1],'sign');if(f===18)next(r);if(f===30){r.logic.choices[r.s.pair[1]]=1;r.logic.choices[r.s.pair[0]]=0;next(r)}}
})
