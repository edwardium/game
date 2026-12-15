const colors=['#ffbb15','#ff4957','#0cd7bd','#b285fc','#5ea5ff','#ff862e'];
const flags=['#54baff','#ff586a','#45e6a2'];
export const tint=p=>p.team==null?colors[p.id]:flags[p.team];
const terrain=[
  ['#ffb658','#ce6641','#703552','#285633','#74b834','#b4e540','#ebff88'],
  ['#97cced','#426ead','#232953','#204677','#64c7f7','#b8efff','#fff'],
  ['#fb9872','#c8435b','#542653','#652452','#ff7762','#ffb76b','#ffecc4']
];
const ink='#142b4c',paper='#fffbe7';
const fa=n=>String(n).replace(/\d/g,d=>'۰۱۲۳۴۵۶۷۸۹'[d]);
const pi=Math.PI;
export function stage(el){
  const c=el.getContext('2d');
  // Extend the hills into the margins of wide screens without stretching the tanks.
  const resize=new ResizeObserver(([{contentRect:{width,height}}])=>{
    if(height)el.width=Math.max(1440,Math.ceil(720*width/height));
  });
  resize.observe(el);
  let s,ground,frame,stamp='',clouds=[],tails={},kick=0,clock=0,phase='',impacts=0,turn=-1;
  function paint(fill,line,width=3){
    c.fillStyle=fill;c.fill();
    if(line){c.lineWidth=width;c.strokeStyle=line;c.stroke()}
  }
  function block(x,y,w,h,r,fill,line,width){
    c.beginPath();c.roundRect(x,y,w,h,r);paint(fill,line,width)
  }
  function ellipse(x,y,rx,ry,fill,line,width){
    c.beginPath();c.ellipse(x,y,rx,ry,0,0,2*pi);paint(fill,line,width)
  }
  function poly(points,fill,line,width){
    c.beginPath();points.forEach(([x,y])=>c.lineTo(x,y));c.closePath();paint(fill,line,width)
  }
  function grad(y,h,...colors){
    const g=c.createLinearGradient(0,y,0,y+h);
    colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g;
  }
  function label(msg,x,y,size,fill,max=300){
    c.fillStyle=fill;c.font='900 '+size+'px Wind,Tahoma';c.textAlign='center';c.textBaseline='middle';c.fillText(msg,x,y,max)
  }
  function star(x,y,r,fill){
    poly(Array.from({length:10},(_,i)=>[x+r*(i%2?.52:1)*Math.sin(i*pi/5),y-r*(i%2?.52:1)*Math.cos(i*pi/5)]),fill,'#fffada',2)
  }
  function landscape(margin){
    const path=new Path2D();
    const [top,mid,base,edge,shadow,grass,shine]=terrain[s.map];
    c.save();
    path.moveTo(-margin-32,ground[0][1]);path.lineTo(...ground[0]);
    for(let i=1;i<ground.length;i++){
      const [x,y]=ground[i-1],[u,v]=ground[i],d=(u-x)/3;
      path.bezierCurveTo(x+d,y,u-d,v,u,v);
    }
    path.lineTo(1472+margin,ground.at(-1)[1]);
    path.lineTo(1472+margin,752);path.lineTo(-margin-32,752);path.closePath();
    c.fillStyle=grad(320,400,top,mid,base);c.fill(path);
    c.lineWidth=5;c.strokeStyle=edge;c.stroke(path);
    c.clip(path);
    for(let j=0;j<3;j++){
      c.beginPath();c.moveTo(-margin,730);
      for(let x=-margin;x<=el.width-margin+20;x+=20){
        c.lineTo(x,470+95*j+33*Math.sin(x*.012+j)+11*Math.cos(x*.033));
      }
      c.lineTo(el.width-margin+20,730);paint('#28133726');
    }
    for(let i=0;i<el.width/8;i++){
      const x=(i*179.53)%el.width-margin,y=350+(i*83.7)%370,r=3+i%9;
      ellipse(x,y,r,r*.52,i%3?'#71303a40':'#ffe09569');
    }
    for(const [width,color] of [[56,'#34173844'],[44,edge],[36,shadow],[18,grass],[7,shine]]){
      c.lineWidth=width;c.strokeStyle=color;c.stroke(path);
    }
    c.restore();
  }
  function flowers(p){
    c.save();c.translate(p.x,p.y);
    for(const sign of [-1,1]){
      const x=sign*62;
      if(s.map){
        for(const i of [-1,0,1]){
          const u=x+i*7,h=i?13:24;
          poly([[u-5,3],[u+i*4,-h],[u+5,3]],terrain[s.map][i===0?6:5],terrain[s.map][4],2);
        }
        continue;
      }
      poly([[x-12,2],[x-19,-12],[x-5,-4],[x,-19],[x+3,-6],[x+12,-11],[x+6,3]],'#539f3e');
      for(const i of [-7,6]){ellipse(x+i,i-9,5,5,i<0?'#fff4dd':'#ffb433');ellipse(x+i,i-9,2,2,'#ff912a')}
    }
    ellipse(0,2,58,8,'#19335255');c.restore()
  }
  function tank(p,active,now){
    c.save();c.translate(p.x,p.y);
    const color=tint(p),dir=active?s.aim.dir:(p.x<720?1:-1);
    const a=active?s.aim.angle:30;
    c.scale(dir,1);
    if(!p.hp)c.globalAlpha=.48;
    block(-52,-28,104,28,14,grad(-28,28,'#7393a6',ink),ink,4);
    for(let i=-2;i<=2;i++){ellipse(i*18,-13,8,8,'#69839c',ink,2);ellipse(i*18,-13,3,3,color)}
    if(p.hp){
      const recoil=active?kick:0;
      c.translate(-recoil,recoil*.3);
      c.save();c.translate(0,-42);c.rotate(-a*pi/180);
      block(10,-10,52,20,6,grad(-10,20,'#fffac4',color,color,'#b65138'),ink,3);
      block(48,-14,20,28,5,grad(-14,28,'#fcfff2','#53d4dc','#0e8f9b'),ink,3);
      ellipse(66,0,5,12,ink);c.restore();
      block(-53,-39,106,21,10,grad(-39,21,paper,color,color),ink,4);
      block(-37,-67,70,37,16,grad(-67,37,paper,color,color),ink,4);
      block(-29,-60,54,24,10,'#fff8df',ink,2);
      const blink=(now+p.id*700)%3400<105;
      for(let x of [-14,9]){
        ellipse(x+4,-48,5,blink?1:8,ink);if(!blink)ellipse(x+6,-51,2,2,'white')
      }
      block(-23,-73,34,8,5,color,ink,3);
      for(const x of [-40,40])ellipse(x,-28,6,6,'#ffe871',ink,2);
      block(-14,-35,28,12,5,ink);
      block(-9,-32,18,4,2,'#87a7be');
    }else{
      block(-32,-32,64,14,8,'#525e78',ink);
      for(let i=0;i<3;i++)ellipse(Math.sin(i+now*.003)*7,-38-12*i,7+i*2,8+i*2,'#4e5576');
    }
    c.restore();
    const y=p.y+48;
    block(p.x-81,y-19,162,56,17,active?'#fff6d8':ink,s.teamCount?color:active?'#ffbf2c':'#ffffff88',s.teamCount||active?5:2);
    if(s.teamCount){
      block(p.x-34,y+33,68,24,10,color,ink,2);
      label(s.teams[p.team],p.x,y+46,17,ink);
    }
    label(p.name,p.x,y+1,22,active?ink:paper,144);
    block(p.x-66,y+18,94,10,5,'#527087');
    if(p.hp)block(p.x-66,y+18,94*p.hp/100,10,5,p.hp<35?'#ff5266':'#0ad399');
    label(fa(p.hp),p.x+50,y+25,17,active?ink:paper);
    if(active&&s.phase==='aim'){
      const h=p.y-100+Math.cos(now*.006)*5;
      poly([[p.x-15,h-12],[p.x+15,h-12],[p.x,h+3]],'#ffca24',ink,3)
    }
  }
  function breeze(now){
    const sign=Math.sign(s.wind),v=Math.abs(s.wind);
    if(!v)return;
    for(let i=0;i<20;i++){
      const x=((i*173+now*(.065+.055*v))%1580-70)*sign+(sign<0?1440:0);
      const y=85+(i*243)%335+Math.sin(now*.0018+i)*13;
      c.save();c.translate(x,y);c.scale(sign,1);
      c.beginPath();c.moveTo(-20-v*10,3);c.quadraticCurveTo(-20,-6,0,0);c.lineWidth=2;c.strokeStyle='#ffffff88';c.stroke();
      c.rotate(Math.sin(now*.006+i)*.7);
      ellipse(0,0,7,3,i%2?'#ffdc62':'#8cd85b');
      c.restore()
    }
  }
  function particles(b){
    for(let i=0;i<34;i++){
      const a=i/34*2*pi,v=60+Math.random()*200;
      clouds.push({x:b.x,y:b.y,dx:Math.sin(a)*v,dy:Math.cos(a)*v-70,age:0,hue:['#ff6151','#ffbc24','#fff9cd','#fb80cf'][i%4]});
    }
  }
  function draw(now){
    const dt=s.paused?0:Math.min(.06,(now-clock)/1000);clock=now;
    const margin=(el.width-1440)/2;
    c.setTransform(1,0,0,1,margin,0);
    c.clearRect(-margin,0,el.width,720);c.lineJoin='round';
    const time=s.paused?0:now;
    breeze(time);
    landscape(margin);
    for(const p of s.players)flowers(p);
    for(const p of s.players)tank(p,p===s.players[s.active],time);
    kick=Math.max(0,kick-dt*47);
    for(const b of s.balls){
      const tail=tails[b.branch]||[];
      for(let i=0;i<tail.length;i++){
        c.globalAlpha=(i+1)/tail.length*.75;ellipse(tail[i].x,tail[i].y,2+i*.68,2+i*.68,'#fffcd0')
      }
      c.globalAlpha=1;
      if(s.aim.kind==='bubble'){
        ellipse(b.x,b.y,23,23,'#77f9ffb0','white',3);ellipse(b.x-6,b.y-8,6,4,'white')
      }else{
        c.save();c.translate(b.x,b.y);c.rotate(now*.005);
        const comet=s.aim.kind==='comet';
        c.shadowBlur=15;c.shadowColor='#ffe773';star(0,0,comet?22:14,comet?'#ff583e':s.aim.kind==='bloom'?'#ff67ad':'#ffcd21');c.restore();
      }
    }
    clouds=clouds.filter(o=>{
      o.age+=dt;if(o.age>1)return false;
      o.x+=dt*o.dx;o.y+=dt*o.dy;o.dy+=dt*340;c.globalAlpha=1-o.age;
      star(o.x,o.y,11*(1-o.age),o.hue);return true;
    });c.globalAlpha=1;
    if(s.phase==='impact'||s.hits.length){
      for(const p of s.players){
        const n=s.hits.filter(h=>h.id===p.id).reduce((a,b)=>a+b.amount,0);
        if(n){block(p.x-39,p.y-140,78,40,15,'#b8284b','white',2);label('−'+fa(n),p.x,p.y-118,26,'white')}
      }
    }
    frame=requestAnimationFrame(draw)
  }
  return {update(data){
    s=data;
    ground=s.ground;
    if(turn!==s.turn){turn=s.turn;tails={};clouds=[];impacts=0;stamp=''}
    if(s.phase==='flight'&&phase!=='flight')kick=11;
    phase=s.phase;
    if(stamp!==s.elapsed){
      for(const b of s.balls){
        const t=tails[b.branch]||=[];t.push({...b});if(t.length>11)t.shift()
      }
      stamp=s.elapsed;
    }
    while(impacts<s.bursts.length)particles(s.bursts[impacts++]);
    if(!frame)draw(performance.now());
  },destroy(){resize.disconnect();cancelAnimationFrame(frame)}};
}
