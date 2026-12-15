import * as T from '/three.js';
const TAU=Math.PI*2;
const palette=['#12bccc','#ff4e46','#fec21c','#ac6bf8','#72c938','#ff67aa','#4478ff','#ff872d'];
const team=['#267afa','#ff4e46'];
const gifts={shield:['#196aff','◆'],rapid:['#e95029','»'],speed:['#0f966a','⚡']};
const color=p=>p.side>=0?team[p.side]:palette[p.color];
const path=(c,x,y,w,h,r)=>{c.beginPath();c.roundRect(x,y,w,h,r);c.fill()};
function disk(c,x,y,r,fill){c.fillStyle=fill;c.beginPath();c.arc(x,y,r,0,TAU);c.fill()}
function tile(){
  const el=document.createElement('canvas');el.width=1680;el.height=960;
  const c=el.getContext('2d');c.scale(60,60);
  c.fillStyle='#ffda8b';c.fillRect(0,0,28,16);
  for(let i=0;i<3200;i++)disk(c,28*Math.random(),16*Math.random(),.064*Math.random(),i%2?'#e095484c':'#fff3b177');
  c.lineWidth=.11;c.strokeStyle='#ffefb2';c.setLineDash([.38,.26]);c.strokeRect(.34,.34,27.32,15.32);
  c.translate(14,8);c.beginPath();c.arc(0,0,2.1,0,TAU);c.stroke();
  c.moveTo(0,-7.7);c.lineTo(0,7.7);c.stroke();
  for(let j=0;j<2;j++){
    c.strokeStyle='#b5733730';c.setLineDash([.12,.1]);c.lineWidth=.25;
    for(const d of [0,.7]){
      c.beginPath();c.moveTo(-14,-4+d);c.bezierCurveTo(-8,-9+d,-5,2+d,-1,-8+d);c.stroke();
      c.beginPath();c.moveTo(-13,8);c.lineTo(-8+d,1);c.lineTo(-4+d,0);c.stroke();
    }
    c.rotate(Math.PI);
  }
  return el;
}
export function arena(canvas,hud){
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-15,15,8.5,-8.5,.1,100);
  camera.position.set(0,35,14);camera.lookAt(0,0,0);
  const c=hud.getContext('2d'),sand=tile(),models=new Map(),fixed=new T.Group();
  scene.add(fixed);
  const graph=new Map(),paints=new Map();
  let renderer,frame,old=0,layout='',seen=0,particles=[],state,shake=0;
  const tracks=[];
  try{
    renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true});
    renderer.setSize(1500,850,false);
  }catch{canvas.hidden=true}
  const lit=new T.HemisphereLight(0xfff9df,0xffdbcd,1.95);
  const sun=new T.DirectionalLight(0xfff4db,2.1);sun.position.set(-7,12,4);scene.add(lit,sun);
  function shape(group,geom,paint,x,y,z){
    if(!paints.has(paint))paints.set(paint,new T.MeshStandardMaterial({color:paint,roughness:.55}));
    const m=new T.Mesh(geom,paints.get(paint));m.position.set(x,y,z);group.add(m);return m;
  }
  function geometry(id,fn){if(!graph.has(id))graph.set(id,fn());return graph.get(id)}
  function box(g,col,x,y,z,w,h,d){
    const m=shape(g,geometry('box',()=>new T.BoxGeometry()),col,x,y,z);m.scale.set(w,h,d);return m;
  }
  function cyl(g,col,x,y,z,r,h,n=12){
    const m=shape(g,geometry('c'+n,()=>new T.CylinderGeometry(1,1,1,n)),col,x,y,z);m.scale.set(r,h,r);return m;
  }
  function ball(g,col,x,y,z,r){
    const m=shape(g,geometry('ball',()=>new T.SphereGeometry(1,10,7)),col,x,y,z);m.scale.setScalar(r);return m;
  }
  const dark='#13304b',white='#fffbe0';
  if(renderer){
    const map=new T.CanvasTexture(sand);map.colorSpace=T.SRGBColorSpace;
    const floor=new T.Mesh(new T.PlaneGeometry(28,16),new T.MeshBasicMaterial({map}));
    floor.rotation.x=-Math.PI/2;scene.add(floor);
    box(scene,'#ffe9a7',0,-.36,0,28.22,.69,16.22);
    box(scene,'#73f2e3',0,-.73,0,28.6,.12,16.6);
    for(const x of [-14.45,14.45])for(const z of [-7,-2.8,4,8]){
      const trunk=cyl(scene,'#a04d23',x,.48,z,.12,1.6,7);trunk.rotation.z=.15;
      for(let j=0;j<7;j++){
        const a=j*TAU/7;
        const leaf=ball(scene,j%2?'#18a567':'#83c944',x+.47*Math.cos(a),1.26,z+.47*Math.sin(a),1);
        leaf.scale.set(.73,.15,.25);leaf.rotation.order='YXZ';leaf.rotation.y=-a;leaf.rotation.z=-.22;
      }
      ball(scene,'#ffb625',x,1.44,z,.19);
    }
    for(let i=0;i<22;i++){
      const x=(i%2?-1:1)*(2+i*.55);
      const stone=cyl(scene,i%3?'#8f8577':'#4fa56a',x,.1,i%4<2?-8.1:8.1,.22+.18*Math.random(),.3,6);
      stone.rotation.y=i;
    }
  }
  function tank(p){
    const base=new T.Group(),body=new T.Group(),head=new T.Group(),col=color(p);
    base.add(body,head);scene.add(base);
    const shadow=cyl(base,'#ce914f',.09,.014,.1,.76,.018,16);
    for(const z of [-.51,.51]){
      box(body,dark,0,.24,z,1.5,.43,.33);
      for(let j=-3;j<=3;j++)box(body,'#375069',j*.204,.46,z,.128,.05,.31);
    }
    box(body,col,0,.45,0,1.36,.41,.83);
    box(body,white,.43,.665,0,.14,.025,.78);
    for(const z of [-.28,.28])box(body,'#ffdc3f',.66,.47,z,.13,.18,.16);
    cyl(head,dark,0,.66,0,.49,.18,12);
    if(p.skin===1)box(head,col,0,.86,0,.89,.34,.83);
    else cyl(head,col,0,.86,0,.48,.38,p.skin===2?6:16);
    cyl(head,white,0,1.07,0,.27,.04,10);
    cyl(head,palette[p.color],0,1.1,0,.21,.045,10);
    for(const z of p.skin===2?[-.12,.12]:[0]){
      const barrel=cyl(head,dark,.78,.85,z,.105,.92);barrel.rotation.z=-Math.PI/2;
      const tip=cyl(head,col,1.14,.85,z,.15,.28);tip.rotation.z=-Math.PI/2;
      const stripe=cyl(head,white,.9,.85,z,.12,.08);stripe.rotation.z=-Math.PI/2;
    }
    return {base,body,head,shadow};
  }
  function build(s){
    fixed.clear();
    for(const b of s.blocks){
      box(fixed,'#cb8746',b.x+.11,.026,b.y+.11,b.w+.16,.04,b.h+.16);
      if(b.wood){
        box(fixed,'#a65221',b.x,.42,b.y,b.w,.8,b.h);
        box(fixed,'#db8733',b.x,.84,b.y,1.01,.05,1.01);
        for(const a of [-.78,.78])box(fixed,'#ffba58',b.x,.89,b.y,1.29,.06,.15).rotation.y=a;
      }else{
        box(fixed,'#36526b',b.x,.4,b.y,b.w,.78,b.h);
        box(fixed,'#7696a3',b.x,.81,b.y,b.w-.05,.14,b.h-.05);
        for(const i of [-1,1])for(const j of [-1,1])cyl(fixed,'#435f75',b.x+i*(b.w/2-.2),.9,b.y+j*(b.h/2-.2),.075,.05,6);
        box(fixed,'#ffc237',b.x,.91,b.y,b.w>b.h?.48:b.w,.05,b.h>b.w?.48:b.h);
      }
    }
  }
  const px=x=>750+50*x,py=(y,h=0)=>425+(y*35-h*14)*50/Math.hypot(35,14);
  function fallback(s){
    c.drawImage(sand,50,py(-8),1400,py(8)-py(-8));
    for(const b of s.blocks){
      c.fillStyle=b.wood?'#87421a':'#27435b';path(c,px(b.x-b.w/2),py(b.y-b.h/2),50*b.w,46*b.h,6);
      c.fillStyle=b.wood?'#d9893c':'#7199ab';path(c,px(b.x-b.w/2),py(b.y-b.h/2)-9,50*b.w,46*b.h,6);
      label(b.wood?'×':'▰',px(b.x),py(b.y)-7,'#ffe48a',27);
    }
  }
  function sprite(p,x,y){
    c.save();c.translate(x,y);c.rotate(p.face);
    c.fillStyle=dark;path(c,-35,-32,70,64,10);
    for(let i=-26;i<=26;i+=10){c.fillStyle='#416081';c.fillRect(i,-30,6,60)}
    c.fillStyle=color(p);path(c,-33,-20,66,40,5);
    c.rotate(p.aim-p.face);
    c.fillStyle=dark;path(c,0,-7,57,14,4);c.fillStyle=color(p);path(c,46,-8,14,16,2);
    disk(c,0,0,23,dark);disk(c,0,-2,20,color(p));label(['●','■','◆'][p.skin],0,-3,white,17);
    c.restore();
  }
  function label(t,x,y,col=white,sz=20){
    c.fillStyle=col;c.font='900 '+sz+'px Tank,Tahoma';c.textAlign='center';c.textBaseline='middle';c.fillText(t,x,y);
  }
  function burst(e){
    const boom=e.type==='boom',big=boom||e.type==='crate',n=big?26:6;
    if(boom)shake=7;
    if(['go','win'].includes(e.type))return;
    const shooter=e.type==='pop'&&state.players.find(p=>Math.hypot(p.x-e.x,p.y-e.y)<.7);
    if(shooter){
      e={x:e.x+1.24*Math.cos(shooter.aim),y:e.y+1.24*Math.sin(shooter.aim)};
      const m=models.get(shooter.id);if(m)m.recoil=.2;
    }
    for(let i=0;i<n;i++){
      const a=i*TAU/n,v=(big?150:60)*Math.random();
      particles.push({x:px(e.x),y:py(e.y,.6),dx:v*Math.cos(a),dy:v*Math.sin(a),age:0,life:big?.72:.23,
        fill:e.type==='gift'?'#14efc6':i%3===0?'#ff6436':i%3===1?'#ffed7e':'#fffcdd',r:big?6+Math.random()*14:6});
    }
  }
  function draw(now){
    const s=state;if(!s)return;
    const dt=Math.min(.06,(now-old)/1000);old=now;
    c.clearRect(0,0,1500,850);c.save();
    c.lineCap='round';c.lineWidth=3;
    for(let i=0;i<64;i++){
      const x=12+(i*137)%1478,y=(i%2?822:21)+11*Math.sin(i+now*.0011);
      c.strokeStyle='rgba(185,255,255,'+(.34+.22*Math.sin(i+now*.002))+')';
      c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+10,y-6,x+22,y);c.stroke();
    }
    if(shake>0){canvas.parentElement.style.transform='translateY('+Math.sin(now)*shake+'px)';shake=Math.max(0,shake-60*dt)}
    else canvas.parentElement.style.transform='';
    if(!renderer)fallback(s);
    else if(layout!==s.round+':'+s.blocks.length){layout=s.round+':'+s.blocks.length;build(s)}
    while(tracks.length&&tracks[0].end<now)tracks.shift();
    for(const t of tracks){
      c.save();c.translate(t.x,t.y);c.rotate(t.a);c.fillStyle='rgba(156,94,28,'+(.19*(t.end-now)/2400)+')';
      for(const y of [-23,23])c.fillRect(-3,y-6,6,12);
      c.restore();
    }
    for(const f of s.flags){
      const x=px(f.side?12:-12);
      disk(c,x,425,57,team[f.side]+'66');c.strokeStyle=team[f.side];c.lineWidth=5;c.stroke();
    }
    if(s.size<1){
      const w=700*s.size,h=(py(8)-425)*s.size;
      c.beginPath();c.rect(50,py(-8),1400,py(8)-py(-8));c.rect(750-w,425-h,2*w,2*h);
      c.fillStyle='#ed342b62';c.fill('evenodd');c.strokeStyle='#ff423d';c.lineWidth=4;c.stroke();
    }
    for(const item of s.items){
      const x=px(item.x),y=py(item.y)-5+Math.sin(now*.004+item.y)*4,[fill,text]=gifts[item.kind];
      disk(c,x,y+4,22,'#74492077');disk(c,x,y,22,white);disk(c,x,y,18,fill);label(text,x,y-1,white,25);
    }
    for(const p of s.players){
      let m=models.get(p.id);
      if(!m){m=renderer?tank(p):{};models.set(p.id,m)}
      if(renderer)m.base.visible=!!p.hp;
      if(!p.hp){m.x=undefined;continue}
      const k=1-Math.exp(-dt*35);
      m.x=m.x===undefined?p.x:m.x+(p.x-m.x)*k;m.y=m.y===undefined?p.y:m.y+(p.y-m.y)*k;
      const x=px(m.x),y=py(m.y);
      if(!m.mark||Math.hypot(x-m.mark.x,y-m.mark.y)>10){
        if(m.mark)tracks.push({...m.mark,a:p.face,end:now+2400});
        m.mark={x,y};
      }
      if(renderer){
        m.base.position.set(m.x,0,m.y);m.body.rotation.y=-p.face;m.head.rotation.y=-p.aim;
        m.recoil=Math.max(0,(m.recoil||0)-dt*1.6);
        m.head.position.set(-Math.cos(p.aim)*m.recoil,p.hurt?.12:0,-Math.sin(p.aim)*m.recoil);
      }else sprite(p,x,y);
      if(p.guard||p.hurt||p.power){
        disk(c,x,y-10,46,p.hurt?'#ffffff99':'#55ddff1f');
        c.strokeStyle=p.hurt?'#ff4834':p.guard?'#00ceff':'#fff034';c.lineWidth=4;c.stroke();
      }
      const ny=y<115?y+55:y-67;
      c.font='900 20px Tank,Tahoma';const w=Math.min(195,Math.max(82,c.measureText(p.name).width+22));
      const nx=Math.max(w/2,Math.min(1500-w/2,x));
      c.fillStyle=dark;path(c,nx-w/2,ny-16,w,34,12);c.save();c.beginPath();c.rect(nx-w/2,ny-16,w,34);c.clip();label(p.name,nx,ny-2);c.restore();
      for(let j=0;j<3;j++){c.fillStyle=j<p.hp?color(p):'#4c5665';path(c,nx-30+j*21,ny+10,18,5,2)}
    }
    if(renderer)renderer.render(scene,camera);
    for(const f of s.flags){
      const x=px(f.x)+(f.holder===null?0:36),y=py(f.y)-9;
      c.fillStyle=dark;c.fillRect(x-5,y-50,5,54);c.fillStyle=team[f.side];path(c,x-1,y-50,37,25,3);c.lineWidth=3;c.strokeStyle=white;c.stroke();
    }
    for(const s1 of s.shots){
      const x=px(s1.x),y=py(s1.y,.72);
      disk(c,x-s1.dx*9,y-s1.dy*9,9,'#ff793266');disk(c,x,y,10,'#9b410d');disk(c,x,y,8,'#ffac1d');disk(c,x,y,5,white);
    }
    particles=particles.filter(t=>{
      if(!s.paused){t.age+=dt;t.x+=t.dx*dt;t.y+=t.dy*dt}
      const f=t.age/t.life;if(f>=1)return false;
      c.globalAlpha=1-f;disk(c,t.x,t.y-t.age*35,t.r*(1+f*.4),f>.42?'#685863':t.fill);return true;
    });
    c.restore();frame=requestAnimationFrame(draw);
  }
  return {update(s){
    state=s;
    for(const e of s.events)if(e.n>seen){seen=e.n;burst(e)}
    if(!frame)draw(performance.now());
  },dispose(){
    cancelAnimationFrame(frame);
    for(const g of graph.values())g.dispose();
    for(const p of paints.values())p.dispose();
    scene.traverse(m=>{if(m.material?.map){m.material.map.dispose();m.material.dispose();m.geometry.dispose()}});
    if(renderer){renderer.dispose();renderer.forceContextLoss()}
  }};
}
