'use strict';
const http = require('node:http');
const os = require('node:os');
const fs = require('node:fs');
const path = require('node:path');
const {randomUUID, randomInt} = require('node:crypto');
const {cases, missions, sentences, celebrations} = require('./cases.cjs');

const rooms = new Map();
const roles = ['قاضی','شاهد','متهم','وکیل'];
const lobby = 'lobby';
const fail = (ok, message, status = 400) => {
  if (!ok) throw Object.assign(new Error(message), {status});
};
function shuffle(items) {
  const a = [...items];
  for (let i=a.length-1;i>0;i--) {
    const j=randomInt(i+1);
    [a[i],a[j]]=[a[j],a[i]];
  }
  return a;
}
function create() {
  fail(rooms.size < 3000, 'ظرفیت میزها تکمیل است.');
  let code;
  do { code=String(randomInt(1000,10000)); } while (rooms.has(code));
  const r={code,host:randomUUID(),players:[],phase:lobby,round:0,version:0,touched:Date.now()};
  rooms.set(code,r);
  return r;
}
function join(r,name) {
  fail(r.phase===lobby,'بازی شروع شده است. برای بازی بعدی صبر کن.');
  fail(r.players.length<12,'ظرفیت میز تکمیل است.');
  name=typeof name==='string' ? name.normalize('NFKC').trim().replace(/\s+/gu,' ').replace(/ي/g,'ی').replace(/ك/g,'ک') : '';
  fail(/^[\p{L}\p{M}\p{N} \u200c_-]{1,18}$/u.test(name) && /[\p{L}\p{N}]/u.test(name),'نام را با حداکثر ۱۸ حرف یا عدد بنویس.');
  const key=s=>s.toLowerCase().replace(/[ \u200c]/gu,'');
  fail(!r.players.some(p=>key(p.name)===key(name)),'این اسم قبلاً انتخاب شده است.');
  const p={name,id:randomUUID(),token:randomUUID(),score:0,seen:Date.now()};
  r.players.push(p);
  return p;
}
function startRound(r) {
  const n=r.players.length;
  const order=r.order.slice(r.round).concat(r.order.slice(0,r.round));
  const tasks=shuffle(missions);
  const reviewOrder=shuffle(order);
  const shift=randomInt(1,n);
  r.round++;
  r.file=r.deck.pop();
  r.phase='brief';
  r.turn=0;
  r.line=[order[0],order[1],...order.slice(4),order[2],order[3]];
  order.forEach((p,i)=>{
    const role=roles[i] || 'هیئت منصفه';
    const target=reviewOrder[(reviewOrder.indexOf(p)+shift)%n].id;
    p.card={role,target,task:tasks[i],ready:false,ballot:null,quote:''};
  });
}
function speak(r) {
  r.phase='speech';
  r.until=Date.now()+(r.line[r.turn].card.role==='هیئت منصفه'?20:45)*1000;
}
function countVotes(r) {
  const votes=r.players.map(p=>p.card.ballot?.vote).filter(v=>v==='guilty'||v==='free');
  const guilty=votes.filter(v=>v==='guilty').length;
  const free=votes.length-guilty;
  const tie=guilty===free;
  const convicted=tie ? r.line[0].card.ballot?.vote==='guilty' : guilty>free;
  r.verdict={guilty,free,convicted,tie,missingJudge:tie&&!r.line[0].card.ballot};
  r.choices=shuffle(convicted?sentences:celebrations).slice(0,3);
  r.phase='sentence';
}
function finish(r,index) {
  fail(Number.isInteger(index)&&r.choices[index],'یک حکم انتخاب کن.');
  r.ruling=r.choices[index];
  for (const p of r.players) {
    const reviewer=r.players.find(q=>q.card.target===p.id);
    const task=reviewer.card.ballot?.done ? 2 : 0;
    const applause=r.players.filter(q=>q.card.ballot?.star===p.id).length;
    const defense=!r.verdict.convicted && ['متهم','وکیل'].includes(p.card.role)?1:0;
    const gain=task+applause+defense;
    p.card.points={task,applause,defense,gain};
    p.score+=gain;
  }
  r.phase='result';
}
function action(r,p,host,d) {
  const a=d.action;
  if (a==='leave' || a==='remove') {
    fail(r.phase===lobby && (a==='leave'?p:host),'امکان خروج از این میز نیست.',403);
    r.players=r.players.filter(q=>q.id!==(a==='leave'?p.id:d.id));
    return;
  }
  fail(d.version===r.version,'مرحله عوض شده است. دوباره امتحان کن.',409);
  if (host && a==='start' && r.phase===lobby) {
    const n=r.players.length;
    fail(n>=4,'حداقل ۴ نفر لازم است.');
    fail(Number.isInteger(d.rounds)&&d.rounds>=2&&d.rounds<=n,'تعداد دور نامعتبر است.');
    r.total=d.rounds;
    r.order=shuffle(r.players);
    r.deck=shuffle(cases);
    startRound(r);
  } else if (r.phase==='brief' && (host && a==='skip'||p && a==='ready')) {
    if(p) p.card.ready=true;
    if(!host && !r.players.every(q=>q.card.ready)) return;
    speak(r);
  } else if (r.phase==='speech' && (host && a==='skip'||p===r.line[r.turn] && a==='end')) {
    if (p && d.quote) {
      fail(typeof d.quote==='string' && d.quote.length<=100,'حداکثر ۱۰۰ نویسه بنویس.');
      p.card.quote=d.quote.trim();
    }
    if (++r.turn===r.line.length) r.phase='vote';
    else speak(r);
  } else if (r.phase==='vote' && (host && a==='skip'||p && a==='vote')) {
    if (p) {
      fail(!p.card.ballot,'رأی ثبت شده است.');
      fail(p.card.role==='متهم'?d.vote==='pass':['guilty','free'].includes(d.vote),'رأی را مشخص کن.');
      fail(typeof d.done==='boolean' && r.players.some(q=>q!==p && q.id===d.star),'یک بازیگر دیگر انتخاب کن و مأموریت را بررسی کن.');
      p.card.ballot={vote:d.vote,done:d.done,star:d.star};
      if (!r.players.every(q=>q.card.ballot)) return;
    }
    fail(r.players.some(q=>q.card.ballot && q.card.ballot.vote!=='pass'),'دست‌کم یک رأی دربارهٔ اتهام لازم است.');
    countVotes(r);
  } else if (r.phase==='sentence' && (host && a==='skip'||p===r.line[0] && a==='rule')) {
    finish(r,host?0:d.index);
  } else if (r.phase==='result' && host && a==='next') {
    if(r.round===r.total) r.phase='final';
    else startRound(r);
  } else if (host && a==='reset' && r.phase!==lobby) {
    for(const q of r.players) { delete q.card; q.score=0; }
    for(const k of ['order','line','file','deck','verdict','choices','ruling','until','total','turn']) delete r[k];
    r.phase=lobby;
    r.round=0;
  } else fail(false,'این کار در نوبت تو نیست.',403);
  r.version++;
}

