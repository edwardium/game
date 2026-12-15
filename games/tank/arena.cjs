'use strict';
const { randomUUID } = require('node:crypto');
const modes = ['solo','teams','flag','survival','cup'];
const clamp = (x,a,b)=>Math.max(a,Math.min(x,b));
const distance = (a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const base = t=>({x:t?12:-12,y:0});
const spots = [[-12,-5.7],[12,5.7],[-12,5.7],[12,-5.7],[-8,0],[8,0],[-3,-6.5],[3,6.5]];
const empty = ()=>({x:0,y:0,fire:false});
function room(code) {
  return {code,host:randomUUID(),players:[],mode:'solo',phase:'lobby',round:0,events:[],serial:0};
}
function check(ok,msg='این کار الان ممکن نیست'){if(!ok)throw Error(msg)}
function join(r,d,bot=false){
  check(r.phase==='lobby','مسابقه شروع شده');
  check(r.players.length<8,'ظرفیت تکمیل است');
  const name=String(d.name||'').trim().replace(/[\x00-\x1f\u202a-\u202e<>]/g,'').slice(0,14);
  check(name&&!r.players.some(p=>p.name===name),'یک نام تازه انتخاب کن');
  const available=Array.from({length:8},(_,i)=>i).filter(i=>!r.players.some(p=>p.color===i));
  const color=d.color??available[0];
  check(available.includes(color),'این رنگ قبلاً انتخاب شده');
  const p={name,color,id:color,skin:[0,1,2].includes(d.skin)?d.skin:0,bot,token:randomUUID(),points:0};
  r.players.push(p);
  return p;
}
function event(r,type,a){r.events.push({n:++r.serial,type,x:a.x,y:a.y});if(r.events.length>14)r.events.shift()}
function walls(round){
  const blocks=[];
  for(const [x,y,w,h,wood] of [[9,3,3,1],[9,-3,3,1],[5,1.8,1,3],[5,-4.8,1,2.1],
    [1.8,4.2,2.4,1],[7,4.9,1.2,1.2,1],[2,1.6,1.2,1.2,1],[10,0,1.2,1.2,1],[1,-5.7,1.2,1.2,1]]){
    for(const s of [-1,1]) blocks.push({x:s*x,y:s*y*(round===2?-1:1),w,h,wood:!!wood});
  }
  if(round===3)blocks.push({x:0,y:0,w:1.2,h:1.2,wood:true});
  return blocks;
}
function collides(a,b,radius){
  const dx=Math.max(0,Math.abs(a.x-b.x)-b.w/2),dy=Math.max(0,Math.abs(a.y-b.y)-b.h/2);
  return dx*dx+dy*dy<radius*radius;
}
function spawn(p,r){
  const [x,y]=p.home;
  const at=[{x,y},{x,y:y*.68},{x:x*.88,y}].find(point=>r.players.every(o=>o===p||!o.hp||distance(o,point)>1.2))||{x,y};
  Object.assign(p,at,{hp:3,face:Math.atan2(-y,-x),aim:Math.atan2(-y,-x),guard:1.8,wait:0,
    power:'',boost:0,cool:0,input:empty(),timeout:0,hurt:0,outside:0,brain:0,trigger:false});
}
function begin(r,next=false){
  check(r.players.length>=2,'حداقل دو بازیکن لازم است');
  const team=r.mode==='teams'||r.mode==='flag';
  Object.assign(r,{team,round:next?r.round+1:1,phase:'ready',count:3,time:0,remain:90,scores:[0,0],
    shots:[],items:[],events:[],flags:[],winner:'',size:1,drop:7,paused:false});
  r.blocks=walls(r.round);
  r.players.forEach(p=>p.hp=0);
  r.players.forEach((p,i)=>{
    const slot=team?i:(i+(r.round-1)*2)%8;
    Object.assign(p,{side:team?i%2:-1,home:spots[slot],kills:0,points:next?p.points:0});
    spawn(p,r);
  });
  if(r.mode==='flag')r.flags=[0,1].map(side=>({...base(side),side,holder:null}));
  for(const [i,y] of [-3,0,3].entries())r.items.push({x:0,y,kind:['speed','shield','rapid'][i]});
}
function command(r,d,host){
  check(host,'فقط میزبان');
  switch(d.action){
    case 'lobby': r.phase='lobby'; r.paused=false;r.round=0;r.events=[];return;
    case 'start': check(['lobby','result'].includes(r.phase));begin(r);return;
    case 'next':check(r.phase==='break');begin(r,true);return;
    case 'pause':check(['ready','play'].includes(r.phase));r.paused=!r.paused;
      for(const p of r.players){p.input=empty();p.trigger=false} return;
  }
  check(r.phase==='lobby');
  if(d.action==='mode'){check(modes.includes(d.value));r.mode=d.value}
  else if(d.action==='local'){
    check(!r.players.some(p=>p.local),'کیبورد از قبل اضافه شده');
    const p=join(r,{name:'کیبورد '+(r.players.length+1),skin:1});
    p.local=true;
  } else if(d.action==='bot'){
    const name=['فندق','نخود','گردو','پسته','توت','بادام','انبه','هلو'].map(x=>'ربات '+x).find(n=>!r.players.some(p=>p.name===n));
    join(r,{name,skin:r.players.length%3},true);
  } else if(d.action==='remove')r.players=r.players.filter(p=>p.id!==d.id);
  else throw Error('فرمان نامعتبر');
}
function control(r,p,d){
  if(r.phase!=='play'||r.paused||!p.hp)return;
  if(![d.x,d.y,d.a].every(Number.isFinite))return;
  const scale=Math.max(1,Math.hypot(d.x,d.y));
  p.input={x:d.x/scale,y:d.y/scale,fire:!!d.fire};
  p.aim=d.a%(2*Math.PI);p.timeout=.36;
  if(d.fire&&!p.cool)p.trigger=true;
}
function damage(r,p,owner){
  if(!p.hp)return;
  p.hp--;p.hurt=.15;
  if(p.hp){event(r,'hit',p);return}
  event(r,'boom',p);
  if(owner){owner.kills++;if(r.mode==='teams')r.scores[owner.side]++}
  for(const f of r.flags)if(f.holder===p.id)Object.assign(f,base(f.side),{holder:null});
  if(r.mode==='flag')p.wait=3;
}
function botInput(r,p){
  const enemies=r.players.filter(o=>o.hp&&o!==p&&(!r.team||o.side!==p.side)).sort((a,b)=>distance(a,p)-distance(b,p));
  const target=enemies[0]||base(1-p.side);
  let goal=target;
  if(r.mode==='flag'){
    const f=r.flags[1-p.side];
    goal=f.holder===p.id?base(p.side):f.holder===null?f:target;
  }
  if(Math.abs(p.x)>12*r.size||Math.abs(p.y)>7*r.size)goal={x:0,y:0};
  let a=Math.atan2(goal.y-p.y,goal.x-p.x);
  if(goal===target&&distance(target,p)<4)a+=1.3;
  const dir=Math.sin(r.time*1.6+p.id)>0?1:-1;
  for(let i=0;i<5;i++){
    const q={x:p.x+Math.cos(a)*.95,y:p.y+Math.sin(a)*.95};
    if(!r.blocks.some(b=>collides(q,b,.55)))break;
    a+=dir*.59;
  }
  control(r,p,{x:.76*Math.cos(a),y:.76*Math.sin(a),a:Math.atan2(target.y-p.y,target.x-p.x)+Math.random()*.17-.085,fire:!!target.hp});
}
function finish(r,alive){
  const flag=r.mode==='flag';
  if(r.team){
    const left=alive.filter(p=>!p.side),right=alive.filter(p=>p.side);
    const diff=flag?r.scores[0]-r.scores[1]:left.length-right.length||left.reduce((s,p)=>s+p.hp,0)-right.reduce((s,p)=>s+p.hp,0);
    r.winner=diff>0?'تیم آبی':diff<0?'تیم قرمز':'مساوی';
  } else {
    const best=Math.max(...r.players.map(p=>p.hp*100+p.kills));
    const top=r.players.filter(p=>p.hp*100+p.kills===best);
    r.winner=top.length===1?top[0].name:'مساوی';
    if(r.mode==='cup'){
      for(const p of r.players)p.points+=p.kills+(top.includes(p)&&top.length===1?3:0);
      if(r.round===3){
        const high=Math.max(...r.players.map(p=>p.points));
        r.winner=r.players.filter(p=>p.points===high).map(p=>p.name).join(' و ');
      }
    }
  }
  r.phase=r.mode==='cup'&&r.round<3?'break':'result';event(r,'win',{x:0,y:0});
}
function tick(r,dt){
  if(r.paused)return;
  if(r.phase==='ready'){
    r.count=Math.max(0,r.count-dt);
    if(!r.count){r.phase='play';event(r,'go',{x:0,y:0})}
    return;
  }
  if(r.phase!=='play')return;
  r.time+=dt;r.remain=Math.max(0,90-r.time);
  if(r.mode==='survival')r.size=clamp(1-(r.time-6)/71,.105,1);
  if(r.time>r.drop){
    const k=1+Math.floor(Math.random()*3);
    const pos=[{x:0,y:0},{x:0,y:-3},{x:0,y:3},{x:-6.8,y:0},{x:6.8,y:0}].filter(a=>!r.items.some(b=>distance(a,b)<1)&&!r.blocks.some(b=>collides(a,b,.55)));
    if(pos.length)r.items.push({...pos[Math.floor(Math.random()*pos.length)],kind:['','rapid','shield','speed'][k]});
    r.drop+=7;
  }
  for(const p of r.players){
    if(!p.hp){if(p.wait>0&&(p.wait-=dt)<=0)spawn(p,r);continue}
    for(const key of ['timeout','boost','guard','cool','hurt','brain'])p[key]=Math.max(0,p[key]-dt);
    if(!p.boost)p.power='';
    if(p.bot&&!p.brain){botInput(r,p);p.brain=.14}
    if(!p.timeout)p.input=empty();
    const u=p.input;
    if(Math.hypot(u.x,u.y)>.05)p.face=Math.atan2(u.y,u.x);
    for(const k of ['x','y']){
      const old=p[k],lim=k==='x'?13.4:7.4;
      p[k]=clamp(old+u[k]*(p.power==='speed'?7:4.7)*dt,-lim,lim);
      if(r.blocks.some(b=>collides(p,b,.54))||r.players.some(o=>o!==p&&o.hp&&distance(p,o)<1.1))p[k]=old;
    }
    const idx=r.items.findIndex(t=>distance(p,t)<.91);
    if(idx>=0){
      const {kind}=r.items.splice(idx,1)[0];
      if(kind==='shield')p.guard=5;else {p.power=kind;p.boost=7}
      event(r,'gift',p);
    }
    if(!p.cool&&(u.fire||p.trigger)){
      p.trigger=false;p.cool=p.power==='rapid'?.21:.51;
      const dx=Math.cos(p.aim),dy=Math.sin(p.aim);
      r.shots.push({x:p.x+dx*.5,y:p.y+dy*.5,dx,dy,owner:p.id,id:++r.serial});event(r,'pop',p);
    }
    if(r.size<1&&(Math.abs(p.x)>14*r.size||Math.abs(p.y)>8*r.size)){
      p.outside+=dt;if(p.outside>=1){p.outside=0;damage(r,p)}
    }else p.outside=0;
  }
  r.shots=r.shots.filter(s=>{
    const owner=r.players.find(p=>p.id===s.owner);
    for(let i=0;i<2;i++){
      s.x+=s.dx*8.6*dt;s.y+=s.dy*8.6*dt;
      if(Math.abs(s.x)>14||Math.abs(s.y)>8)return false;
      const n=r.blocks.findIndex(b=>collides(s,b,.12));
      if(n>=0){if(r.blocks[n].wood){event(r,'crate',r.blocks[n]);r.blocks.splice(n,1)}else event(r,'spark',s);return false}
      const hit=r.players.find(p=>p.hp&&p!==owner&&(!r.team||p.side!==owner.side)&&distance(p,s)<.67);
      if(hit){if(!hit.guard)damage(r,hit,owner);else event(r,'spark',hit);return false}
    }
    return true;
  });
  for(const f of r.flags){
    const carrier=r.players.find(p=>p.hp&&p.id===f.holder);
    if(carrier){
      f.x=carrier.x;f.y=carrier.y;
      if(distance(carrier,base(carrier.side))<1.12){
        r.scores[carrier.side]++;Object.assign(f,base(f.side),{holder:null});event(r,'gift',carrier);
      }
    }else{
      const thief=r.players.find(p=>p.hp&&p.side!==f.side&&distance(p,f)<1.12);
      if(thief){f.holder=thief.id;event(r,'gift',f)}
    }
  }
  const alive=r.players.filter(p=>p.hp);
  const won=r.mode==='flag'?Math.max(...r.scores)>=3:r.team?new Set(alive.map(p=>p.side)).size<2:alive.length<=1;
  if(won||!r.remain)finish(r,alive);
}
function view(r){
  const {host,players,serial,drop,...rest}=r;
  return {...rest,players:players.map(({token,input,brain,home,timeout,trigger,...p})=>p)};
}
module.exports={room,join,command,control,tick,view};
