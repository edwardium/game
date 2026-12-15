const {game,panel,stage,options,shuffle}=require('../../arcade/thinking.cjs')
const pictures=Array.from('🍎🌕🌈🍉🚲🎈🛶⭐🚀📷🎻🍃🌵🌹🍕🐝🐢🐬🐘🦁🥁🍒🏠🔥☕🎁🚕🌊👑⚽🎯🍨🍄🍋💎🍀🐟🌻🧊🎹')
function turn(r,first=false){
 const {s,logic:l}=r
 if(!first)s.side=1-s.side
 s.clue='';s.left=0;s.guesser=null
 l.word=''
 stage(r,'guide',55,'راهنما • '+(s.side?'آبی':'قرمز'))
}
function next(r){turn(r)}
function press(r,i,k,text){
 const {logic:l,s,players}=r
 if(k==='end')return turn(r)
 if(k==='send'){
  if(!/^[\p{L}‌]{1,18}$/u.test(text))return
  l.word=text
  return stage(r,'count',15,'چند تصویر؟')
 }
 if(s.mode==='count'){
  s.left=+k;s.clue=l.word;s.guesser=l.teams[s.side][1+l.cursor[s.side]%(l.teams[s.side].length-1)]
  return stage(r,'guess',60,'انتخاب با '+players[s.guesser].name)
 }
 const j=+k,type=l.key[j]
 s.found[j]=type
 if(type===3){
  players.forEach(p=>p.score=p.id%2===s.side?0:8)
  r.done='سیاه‌چاله! برد تیم '+(s.side?'قرمز':'آبی');return
 }
 if(type<2){
  s.stars[type]++
  players.forEach(p=>p.score=s.stars[p.id%2])
  if(s.stars[type]===7){r.done='هفت ستارهٔ تیم '+(type?'آبی':'قرمز');return}
 }
 l.cursor[s.side]++
 if(type!==s.side||!--s.left)return turn(r)
 s.guesser=l.teams[s.side][1+l.cursor[s.side]%(l.teams[s.side].length-1)]
 stage(r,'guess',45,'انتخاب با '+players[s.guesser].name)
}
module.exports=game({
 init(r){
  const {s,logic:l}=r
  l.key=shuffle([...Array(7).fill(0),...Array(7).fill(1),...Array(10).fill(2),3])
  l.teams=[0,1].map(side=>r.players.map(p=>p.id).filter(i=>i%2===side));l.cursor=[0,0]
  Object.assign(s,{side:0,tiles:shuffle(pictures).slice(0,25),found:Array(25).fill(null),stars:[0,0]})
  turn(r,true)
 },next,press,
 phone(r,i){
  const {s,logic:l}=r,guide=i<2,mine=s.side===i%2
  const lines=[s.title,s.clue?s.clue+' • '+s.left:'']
  let input=null,buttons=[]
  if(guide){
   lines.push('تصاویر تو • '+s.tiles.filter((_,j)=>l.key[j]===i&&s.found[j]==null).join(' '))
   lines.push('سیاه‌چاله • '+s.tiles[l.key.indexOf(3)])
   if(mine&&s.mode==='guide'){input={label:'یک کلمه بدون فاصله',max:18};buttons=[['send','ثبت سرنخ']]}
   if(mine&&s.mode==='count')buttons=[1,2,3,4].map(n=>[n,n+' تصویر'])
  }
  if(i===s.guesser){
   buttons=options(s.tiles).filter(([j])=>s.found[j]==null);buttons.push(['end','پایان نوبت'])
  }
  return panel((guide?'راهنمای ':'عضو تیم ')+(i%2?'آبی':'قرمز'),lines,buttons,input,i===s.guesser?4:2)
 },
 sample(r,f){
  if(f===2)press(r,0,'send','طبیعت')
  if(f===6)press(r,0,'4')
  if([14,25,36,47].includes(f))press(r,r.s.guesser,String(r.logic.key.findIndex((v,j)=>v===0&&r.s.found[j]==null)))
 }
})
