const {game,stage,options,panel,shuffle}=require('../../arcade/thinking.cjs')
const questions=[
 ['شهر روی ابرها با چی خرید می‌کنه؟','قطره‌طلا'],
 ['بهترین عذر یک ساعت خواب‌آلود چیه؟','عقربه‌ام خواب رفت'],
 ['اگه ماه مغازه داشت چی می‌فروخت؟','چراغ خواب'],
 ['اولین قانون جزیرهٔ تنبل‌ها چیه؟','فردا تصویب می‌شه'],
 ['اسم پایتخت گربه‌ها چیه؟','پیشستان'],
 ['جایزهٔ مسابقهٔ سکوت چیه؟','تشویق بی‌صدا'],
 ['یک مکعب چند یال دارد؟','۱۲'],
 ['حاصل جمع زاویه‌های داخلی پنج‌ضلعی چند درجه است؟','۵۴۰'],
 ['اولین حرف الفبای یونانی چیه؟','آلفا'],
 ['کدوم سیاره به سیارهٔ سرخ معروفه؟','مریخ'],
 ['پایتخت ژاپن کجاست؟','توکیو'],
 ['چه چیزی را با واحد هرتز می‌سنجند؟','بسامد']
]
const norm=x=>x.replace(/[\s‌!،؟.]/g,'').replace(/[۰-۹]/g,c=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(c))
function ask(r){
 const {s,logic:l}=r
 const [title,correct]=l.deck[s.round-1]
 l.entries={};l.votes={};l.correct=correct
 Object.assign(s,{items:[],received:0,correct:null,counts:[],kind:questions.slice(0,6).some(q=>q[0]===title)?'جواب خیالی نویسنده':'دانستنی'})
 stage(r,'write',45,title)
}
function next(r){
 const {s,logic:l,players}=r
 if(s.mode==='write'){
  const grouped=new Map([[norm(l.correct),{text:l.correct,authors:[],real:true}]])
  for(const [id,value] of Object.entries(l.entries)){
   const key=norm(value)
   if(!grouped.has(key))grouped.set(key,{text:value,authors:[]})
   grouped.get(key).authors.push(+id)
  }
  l.all=shuffle([...grouped.values()])
  s.items=l.all.map(v=>v.text);s.received=0
  stage(r,'vote',45,s.title)
  if(s.items.length===1)next(r)
 }else if(s.mode==='vote'){
  s.correct=l.all.findIndex(v=>v.real);s.counts=s.items.map(()=>0)
  l.all[s.correct].authors.forEach(i=>players[i].score+=100)
  for(const [id,j] of Object.entries(l.votes)){
   s.counts[j]++
   if(j===s.correct)players[id].score+=100
   else l.all[j].authors.forEach(i=>players[i].score+=50)
  }
  stage(r,'reveal',10,'پاسخ اصلی • '+l.correct)
 }else if(s.round===8)r.done='پایان هشت دور'
 else{s.round++;ask(r)}
}
function press(r,i,key,text){
 const {s,logic:l}=r
 if(s.mode==='write'){
  if(!norm(text))return
  l.entries[i]=text
  if(++s.received===r.players.length)next(r)
 }else{
  l.votes[i]=+key
  if(++s.received+l.all.find(a=>a.real).authors.length===r.players.length)next(r)
 }
}
module.exports=game({
 init(r){r.logic.deck=shuffle([...shuffle(questions.slice(0,6)).slice(0,4),...shuffle(questions.slice(6)).slice(0,4)]);ask(r)},next,press,
 phone(r,i){
  const {s,logic:l}=r
  if(s.mode==='write'&&!l.entries[i])return panel(s.title,[s.kind],[['send','ثبت پاسخ']],{max:40,label:'پاسخ ساختگی'})
  if(s.mode==='vote'&&l.votes[i]==null&&!l.all.some(a=>a.real&&a.authors.includes(i)))return panel(s.title,['جواب اصلی رو پیدا کن'],options(s.items).filter(([id])=>!l.all[id].authors.includes(i)))
  return panel(s.mode==='reveal'?s.title:'ثبت شد • منتظر بقیه')
 },
 sample(r,f){
  if(f===0){r.logic.deck[0]=questions[0];ask(r)}
  if([3,6,9,12].includes(f))press(r,f/3-1,'send',['مه','باد','برفک','رعد'][f/3-1])
  if(f===39)next(r)
 }
})