function snapshot(r,p,host) {
  const {code,phase,version,round,total}=r;
  const show=phase==='result'||phase==='final';
  const speaking=phase==='speech';
  const players=r.players.map(q=>{
    const c=q.card;
    return {
      id:q.id,name:q.name,score:q.score,online:Date.now()-q.seen<15000,
      ready:phase==='brief'?c.ready:phase==='vote'?!!c.ballot:undefined,
      role:phase!=='brief'?c?.role:undefined,
      quote:c?.quote||undefined,task:show?c.task:undefined,points:show?c.points:undefined
    };
  });
  const result={code,phase,version,round,total,players,host,me:p?.id};
  if (phase===lobby) return result;
  result.file=r.file.slice(0,2);
  if (speaking) Object.assign(result,{speaker:r.line[r.turn].id,turn:r.turn+1,remaining:r.until-Date.now()});
  if (phase==='sentence'||show) result.verdict=r.verdict;
  if (show) result.ruling=r.ruling;
  if (p && !show) {
    const {role,task,target}=p.card;
    result.private={role,task,clue:role==='شاهد'?r.file[2]:role==='وکیل'?r.file[3]:undefined};
    if (phase==='vote' && !p.card.ballot) {
      result.private.review={id:target,task:r.players.find(q=>q.id===target).card.task};
    }
    if (phase==='sentence' && role==='قاضی') result.private.choices=r.choices;
  }
  return result;
}

