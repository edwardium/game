const notes=[[0,4,7,9,7,4,0,2],[9,9,7,5,4,2,4,5],[0,2,3,7,5,3,2,0],[12,7,4,0,7,4,2,0]]
const titles=['☀ صبح بازار','☔ باران','🚂 راه‌آهن','🌙 مهتاب']
const bands=['سه‌شنبه','چتر زرد','سوت شب','آبی دور']
exports.init=r=>{
 r.s={titles,bands,round:-1}
 r.order=[0,1,2,3].sort(()=>Math.random()-.5)
}
exports.step=r=>{
 const {s,t}=r,i=Math.min(11,Math.floor(t/8))
 if(i===s.round)return
 const n=i<4?i:r.order[i%4]
 s.round=i;s.kind=i<4?'تمرین':i===11?'ضرب':i%3===0?'گروه':'قطعه'
 s.notes=notes[n];s.interval=i===11?.5:i>=8?.23:.39
 s.show=i<4?titles[n]+' • '+bands[n]:i===11?'همراه ضرب بزن':i===10?titles[n].split(' ')[0]:''
 s.options=s.kind==='گروه'?bands:titles
 r.answer=n;r.players.forEach(p=>{p.answered=false;p.tap=-1})
}
exports.act=(r,p,k,v)=>{
 const s=r.s
 if(s.round<4)return
 if(s.kind==='ضرب'){
  const n=Math.round((r.t%8)*2)
  if(k==='tap'&&p.tap<n&&Math.abs(r.t%8-n*.5)<.18){p.tap=n;p.score+=2}
 }else if(!p.answered&&k==='choose'&&Number.isInteger(v)&&v>=0&&v<4){
  p.answered=true
  if(r.answer===v)p.score+=Math.ceil(16-r.t%8)
 }
}
