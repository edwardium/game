const clamp=(x,a,b)=>Math.max(a,Math.min(x,b))
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
function move(p,h,s,m=24){
 p.x=clamp(p.x+p.u.x*h*s,m,1000-m)
 p.y=clamp(p.y+p.u.y*h*s,m,560-m)
 if(p.u.x||p.u.y)p.a=Math.atan2(p.u.y,p.u.x)
}
function separate(ps,d){
 for(let a of ps)for(let b of ps)if(b.id>a.id&&dist(a,b)<d){
  let x=Math.atan2(b.y-a.y,b.x-a.x),k=(d-dist(a,b))/2
  a.x-=Math.cos(x)*k;b.x+=Math.cos(x)*k;a.y-=Math.sin(x)*k;b.y+=Math.sin(x)*k
 }
}
const pick=a=>a[Math.floor(Math.random()*a.length)]
module.exports={clamp,dist,move,separate,pick}
