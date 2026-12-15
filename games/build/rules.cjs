const {pick}=require('../../arcade/math.cjs')
function block(){return pick([{w:60,m:3},{w:44,m:1},{w:52,m:2}])}
function balance(p,wind){
 let weighted=0,mass=0
 for(let i=p.stack.length-1;i>0;i--){
  const q=p.stack[i],below=p.stack[i-1]
  weighted+=q.x*q.m;mass+=q.m
  let center=weighted/mass+wind*mass*.22
  if(Math.abs(center-below.x)>below.w/2||Math.abs(center-q.x)>q.w/2)p.stack.splice(i)
 }
 p.score=p.stack.length-1
}
exports.init=r=>{
 for(let p of r.players)Object.assign(p,{stack:[{w:80,m:4,x:0}],next:block(),left:32,ready:0,x:0,offer:false})
}
exports.act=(r,p,k,v)=>{
 if(p.ready>r.t||!p.left)return
 if(k==='trade'){
  let other=r.players.find(q=>q!==p&&q.offer&&q.left&&!q.fall)
  if(other){[p.next,other.next]=[other.next,p.next];p.offer=other.offer=false}
  else p.offer=!p.offer
 }
 if(k==='swap'&&p.left>1){p.left--;p.next=block();p.offer=false}
 if(k==='drop'){
  p.fall={...p.next,x:p.x,at:r.t+.55};p.ready=r.t+1.1;p.left--;p.offer=false
 }
}
exports.step=r=>{
 const s=r.s;s.wind=Math.sin(r.t*.64)*.75;s.quake=r.t%24>22
 for(let p of r.players){
  p.x=Math.sin(r.t*(1.55+p.score*.06)+p.id)*42
  if(p.fall&&p.fall.at<=r.t){
   p.stack.push({...p.fall,x:p.fall.x+s.wind*6});delete p.fall;p.next=block()
   balance(p,s.wind)
  }
  if(s.quake)balance(p,Math.sin(r.t*14)*1.6)
 }
 if(r.players.every(p=>!p.left&&!p.fall))r.done='مصالح تمام شد'
}
