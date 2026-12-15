const {game,stage,options,panel,shuffle}=require('../../arcade/thinking.cjs')
const prompts=[
 ['با یک ثروت ناگهانی چی کار می‌کنی؟','سفر','خرید خونه','سرمایه‌گذاری','به کسی نمی‌گم'],
 ['یک قدرت عجیب انتخاب کن','پرواز','توقف زمان','نامرئی شدن','حرف زدن با حیوانات'],
 ['جمعه صبح کجایی؟','توی تخت','کوه','صبحانه بیرون','سر کار'],
 ['بهترین هدیه برای تو چیه؟','کتاب','بلیط سفر','گجت','پول نقد'],
 ['کدوم سفر رو انتخاب می‌کنی؟','دریا','کویر','جنگل','شهر تاریخی'],
 ['سر میز شام چی سفارش می‌دی؟','پیتزا','قرمه‌سبزی','کباب','سالاد'],
 ['اگه فیلم بسازی چه سبکیه؟','کمدی','معمایی','علمی تخیلی','عاشقانه'],
 ['توی جمع چه نقشی داری؟','عکاس','برنامه‌ریز','شوخ‌طبع','شنونده'],
 ['اگه شهردار بشی اول چی می‌سازی؟','پارک','مترو','کتابخانه','ورزشگاه'],
 ['اگه یک ساز بلد باشی کدومه؟','پیانو','تار','گیتار','دف'],
 ['توی سفر چی یادت می‌ره؟','شارژر','مسواک','کلید','هیچی'],
 ['نیمه‌شب گرسنه بشی چی می‌خوری؟','میوه','بستنی','ساندویچ','هرچی باشه'],
 ['از کدوم بیشتر بدت میاد؟','ترافیک','صف','سرما','سروصدا'],
 ['دوست داری کجا زندگی کنی؟','کلبهٔ جنگلی','خانه ساحلی','برج','باغ'],
 ['کدوم فصل رو دوست داری؟','بهار','تابستون','پاییز','زمستون'],
 ['چی بیشتر خوشحالت می‌کنه؟','خبر خوب','خواب','غذا','دیدن دوستا'],
 ['کدوم رو بیشتر گم می‌کنی؟','عینک','کلید','گوشی','جوراب'],
 ['اگه مغازه بزنی چی می‌فروشی؟','گل','قهوه','کتاب','لباس'],
 ['توی بازی دنبال چی هستی؟','برد','خنده','یادگیری','رقابت'],
 ['کدوم حیوان همراهت باشه؟','گربه','سگ','طوطی','خرگوش']
]
function ask(r){
 const {s,logic:l}=r
 const [title,...items]=l.deck[s.round-1]
 l.votes={};Object.assign(s,{focus:s.round-1,items,counts:[],received:0,correct:null})
 stage(r,'ask',35,title)
}
function next(r){
 const {s,logic:l,players}=r
 if(s.mode==='reveal'){
  if(s.round===players.length){r.done='پایان ذهن‌خوانی';return}
  s.round++;return ask(r)
 }
 s.correct=l.votes[s.focus]??null
 s.counts=s.items.map(()=>0)
 for(const p of players)if(p.id!==s.focus&&l.votes[p.id]!=null){
  s.counts[l.votes[p.id]]++
  if(s.correct===l.votes[p.id])p.score+=100
 }
 stage(r,'reveal',6,s.correct==null?'سوژه پاسخ نداد':players[s.focus].name+' • '+s.items[s.correct])
}
function press(r,i,key){
 r.logic.votes[i]=Number(key)
 if(++r.s.received===r.players.length)next(r)
}
module.exports=game({
 init(r){r.logic.deck=shuffle(prompts);ask(r)},next,press,
 phone(r,i){
  const {s}=r
  if(s.mode==='reveal')return panel(s.title,['هر حدس درست ۱۰۰ امتیاز'])
  const voted=r.logic.votes[i]!=null
  return panel(s.focus===i?'جواب خودت رو بزن':'حدس بزن '+r.players[s.focus].name+' چی می‌گه',[s.title,voted?'ثبت شد':''],voted?[]:options(s.items))
 },
 sample(r,f){if([6,14,21,30].includes(f))press(r,r.s.received,f%3)}
})
