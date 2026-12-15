const {pick}=require('../../arcade/math.cjs')
exports.init=r=>{
 r.s={stage:'record',line:-1,scene:pick(['گم شدن کیک تولد','مصاحبه با یک فضایی','چمدان اشتباهی'])}
 r.clips=new Map()
 const roles=['گربه','خرس','روباه','پاندا','خرگوش','شیر','موش','سگ','قورباغه','ببر','جغد','میمون']
 r.players.forEach(p=>{p.role=roles[p.id]})
}
exports.act=(r,p,k,v)=>{
 if(r.s.stage==='record'){
  if(k==='caption'&&typeof v==='string'&&v.trim()){
   p.caption=v.trim().slice(0,90);p.sent=true;r.clips.delete(p.id)
  }
  if(k==='clip'&&typeof v==='string'&&v.length<360000&&/^data:audio\/(webm|mp4|ogg)(;codecs=[a-zA-Z0-9.,-]+)?;base64,[A-Za-z0-9+/]+=*$/.test(v)){
   r.clips.set(p.id,v);p.caption='';p.sent=true
  }
 }
 if(k==='vote'&&r.s.stage==='vote'&&!p.voted&&Number.isInteger(v)&&r.players[v]&&v!==p.id){
  p.voted=true;r.players[v].score++
  if(r.players.every(q=>q.voted))r.done='نتیجهٔ رأی‌گیری'
 }
}
exports.step=r=>{
 const {s,t,players}=r
 if(s.stage==='record'&&(t>=70||players.every(p=>p.sent))){
  s.start=t;s.stage='play'
 }
 if(s.stage==='play'){
  s.line=Math.floor((t-s.start)/6)
  if(s.line>=players.length){s.stage='vote';s.until=t+32;r.clips.clear()}
 }
 if(s.stage==='vote'&&t>=s.until)r.done='پایان رأی‌گیری'
}
