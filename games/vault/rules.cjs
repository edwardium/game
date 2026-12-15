const {game,panel,stage,randomInt,shuffle}=require('../../arcade/thinking.cjs')
const marks=['◆','●','▲','★','☀','♥','⬟','☂','♫','☁']
const titles=['تراز اعداد','کلید نمادها','ردیف گمشده','حافظهٔ خزانه','قفل آخر']
function puzzle(r){
 const {logic:l,s,players}=r
 const n=s.round
 const key=shuffle(marks),digits=shuffle([1,2,3,4,5,6,7,8,9]).slice(0,4)
 let [a,b,c,d]=digits
 let clues=[],display=[]
 if(n===1){
  clues=['مجموع چهار رقم '+(a+b+c+d)+' است.','رقم دوم '+b+' است.','رقم اول '+Math.abs(a-d)+' واحد از چهارمی '+(a>d?'بیشتر':'کمتر')+' است.','رقم سوم '+c+' است.']
  display=['۱','۲','۳','۴']
 }else if(n===2){
  display=digits.map(i=>key[i])
  clues=shuffle(digits.map(i=>key[i]+' برابر '+i+' است.'))
 }else if(n===3){
  digits.forEach((v,j)=>{
   const step=randomInt(1,5)
   clues.push('رقم '+(j+1)+' • از '+(v+step*3)+' شروع کن و ۳ بار '+step+' کم کن.')
  })
  display=['−','−','−','−']
 }else if(n===4){
  display=digits.map(i=>key[i]);l.memory=display.slice()
  clues=shuffle(key.slice(1).map((mark,j)=>mark+' یعنی '+(j+1)))
 }else{
  const sum=a+b+c+d
  display=[key[a],key[b],key[c],key[d]]
  clues=[key[a]+' برابر '+(a+3)+' منهای ۳ است.',key[b]+' را از نصف '+(b*2)+' پیدا کن.',key[c]+' برابر '+(c+1)+' منهای ۱ است.','مجموع هر چهار نماد '+sum+' است.','در آخر جای رقم اول و آخر را عوض کن.']
  digits[0]=d;digits[3]=a
 }
 for(let j=clues.length;j<players.length;j++)clues.push('کنترل کمکی • رقم '+(j%4+1)+' '+(digits[j%4]%2?'فرد':'زوج')+' است.')
 l.parts=players.map((_,i)=>clues.filter((v,j)=>(j+n)%players.length===i))
 l.code=digits.join('');l.votes={}
 Object.assign(s,{display,lock:(n-1)%players.length,flash:r.t+9,retry:0})
 stage(r,'solve',1200,titles[n-1])
}
function press(r,i,key,text){
 const {s,logic:l}=r
 if(key==='repeat'){s.flash=r.t+7;s.display=l.memory;s.penalty+=5;return}
 if(!/^\d{4}$/.test(text))return
 if(text===l.code){
  r.players.forEach(p=>p.score+=20)
  if(s.round===5){r.won=true;r.done='هر پنج قفل باز شد';return}
  stage(r,'open',3,'قفل باز شد')
 }else{s.penalty+=15;s.errors++;s.retry=r.t+3}
}
module.exports=game({
 init(r){Object.assign(r.s,{errors:0,penalty:0});puzzle(r)},press,
 next(r){if(r.s.mode==='open'){r.s.round++;puzzle(r)}},
 step(r){
  if(r.s.round===4&&r.t>r.s.flash&&r.s.mode==='solve')r.s.display=['؟','؟','؟','؟']
  if(r.t+r.s.penalty>=1200)r.done='وقت خزانه تمام شد'
 },
 phone(r,i){
  const {s,logic:l}=r
  if(s.mode==='open')return panel(s.title)
  const mine=i===s.lock,can=mine&&r.t>=s.retry
  const lines=[...l.parts[i],'مسئول رمز • '+r.players[s.lock].name]
  if(s.retry>r.t)lines.push('رمز اشتباه بود • ۱۵ ثانیه جریمه')
  const buttons=can?[['send','باز کردن قفل']]:[]
  if(s.round===4&&mine&&r.t>s.flash)buttons.push(['repeat','نمایش دوباره • ۵ ثانیه جریمه'])
  return panel(s.title,lines,buttons,can?{label:'چهار رقم از چپ به راست',max:4,numeric:true}:null,1)
 },
 sample(r,f){
  if(f===0){r.s.round=2;puzzle(r)}
  if(f===19)press(r,r.s.lock,'send',r.logic.code)
 }
})