function networkIPs() {
  return Object.entries(os.networkInterfaces())
    .sort(([a],[b])=>priority(b)-priority(a))
    .flatMap(([,list])=>list.filter(x=>x.family==='IPv4'&&!x.internal&&!x.address.startsWith('169.254.')).map(x=>x.address));
}
function priority(name) {
  if (/vpn|docker|virtual|tun|vmware|vEthernet/i.test(name)) return -1;
  return /wi-?fi|wlan|wireless/i.test(name)?2:1;
}

const shared='../spy/wwwroot/';
const assets = new Map([
  ['/',['index.html','text/html; charset=utf-8']],
  ['/game.css',['game.css','text/css; charset=utf-8']],
  ['/game.js',['game.js','text/javascript; charset=utf-8']],
  ['/court.svg',['court.svg','image/svg+xml']],
  ['/qrcode.js',[shared+'vendor/qrcode.js','text/javascript']],
  ['/font.css',[shared+'fonts/vazirmatn/index.css','text/css']]
]);
for (const part of ['arabic','latin','latin-ext']) {
  const url='/files/vazirmatn-'+part+'-wght-normal.woff2';
  assets.set(url,[shared+'fonts/vazirmatn'+url,'font/woff2']);
}

function api(d,token) {
  fail(d && typeof d==='object','درخواست نامعتبر است.');
  if (d.action==='create') {
    const r=create();
    return {token:r.host,code:r.code};
  }
  const r=rooms.get(d.code);
  fail(r,'این میز پیدا نشد یا بسته شده است.',404);
  if(d.action==='join') {
    const p=join(r,d.name);
    r.touched=Date.now();
    return {token:p.token,code:r.code};
  }
  const host=r.host===token;
  const p=r.players.find(q=>q.token===token);
  fail(host||p,'دسترسی به این میز پایان یافته است.',401);
  if(d.action==='shutdown' && host && r.phase===lobby) {
    rooms.delete(r.code);
    return {closed:true};
  }
  r.touched=Date.now();
  if(p) p.seen=r.touched;
  if(d.action!=='state') {
    action(r,p,host,d);
    if(d.action==='leave') return {};
  }
  const s=snapshot(r,p,host);
  if(host && r.phase===lobby) s.ips=networkIPs();
  return s;
}
const server=http.createServer(async(req,res)=>{
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
  try {
    const url=req.url.split('?')[0];
    if (assets.has(url) && ['GET','HEAD'].includes(req.method)) {
      const [file,type]=assets.get(url);
      const data=await fs.promises.readFile(path.join(__dirname,file));
      res.setHeader('Content-Type',type);
      if (type.startsWith('font/')) res.setHeader('Cache-Control','public,max-age=86400');
      return res.end(data);
    }
    res.setHeader('Content-Type','application/json; charset=utf-8');
    if(url==='/health') return res.end(JSON.stringify({ok:true,version:'1.0.0'}));
    fail(url==='/api' && req.method==='POST','مسیر پیدا نشد.',404);
    fail(req.headers['content-type']?.split(';')[0]==='application/json','نوع درخواست نامعتبر است.',415);
    let body='';
    req.setEncoding('utf8');
    for await(const chunk of req) {
      body+=chunk;
      fail(body.length<=4096,'درخواست بزرگ است.',413);
    }
    let d;
    try { d=JSON.parse(body); } catch { fail(false,'درخواست نامعتبر است.'); }
    res.end(JSON.stringify(api(d,req.headers.authorization)));
  } catch(e) {
    if(!e.status) console.error(e);
    res.statusCode=e.status||500;
    res.end(JSON.stringify({error:e.status?e.message:'خطای داخلی میز'}));
  }
});
setInterval(()=>{
  for(const [code,r] of rooms) if(Date.now()-r.touched>6*3600000) rooms.delete(code);
},60000).unref();
if(require.main===module) server.listen(Number(process.env.PORT||4191),'0.0.0.0',()=>{
  console.log('Ghazi 1.0.0 http://'+(networkIPs()[0]||'localhost')+':'+server.address().port);
});
module.exports=server;
