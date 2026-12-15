const {game,stage,panel,options,pick,randomInt,shuffle,majority}=require('../../arcade/thinking.cjs')
const methods=['چمدان جابه‌جا شده','جعبهٔ دوقلو','پاکت پستی','گلدان لابی']
const traces=['چرخِ چمدان','مخملِ جعبه','تمبرِ پست','خاکِ گلدان']
const scenes=['دوربین راهرو','گزارش آسانسور','دفتر امانات']
function investigate(r){
 const {s,logic:l}=r
 l.ready={};s.received=0
 stage(r,'talk',450,scenes[s.round-1])
 s.report=['شمارهٔ طبقه روی کارت جا مانده.','آخرین رقم اتاق روی رسید افتاده.','یکی از بسته‌ها با الماس خارج شده.'][s.round-1]
}
function next(r){
 const {s,logic:l,players}=r
 if(s.mode==='talk'){
  if(s.round<3){s.round++;return investigate(r)}
  s.received=0;s.report='مظنون و روش را مخفیانه انتخاب کنید.'
  return stage(r,'vote',180,'رأی نهایی')
 }
 if(s.mode==='reveal'){r.done=players[l.culprit].name+' • '+methods[l.method];return}
 const votes=Object.values(l.ballots).filter(v=>v.method!=null)
 const a=majority(votes.map(v=>v.person))
 const b=majority(votes.map(v=>v.method))
 const solved=a===l.culprit&&b===l.method
 for(const p of players)p.score=p.id===l.culprit?(solved?0:300):(solved?300:0)
 s.report='مجرم • '+players[l.culprit].name+'    |    '+methods[l.method]
 s.vote=(players[a]?.name||'بدون اکثریت')+' • '+(methods[b]||'بدون اکثریت')
 stage(r,'reveal',12,solved?'پرونده حل شد':'مجرم گریخت')
}
function press(r,i,key){
 const {logic:l,s}=r
 if(s.mode==='talk'){
  l.ready[i]=true;s.received++
  if(s.received>r.players.length/2)next(r)
 }else if(key.startsWith('p'))l.ballots[i]={person:+key.slice(1)}
 else{l.ballots[i].method=+key;if(++s.received===r.players.length)next(r)}
}
module.exports=game({
 init(r){
  const {players,s,logic:l}=r
  const rooms=shuffle(players.map((_,i)=>101+100*Math.floor(i/4)+i%4))
  const culprit=randomInt(players.length),method=randomInt(4),room=rooms[culprit]
  Object.assign(l,{culprit,method,ballots:{},files:players.map(()=>[])})
  s.hotel=pick(['هتل ماه','عمارت آبی','هتل رز']);s.rooms=rooms;s.methods=methods
  const ids=shuffle(players.map(p=>p.id).filter(i=>i!==culprit))
  const facts=['طبقهٔ صاحب کارت '+Math.floor(room/100)+' بوده.','رقم آخر اتاق '+room%10+' بوده.','روی میز اثر '+traces[method]+' پیدا شد.']
  ids.forEach((id,j)=>l.files[id].push([j%3+1,j<3?facts[j]:'اتاق '+rooms[id]+' از فهرست مظنون‌ها خط خورد.']))
  l.files[culprit]=[[1,'ردت را با یک روایت ساختگی بپوشان.'],[3,'روش تو • '+methods[method]]]
  investigate(r)
 },next,press,
 phone(r,i){
  const {logic:l,s}=r,lines=l.files[i].filter(([n])=>n<=s.round).map(a=>a[1])
  const role=(i===l.culprit?'تو مجرمی':'تو کارآگاهی')+' • اتاق '+s.rooms[i]
  let buttons=[]
  if(s.mode==='talk'&&!l.ready[i])buttons=[['ready','ادامهٔ بررسی']]
  if(s.mode==='vote'){
   const v=l.ballots[i]
   if(!v){lines.push('مظنون کیه؟');buttons=options(r.players.map(p=>p.name),'p')}
   else if(v.method==null){lines.push('الماس چطور خارج شد؟');buttons=options(methods)}
   else lines.push('رأی ثبت شد')
  }
  return panel(role,lines,buttons)
 },
 sample(r,f){if([15,31,47].includes(f))next(r)}
})
