const {pick}=require('../../arcade/math.cjs')
const jobs=['سفارش','برنج','کباب','تحویل','ظرف‌ها']
function order(r,i){
 r.s.tables[i]={id:i,food:pick(['کوبیده','جوجه','برگ']),due:r.t+42,rice:0,grill:0,book:false,dirty:false}
}
exports.init=r=>{
 r.s={served:0,lost:0,tables:[],blackout:false,power:28}
 for(let i=0;i<4;i++)order(r,i)
 for(let p of r.players)p.jobs=jobs.filter((_,i)=>i%r.players.length===p.id%5)
}
exports.act=(r,p,k,v)=>{
 const s=r.s,q=s.tables[v]
 if(k==='power'&&s.blackout){s.blackout=false;s.power=r.t+29;return}
 if(!q||!Number.isInteger(v)||s.blackout||!p.jobs.includes(k))return
 if(q.dirty){if(k===jobs[4])order(r,v);return}
 if(k===jobs[0])q.book=true
 if(!q.book)return
 if(k===jobs[1]&&!q.rice)q.rice=r.t+4
 if(k===jobs[2]&&!q.grill)q.grill=r.t+(q.food==='برگ'?8:6)
 if(k===jobs[3]&&q.rice&&q.grill&&Math.max(q.rice,q.grill)<=r.t){
  s.served++;q.dirty=true
  r.players.forEach(p=>p.score=s.served*10)
  if(s.served===8){r.done='هشت سفارش تحویل شد!';r.won=true}
 }
}
exports.step=r=>{
 const s=r.s
 if(r.t>=s.power)s.blackout=true
 for(let q of s.tables){
  if(q.dirty)continue
  if(q.grill&&r.t>q.grill+10){q.grill=0;q.burn=true}
  if(q.due<r.t){s.lost++;order(r,q.id)}
 }
}
