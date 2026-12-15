import * as T from '/three.js'
// A transparent orthographic scene shares screen coordinates with the playfield.
const scene=new T.Scene(),camera=new T.OrthographicCamera(-500,500,280,-280,.1,2000)
camera.position.z=1000
const light=new T.DirectionalLight(0xfff0cc,2.4)
light.position.set(-350,550,450)
scene.add(light,new T.HemisphereLight(0xf1fbff,0xb6ade4,1.9))
const pool=[],box=new T.BoxGeometry(),sphere=new T.SphereGeometry(.5,18,14),mats=new Map()
let index=0,gl
function solid(x,y,z,w,h,d,color,round=false,ax=0,ay=0,az=0){
 if(!mats.has(color))mats.set(color,new T.MeshStandardMaterial({color,roughness:.48,metalness:.1}))
 let obj=pool[index]
 if(!obj){obj=new T.Mesh(box,mats.get(color));pool.push(obj);scene.add(obj)}
 obj.visible=true;obj.material=mats.get(color);obj.geometry=round?sphere:box
 obj.position.set(x-500,280-y,z);obj.scale.set(w,h,d);obj.rotation.set(ax,ay,az,'ZXY');index++
}
function car(p,color,taxi){
 const {x,y,a}=p,sa=Math.sin(a),ca=Math.cos(a)
 function part(u,v,z,w,h,d,col){
  solid(x+ca*u-sa*v,y+sa*u+ca*v-z*.32,z,w,h,d,col,false,.15,-.06,-a)
 }
 for(let u of [-12,12])for(let v of [-12,12])part(u,v,1,10,6,8,'#141829')
 part(0,0,6,43,24,9,color);part(-1,0,12,24,21,6,'#16263d');part(-3,0,16,15,19,4,color)
 for(let v of [-8,8]){part(18,v,11,5,6,3,'#fffaaf');part(-20,v,12,4,6,3,'#ef2047')}
 if(p.skin===1)part(-4,0,20,13,5,2,'#fff')
 if(p.skin===2)for(let y of [-7,7])part(-3,y,19,14,3,3,'#ffec4a')
 if(taxi)part(-3,0,20,7,13,6,'#ffef9a')
 else part(-19,0,15,5,31,4,'#102545')
}
function jumper(p,color,t){
 const walk=Math.sin(t*17)*Math.min(1,Math.hypot(p.u?.x||0,p.u?.y||0)+.4)
 const x=p.x,y=p.y-(p.jump>t?38*Math.sin((p.jump-t)/.62*Math.PI):0)
 for(let i of [-1,1]){
  solid(x+i*10,y+13+walk*i*4,2,14,12,16,'#282449',true)
  solid(x+i*19,y-2-walk*i*3,2,12,16,12,color,true)
 }
 solid(x,y-5,8,39,43,31,color,true)
 solid(x,y-6,17,31,25,17,'#fff3de',true)
 for(let i of [-1,1])solid(x+i*6,y-7,25,4,8,5,'#182042',true)
 solid(x,y,26,6,3,3,'#973239',true)
}
export function render(canvas,r,colors){
 if(!gl){
  gl=new T.WebGLRenderer({alpha:true,antialias:true})
  gl.setSize(1400,784,false);gl.domElement.style.pointerEvents='none'
 }
 if(gl.getContext().isContextLost())return false
 if(!gl.domElement.isConnected)canvas.after(gl.domElement)
 index=0
 const {players,s,t}=r
 const width=1000/players.length,h=Math.min(34,395/Math.max(1,...players.map(p=>p.stack?.length||0)))
 for(const p of players){
  if(p.out)continue
  if(r.game==='last')jumper(p,colors[p.id],t)
  else if(r.game==='build'){
   const x=(p.id+.5)*width
   function brick(q,y){
    solid(x+q.x,y+h/2,1,q.w,h*.94,23,colors[q.m+2],false,.19,-.18,s.quake?.04*Math.sin(t*12):0)
   }
   p.stack.forEach((q,i)=>brick(q,498-h*i))
   if(p.fall)brick(p.fall,80+(1-(p.fall.at-t)/.55)*(418-h*p.stack.length))
   else if(p.left)brick({...p.next,x:p.x},80)
  }else car(p,colors[p.paint??p.id],r.game==='taxi')
 }
 for(let i=index;i<pool.length;i++)pool[i].visible=false
 gl.render(scene,camera)
 return true
}
