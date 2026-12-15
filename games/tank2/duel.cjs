'use strict';
const {randomUUID}=require('node:crypto');
const shots={
  star:{cost:0,power:40,radius:86},
  bubble:{cost:20,power:28,radius:155},
  bloom:{cost:35,power:22,radius:85},
  comet:{cost:50,power:62,radius:94}
};
const teams=['آبی','سرخ','سبز'];
const maps=[
  {name:'تنگهٔ آفتاب',heights:[552,399,570,370,558,421],valley:647},
  {name:'قله‌های برفی',heights:[362,558,332,515,354,575],valley:608},
  {name:'درهٔ مرجانی',heights:[488,310,527,384,600,392],valley:675}
];
const prices=Object.fromEntries(Object.entries(shots).map(([k,v])=>[k,v.cost]));
const rewards={round:15,hit:10,win:50,team:30};
const clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
function check(ok,message='الان امکان این کار نیست'){if(!ok)throw Error(message)}
function configure(r,{teamCount=0,budget=50,map=0}){
  check([0,2,3].includes(teamCount)&&Number.isInteger(budget)&&budget>=0&&budget<=9999&&
    Number.isInteger(map)&&maps[map],'تنظیمات میز معتبر نیست');
  if(teamCount!==r.teamCount)r.players.forEach((p,i)=>p.team=teamCount?i%teamCount:null);
  Object.assign(r,{teamCount,budget,map});
}
function room(code,options){
  const r={host:randomUUID(),code,phase:'lobby',players:[],turn:0,round:0,wind:0,paused:false,
    teams,prices,rewards,shopId:0};
  configure(r,options||{});
  return r;
}
function side(p){return p.team??p.id}
function enemy(p,q){return side(p)!==side(q)}
function join(r,d,kind='phone'){
  check(r.phase==='lobby','بازی شروع شده');
  check(r.players.length<6,'میز پر شده');
  const name=String(d.name||'').replace(/[<>\x00-\x1f\u202a-\u202e]/g,'').trim().slice(0,14);
  check(name&&!r.players.some(p=>p.name===name),'یک نام تازه انتخاب کن');
  const id=[0,1,2,3,4,5].find(i=>!r.players.some(p=>p.id===i));
  const counts=Array.from({length:r.teamCount},(_,i)=>r.players.filter(p=>p.team===i).length);
  const team=r.teamCount?counts.indexOf(Math.min(...counts)):null;
  const p={id,name,kind,team,token:randomUUID()};
  r.players.push(p);return p;
}
// Coordinates and timing belong to the illustrated stage. Wind bends the magic trail.
function point(p,a,wind,t,branch=0){
  const radians=a.angle*Math.PI/180;
  const span=(.24+.92*Math.sin(2*radians))*(a.power*12.8);
  const height=Math.min(p.y-138,(45+4.4*a.power)*Math.sin(radians));
  const drift=wind*36*t*t;
  const spread=branch*90*Math.max(0,(t-.52)/.48);
  return {x:p.x+a.dir*(64*Math.cos(radians)+span*t)+drift+spread,
    y:p.y-42-64*Math.sin(radians)*(1-t)-4*height*t*(1-t)+42*t};
}
function hills(players,map){
  const sorted=[...players].sort((a,b)=>a.x-b.x);
  const ground=[[0,Math.min(655,sorted[0].y+108)]];
  for(const [i,p] of sorted.entries()){
    const prev=sorted[i-1];
    if(prev){
      const gap=p.x-prev.x,mid=prev.x+gap/2;
      if(gap>500){
        ground.push([prev.x+gap*.29,map.valley],[mid,Math.min(prev.y,p.y)+48],[p.x-gap*.29,map.valley-22]);
      }else if(gap>300){
        ground.push([mid,map.valley]);
      }else{
        ground.push([mid+(prev.y>p.y?-14:14),Math.max(prev.y,p.y)+38]);
      }
    }
    ground.push([p.x-62,p.y],[p.x+62,p.y]);
  }
  ground.push([1440,Math.min(655,sorted.at(-1).y+108)]);
  return ground;
}
function groundY(ground,x){
  if(x<0||x>1440)return Infinity;
  for(let i=1;i<ground.length;i++){
    const [right,y]=ground[i];
    if(x>right)continue;
    const [left,start]=ground[i-1],t=(x-left)/(right-left);
    // The canvas uses the same cubic curve with horizontal tangents.
    return start+(y-start)*t*t*(3-2*t);
  }
}
function begin(r){
  check(r.players.length>=2,'حداقل دو بازیکن لازم است');
  const n=r.players.length,map=maps[r.map],again=r.phase==='result';
  if(r.teamCount){
    const groups=Array.from({length:r.teamCount},(_,i)=>r.players.filter(p=>p.team===i));
    check(groups.every(g=>g.length),'هر تیم باید حداقل یک بازیکن داشته باشد');
    r.players=Array.from({length:n},(_,i)=>groups.map(g=>g[i]).filter(Boolean)).flat();
  }
  // Spread the sides over distinct ridges, keeping turn order separate from placement.
  const order=r.teamCount?[...r.players].sort((a,b)=>a.team-b.team):r.players;
  r.players.forEach((p,i)=>{
    const slot=r.teamCount?order.indexOf(p):i%2?n-1-Math.floor(i/2):i/2;
    const x=Math.round(105+slot*(1230/(n-1)));
    if(!again)Object.assign(p,{coins:r.budget,stock:{bubble:0,bloom:0,comet:0}});
    Object.assign(p,{x,y:map.heights[slot],hp:100,total:0,bonus:0,earned:0,roundGain:0,
      last:{dir:x<720?1:-1,angle:46,power:n===2?77:58,kind:'star'}});
  });
  r.ground=hills(r.players,map);
  r.round=1;r.paused=false;r.winner='';r.wind=0;openShop(r);
}
function award(p,amount){
  p.coins+=amount;p.earned+=amount;p.roundGain+=amount;
}
function buy(p,kind){
  check(Object.hasOwn(p.stock,kind)&&p.coins>=prices[kind],'سکه کافی نیست یا تیر معتبر نیست');
  p.coins-=prices[kind];p.stock[kind]++;
}
function openShop(r){
  r.phase='shop';r.active=null;r.shopId++;r.balls=[];r.hits=[];r.bursts=[];
  r.left=25+10*Math.max(0,r.players.filter(p=>p.hp&&p.kind==='local').length-1);
  for(const p of r.players){
    p.playing=!!p.hp;p.ready=!p.hp||p.kind==='bot';
    if(p.hp&&p.kind==='bot'){
      const kind=['comet','bloom','bubble'].find(k=>p.coins>=prices[k]);
      if(kind)buy(p,kind);
    }
  }
  if(r.players.every(p=>p.ready))startRound(r);
}
function startRound(r){
  for(const p of r.players)p.roundGain=0;
  r.active=r.players.findIndex(p=>p.hp);
  newTurn(r);
}
function newTurn(r){
  const p=r.players[r.active];
  const choices=[-5,-4,-3,-2,-1,0,1,2,3,4,5].filter(n=>n!==r.wind);
  r.wind=choices[Math.floor(Math.random()*choices.length)];
  r.aim={...p.last,kind:'star'};
  r.turn++;r.phase='aim';r.left=35;r.age=0;r.balls=[];r.bursts=[];r.report='';r.hits=[];r.elapsed=0;
}
function next(r){
  const alive=r.players.filter(p=>p.hp);
  const after=r.players.findIndex((p,i)=>p.hp&&i>r.active);
  const remaining=new Set(alive.map(side));
  if(remaining.size>1&&after>=0){r.active=after;newTurn(r);return}
  for(const p of r.players)if(p.playing)award(p,rewards.round);
  if(remaining.size>1&&r.round<10){
    r.round++;openShop(r);return;
  }
  const scores=[...remaining].map(id=>{
    const members=r.players.filter(p=>side(p)===id);
    const hp=members.reduce((n,p)=>n+p.hp,0),total=members.reduce((n,p)=>n+p.total,0);
    return {id,members,hp,total};
  }).sort((a,b)=>b.hp-a.hp||b.total-a.total);
  const winners=scores.filter(g=>g.hp===scores[0].hp&&g.total===scores[0].total);
  r.winner=winners.map(g=>r.teamCount?'تیم '+teams[g.id]:g.members[0].name).join(' و ');
  for(const g of winners){
    const best=Math.max(...g.members.map(p=>p.total));
    for(const p of g.members){
      p.bonus=(r.teamCount?rewards.team:0)+(p.total===best?rewards.win:0);
      award(p,p.bonus);
    }
  }
  r.phase='result';
}
function validate(p,d){
  check([1,-1].includes(d.dir)&&Number.isInteger(d.angle)&&d.angle>=12&&d.angle<=83&&
    Number.isInteger(d.power)&&d.power>=12&&d.power<=100&&Object.hasOwn(shots,d.kind),'تنظیمات نامعتبر');
  check(d.kind==='star'||p.stock[d.kind]>0,'این تیر را در فروشگاه بخر');
  return {dir:d.dir,angle:d.angle,power:d.power,kind:d.kind};
}
function launch(r){
  const p=r.players[r.active];
  p.last={...r.aim};
  if(r.aim.kind!=='star')p.stock[r.aim.kind]--;
  r.phase='flight';r.age=0;
  r.balls=[{...point(p,r.aim,r.wind,0),branch:0}];r.split=false;r.elapsed=0;
}
function command(r,d,host,player){
  const p=r.players[r.active];
  if(d.action==='buy'||d.action==='ready'){
    check(!r.paused&&r.phase==='shop'&&d.shopId===r.shopId,'زمان خرید تمام شده');
    const buyer=r.players.find(q=>q.id===d.id);
    check(buyer&&!buyer.ready&&(buyer===player||(host&&buyer.kind==='local')),'اجازهٔ خرید نداری');
    if(d.action==='buy')buy(buyer,d.kind);
    else buyer.ready=true;
    if(r.players.every(q=>q.ready))startRound(r);
    return;
  }
  if(d.action==='aim'||d.action==='fire'){
    check(!r.paused&&r.phase==='aim'&&d.turn===r.turn,'این نوبت تمام شد');
    check(p===player||(host&&p.kind==='local'),'نوبت تو نیست');
    r.aim=validate(p,d);
    if(d.action==='fire')launch(r);return;
  }
  check(host,'فقط میزبان');
  if(d.action==='pause'){
    check(['shop','aim','flight','impact'].includes(r.phase));r.paused=!r.paused;return;
  }
  if(d.action==='lobby'){
    r.phase='lobby';r.paused=false;r.round=0;r.active=null;return;
  }
  if(d.action==='start'){check(['lobby','result'].includes(r.phase));begin(r);return}
  check(r.phase==='lobby');
  if(d.action==='settings'){configure(r,d);return}
  if(d.action==='team'){
    const q=r.players.find(v=>v.id===d.id);
    check(q&&Number.isInteger(d.team)&&d.team>=0&&d.team<r.teamCount);
    q.team=d.team;return;
  }
  if(d.action==='local'||d.action==='bot'){
    const list=d.action==='local'?['بازیکن ۱','بازیکن ۲','بازیکن ۳','بازیکن ۴','بازیکن ۵','بازیکن ۶','بازیکن ۷']:
      ['ربات گیلاس','ربات لیمو','ربات کیوی','ربات تمشک','ربات انار','ربات آلو','ربات سیب'];
    join(r,{name:list.find(n=>!r.players.some(p=>p.name===n))},d.action);
  }else if(d.action==='remove')r.players=r.players.filter(p=>p.id!==d.id);
  else throw Error('فرمان نامعتبر');
}
function hit(r,b){
  const p=r.players[r.active],spec=shots[r.aim.kind];
  r.bursts.push({x:b.x,y:b.y,at:r.age});
  for(const q of r.players){
    if(!enemy(p,q)||!q.hp)continue;
    const dist=Math.hypot(q.x-b.x,q.y-32-b.y);
    if(dist>spec.radius)continue;
    const amount=Math.min(q.hp,Math.ceil(spec.power*clamp(1.47-dist/spec.radius,.32,1)));
    q.hp-=amount;p.total+=amount;
    r.hits.push({id:q.id,amount});
  }
}
function flight(r,dt){
  const p=r.players[r.active];
  r.elapsed+=dt;
  const t=r.elapsed/(1.28+r.aim.angle*.011);
  if(r.aim.kind==='bloom'&&!r.split&&t>=.52){
    r.balls=[{branch:-1},{branch:0},{branch:1}];r.split=true;
  }
  r.balls=r.balls.filter(b=>{
    Object.assign(b,point(p,r.aim,r.wind,t,b.branch));
    const surface=groundY(r.ground,b.x);
    const contact=r.players.some(q=>enemy(p,q)&&q.hp&&Math.hypot(q.x-b.x,q.y-32-b.y)<=43);
    if(contact||b.y>=surface){hit(r,{x:b.x,y:Math.min(b.y,surface)});return false}
    return b.y<710&&b.x>-18&&b.x<1458&&t<1.6;
  });
  if(!r.balls.length){
    r.phase='impact';r.left=1.65;
    if(r.hits.length)award(p,rewards.hit);
    r.report=r.hits.length?'برخورد موفق':'تیر به کسی نخورد';
  }
}
function botChoice(r,p){
  const rivals=r.players.filter(q=>enemy(p,q)&&q.hp);
  const target=rivals[Math.floor(Math.random()*rivals.length)];
  const kind=['comet','bloom','bubble'].find(k=>p.stock[k])||'star';
  let best=Infinity,choice;
  for(let angle=28;angle<=74;angle+=6)for(let power=15;power<=100;power+=2){
    const a={angle,power,dir:Math.sign(target.x-p.x),kind};
    for(let i=14;i<62;i++){
      const b=point(p,a,r.wind,i/50);
      const score=Math.hypot(b.x-target.x,b.y-target.y+32);
      if(score<best){best=score;choice=a}
    }
  }
  choice.power=clamp(choice.power+Math.floor(Math.random()*11)-5,12,100);
  return choice;
}
function tick(r,dt){
  if(r.paused)return;
  if(r.phase==='shop'){
    r.left=Math.max(0,r.left-dt);
    if(!r.left)startRound(r);
    return;
  }
  if(!['aim','flight','impact'].includes(r.phase))return;
  r.age+=dt;
  if(r.phase==='flight'){flight(r,dt);return}
  r.left=Math.max(0,r.left-dt);
  if(r.phase==='impact'){if(!r.left)next(r);return}
  const p=r.players[r.active];
  if(p.kind==='bot'){
    if(r.age>=.72&&r.age-dt<.72)r.aim=botChoice(r,p);
    if(r.age>=2.1)launch(r);
  }else if(!r.left){
    r.phase='impact';r.report='زمان نوبت تمام شد';r.left=1.4;
  }
}
function view(r){
  const {host,players,...rest}=r;
  return {...rest,...(r.phase==='lobby'?{maps}:{}),players:players.map(({token,last,...p})=>p)};
}
module.exports={room,join,command,tick,view,point,groundY};
