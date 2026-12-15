'use strict';
const games = {
  reaction:['واکنش','صبر کن تا چراغ سبز شود. هرچه زودتر بزنی امتیاز بیشتری می‌گیری. با لمس زودهنگام امتیازت صفر می‌شود.'],
  song:['تشخیص آهنگ','به ملودی تلویزیون گوش بده و نام آهنگ را روی گوشی انتخاب کن. ملودی تا پایان زمان تکرار می‌شود.'],
  blur:['تصویر محو','تصویر روی تلویزیون کم‌کم واضح می‌شود. هرچه زودتر آن را بین گزینه‌های گوشی پیدا کن.'],
  memory:['حافظهٔ تصویری','پنج تصویر را از راست به چپ به خاطر بسپار. بعد از پنهان شدنشان، آن‌ها را به همان ترتیب روی گوشی بزن.'],
  quiz:['اطلاعات عمومی','از بین چهار گزینه، تنها پاسخ درست را انتخاب کن. اولین انتخابت ثبت می‌شود.'],
  lie:['تشخیص دروغ','دو جمله درست است و یکی دروغ. روی جملهٔ دروغ بزن.'],
  tap:['سرعت لمس','هفت ثانیه فرصت داری. هر بار که دکمه را روی گوشی بزنی، ۱۰ امتیاز می‌گیری. سقف امتیاز ۱۰۰۰ است.']
};
const icons={
  tv:'M2 4H22V18H2Z M8 22H16 M12 18V22', phone:'M6 2H18V22H6Z M11 18H13',
  sound:'M3 9H7L12 4V20L7 15H3Z M16 8Q20 12 16 16 M19 5Q26 12 19 19',
  mute:'M3 9H7L12 4V20L7 15H3Z M16 9L22 15M22 9L16 15',
  full:'M3 9V3H9M15 3H21V9M21 15V21H15M9 21H3V15',
  help:'M22 12A10 10 0 1 1 2 12A10 10 0 1 1 22 12M9 9A3 3 0 1 1 14 11L12 13V14M12 17V17.2',
  x:'M5 5L19 19M19 5L5 19',back:'M3 12H21M14 5L21 12L14 19',
  mic:'M9 5A3 3 0 0 1 15 5V11A3 3 0 0 1 9 11ZM5 11A7 7 0 0 0 19 11M12 18V22M8 22H16',
  check:'M3 12L9 18L21 5'
};
const $=id=>document.getElementById(id);
const stage=$('stage'), dialog=$('dialog');
const fa=v=>String(v).replace(/\d/g,d=>'۰۱۲۳۴۵۶۷۸۹'[d]);
const digits=v=>v.replace(/[۰-۹٠-٩]/g,d=>d.charCodeAt(0)&15).replace(/\D/g,'');
const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const ico=k=>`<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icons[k]}"/></svg>`;
const btn=(a,t,c='',extra='')=>`<button data-a="${a}" class="${c}" ${extra}>${t}</button>`;
const iconBtn=(a,k,title,c='')=>btn(a,ico(k),'square '+c,`title="${title}" aria-label="${title}"`);
const badge=k=>`<span class="badge">${Art.icon(k)}</span>`;
const team=i=>i===0?'فیروزه‌ای':'مرجانی';
const rule=k=>`<h3>${badge(k)} ${games[k][0]}</h3><p>${games[k][1]}</p>`;
let auth, state, offset=0, toastTimer, selected=[], sending=false, screen='', localTaps=0, generation=0, addressIndex=0;
$('city').innerHTML=Art.city();

function toast(message) {
  $('toast').textContent=message;
  $('toast').hidden=false;
  clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>$('toast').hidden=true,3600);
}
function modal(html) {
  dialog.innerHTML=iconBtn('close','x','بستن')+html;
  dialog.showModal();
  dialog.scrollTop=0;
}
function bar() {
  $('bar').innerHTML=(auth || screen==='join' ? btn('back',ico('back')+' '+(state?.host?'خروج از میز':'بازگشت'),'quiet') :
    btn('guide',ico('help')+' راهنمای بازی','quiet'))+
    `<div class="tools">${auth ? iconBtn('guide','help','راهنمای بازی'):''}
    ${state?.host ? iconBtn('voice','mic','گویندهٔ فارسی',Sound.voice?'':'muted'):''}
    ${!auth || state?.host ? iconBtn('sound',Sound.enabled?'sound':'mute','موسیقی و افکت'):''}
    ${document.fullscreenEnabled?iconBtn('full','full','تمام‌صفحه'):''}</div>`;
}
function home() {
  screen='home'; bar();
  stage.innerHTML=`<section class="home">
    <div class="hero">${Art.hero()}</div>
    <h1>نبرد دورهمی</h1>
    <p class="tag">۷ چالش <i></i> ۲ تا ۲۰ نفر <i></i> فردی یا تیمی</p>
    <div class="actions">${btn('create',ico('tv')+' ساخت میز تلویزیون','gold')}${btn('join',ico('phone')+' ورود با گوشی','purple')}</div>
    <div class="games">${Object.keys(games).map(k=>btn('info',badge(k)+games[k][0],'game',`data-k="${k}"`)).join('')}</div>
  </section>`;
}
function joinForm(code='') {
  screen='join'; bar();
  stage.innerHTML=`<form class="panel entry" id="entry">
    <div class="mini">${Art.hero()}</div>
    <h2>ورود به نبرد</h2>
    <label>کد ۱۱ رقمی میز<input name="code" dir="ltr" inputmode="numeric" required maxlength="15" autocomplete="off" placeholder="ـ ـ ـ ـ ـ ـ ـ ـ ـ ـ ـ" value="${esc(code)}"></label>
    <label>نام بازیکن<input name="player" maxlength="20" required placeholder="اسمت را بنویس" autocomplete="nickname"></label>
    <button class="gold">پیوستن به میز</button></form>`;
}
async function request(data) {
  const ctrl=new AbortController();
  const timeout=setTimeout(()=>ctrl.abort(),data.action==='state'?18000:7000);
  try {
    const response=await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),signal:ctrl.signal});
    const result=await response.json();
    if (!response.ok) throw Object.assign(Error(result.error || 'درخواست انجام نشد'),{status:response.status});
    return result;
  } finally {clearTimeout(timeout);}
}
function error(e) {toast(e.status?e.message:'اتصال قطع شد. شبکه را بررسی کن.');}
async function connect(credentials) {
  auth=credentials;
  const g=++generation;
  const key=(auth.addresses?'tv':'room')+'='+auth.code;
  try {sessionStorage.setItem('battle:'+key,JSON.stringify(auth));} catch {}
  history.replaceState(null,'','/?'+key);
  stage.innerHTML='<h2>در حال اتصال…</h2>';
  bar();
  while(g===generation) {
    try {
      const next=await request({action:'state',code:auth.code,token:auth.token,rev:state?.rev});
      if(g!==generation) return;
      offset=next.now-Date.now();
      if(!state || next.rev!==state.rev) update(next);
    } catch (e) {
      if(g!==generation) return;
      if([401,404].includes(e.status)) {exit(); error(e); return;}
      error(e);
      await new Promise(resolve=>setTimeout(resolve,1300));
    }
  }
}
function exit() {
  generation++;
  Sound.stop();
  try {sessionStorage.removeItem('battle:'+location.search.slice(1));} catch {}
  history.replaceState(null,'','/');
  auth=state=null;
  addressIndex=0;
  dialog.close();
  home();
}
async function command(action,value) {
  try {
    return await request({code:auth.code,token:auth.token,round:state?.round,action,value});
  } catch(e) {error(e);}
}
function player() {return state.players.find(p=>p.id===state.me);}
function identity() {
  const p=player();
  return `<div class="identity"><bdi>${esc(p.name)}</bdi>${state.teams?`<b class="team${p.team}">${team(p.team)}</b>`:''}<span>${fa(p.score)} امتیاز</span></div>`;
}
function roster() {
  return `<div class="roster">${state.players.map((p,i)=>
    `<div class="member team${p.team}"><b>${fa(i+1)}</b><bdi>${esc(p.name)}</bdi>${state.teams?`<small>${team(p.team)}</small>`:''}
    ${state.host ? btn('remove',ico('x'),'remove',`aria-label="حذف ${esc(p.name)}" data-id="${p.id}"`):''}</div>`).join('')}</div>`;
}
function qr() {
  const base=auth.addresses[addressIndex];
  const code=qrcode(0,'M');
  code.addData(base+'/?room='+state.code);
  code.make();
  return `<div class="qr">${code.createSvgTag(6,24)}</div>
    <strong class="code" dir="ltr">${state.code}</strong>
    <div dir="ltr" class="url">${esc(base)}</div>
    ${auth.addresses.length>1 ? btn('address','تغییر نشانی شبکه','link'):''}`;
}
function lobby() {
  if (!state.host) return `<section class="panel waiting">${identity()}<h2>به میز پیوستی!</h2><p>منتظر شروع مسابقه از تلویزیون باش.</p>
    ${roster()}${btn('leave','ترک میز','quiet')}</section>`;
  const count=state.players.length;
  return `<section class="lobby">
    <div class="panel invite"><h2>با گوشی اسکن کن</h2><p>به همان شبکهٔ تلویزیون وصل شو.</p>${qr()}</div>
    <div class="panel lobbyList"><div class="row"><h2>بازیکنان <small>${fa(count)} از ۲۰</small></h2>
    <div class="switch">${btn('solo','فردی',!state.teams?'chosen':'')}${btn('teams','تیمی',state.teams?'chosen':'')}</div></div>
    ${state.teams?'<p>تیم‌ها به نوبت پر می‌شوند. میانگین امتیازها برنده را تعیین می‌کند.</p>':''}
    ${count ? roster() : '<div class="empty"><div class="mini">'+Art.hero()+'</div>منتظر اولین بازیکن…</div>'}
    ${btn('start',count<2?'برای شروع حداقل ۲ نفر لازم است':'شروع نبرد','gold',count<2?'disabled':'')}</div>
  </section>`;
}
function clock() {
  const left=state?.until-Date.now()-offset;
  if($('time')) $('time').textContent=fa(Math.max(0,Math.ceil(left/1000)));
  if($('progress')) $('progress').style.transform='scaleX('+Math.min(1,Math.max(0,left/state.duration))+')';
  if($('mist')) $('mist').style.filter='blur('+Math.max(0,(left/state.duration-.1)*.16)+'em)';
}
setInterval(clock,65);
function sequence(list) {
  return `<div class="sequence">${list.map(item=>`<span>${item || '·'}</span>`).join('')}</div>`;
}
function heading() {
  return `<div class="row"><h3>${badge(state.kind)}${games[state.kind][0]}</h3>
    <b>مرحلهٔ ${fa(state.index+1)} از ۷</b></div>`;
}
function live() {
  const {kind,phase,host,options,answer}=state;
  if (phase==='intro') return `<div class="intro">${badge(kind)}<h2>${games[kind][0]}</h2><p>${games[kind][1]}</p>
    <div class="count" id="time"></div></div>`;
  if (kind==='reaction') {
    const wait=phase==='watch';
    if (answer!=null) return `<h2>${answer?'ثبت شد!':'زود زدی!'}</h2><p>منتظر نتیجه باش.</p>`;
    return btn('hit',wait?'صبر کن…':'الان بزن!', 'hit '+(wait?'red':'green'),host?'disabled':'');
  }
  if (kind==='tap') {
    if (host) return '<h2>تا می‌توانی بزن!</h2><div id="race"></div>';
    return btn('tap','<span id="taps">'+fa(localTaps)+'</span>ضربه بزن!','hit gold');
  }
  if (phase==='watch') return '<h2>از راست به چپ به خاطر بسپار</h2>'+sequence(state.sequence);
  if (!host && answer!=null) return `<div class="saved">${ico('check')}<h2>پاسخت ثبت شد</h2></div>
    ${kind==='memory'?sequence(answer.map(i=>options[i])):`<h3>${options[answer]}</h3>`}`;
  let body=`<h2>${state.prompt}</h2>`;
  if(kind==='song' && host) body+=Sound.ready?'<div class="equalizer">'+Array.from({length:19},(_,i)=>`<i style="animation-delay:-${(i*67)%390}ms"></i>`).join('')+'</div>':btn('enable','پخش ملودی','gold');
  if(kind==='blur' && host) body+=`<div id="mist">${state.picture}</div>`;
  if(kind==='memory') {
    if(host) return body+'<p>تصاویر را روی گوشی انتخاب کن.</p>';
    body+=sequence(Array.from({length:5},(_,i)=>options[selected[i]]));
  }
  body+=`<div class="options ${kind}">${options.map((op,i)=>btn('pick',op,selected.includes(i)?'picked':'',
    `data-id="${i}" ${host || selected.includes(i) || sending?'disabled':''}`)).join('')}</div>`;
  if(kind==='memory'&&!host) body+=btn('undo','حذف آخرین تصویر','quiet',!selected.length || sending?'disabled':'');
  return body;
}

function sorted(list) {
  let rank=0;
  return list.sort((a,b)=>b.score-a.score).map((p,i,all)=>{
    if (!i || p.score!==all[i-1].score) rank=i+1;
    return {...p,rank};
  });
}
function standings() {
  const people=sorted([...state.players]);
  if(!state.teams) return people;
  return sorted([0,1].map(t=>{
    const members=people.filter(p=>p.team===t);
    const average=k=>Math.round(members.reduce((n,p)=>n+p[k],0)/members.length);
    return {name:'تیم '+team(t),team:t,score:average('score'),gain:average('gain')};
  }));
}
function rows(list) {
  return `<div class="ranks">${list.map(p=>`<div class="rank team${p.team} ${state.me && state.me===p.id?'mine':''}">
    <b>${fa(p.rank)}</b><bdi>${esc(p.name)}</bdi>
    <small>${p.early?'زود زد':state.kind==='reaction' && p.elapsed!=null?fa(p.elapsed)+' میلی‌ثانیه':state.kind==='tap' && p.taps!=null?fa(p.taps)+' لمس':''}</small>
    <em dir="ltr">+${fa(p.gain)}</em><strong>${fa(p.score)}</strong></div>`).join('')}</div>`;
}
function results() {
  const list=standings(), final=state.phase==='final';
  let html='';
  if (final) {
    const top=list.filter(p=>p.rank<=3);
    html+=`<div class="mini">${Art.hero()}</div><h2>${list[1].rank===1?'قهرمانی مشترک':'سکوی قهرمانان'}</h2>
      <div class="podium ${top.length>3?'many':''}">${top.map(p=>`<div class="place n${p.rank}"><bdi>${esc(p.name)}</bdi><strong>${fa(p.score)}</strong><span>${fa(p.rank)}</span></div>`).join('')}</div>`;
  } else {
    html+='<h2>نتیجهٔ مرحله</h2>';
    if(state.correct!=null) html+=(state.kind==='memory'?sequence(state.correct):
      `<p>${state.kind==='lie'?'جملهٔ دروغ':'پاسخ درست'} · <strong>${state.correct}</strong></p>`);
  }
  if(!state.host) html+=`<p class="gain">این مرحله ${fa(player().gain)} امتیاز گرفتی</p>`;
  if(final && state.host) html+=btn('reset','بازی دوباره','gold');
  html+=`<h3>${state.teams?'میانگین تیم‌ها':'جدول امتیازها'}</h3>`+rows(list);
  if(state.teams) html+='<h3>امتیاز بازیکنان</h3>'+rows(sorted([...state.players]));
  if(!state.host) html+='<p>منتظر میزبان باش.</p>';
  else if(!final) html+=btn('next','مرحلهٔ بعد · '+Object.values(games)[state.index+1][0],'gold');
  return html;
}
function draw() {
  const {host,phase,until}=state;
  const done=phase==='result' || phase==='final';
  stage.innerHTML=phase==='lobby'?lobby():`<section class="panel board ${host?'tv':'phone'}">
    ${!host?identity():''}${done && phase==='final'?'':heading()}
    ${done?results():`
    ${until && phase!=='intro'?'<div class="timer"><span id="time"></span><div><i id="progress"></i></div></div>':''}
    <div class="play">${live()}</div><p id="answered"></p>`}
    ${host && phase!=='final'?btn('restart','بازگشت به سالن','link'):''}</section>`;
  refresh();
}
function refresh() {
  clock();
  if ($('answered') && state.phase==='play' && state.kind!=='tap')
    $('answered').textContent=fa(state.count)+' نفر از '+fa(state.players.length)+' نفر پاسخ داده‌اند';
  if($('race')) $('race').innerHTML=[...state.players].sort((a,b)=>b.taps-a.taps).map(p=>
    `<div class="runner"><bdi>${esc(p.name)}</bdi><i style="width:${p.taps}%"></i><b>${fa(p.taps)}</b></div>`).join('');
  if($('taps')) $('taps').textContent=fa(Math.max(localTaps,player().taps));
}
function update(next) {
  const changed=next.phase!==state?.phase || next.round!==state?.round;
  const answered=next.answer!=null && state?.answer==null;
  if (changed) {
    dialog.close();
    selected=[]; sending=false;
    localTaps=next.players.find(p=>p.id===next.me)?.taps||0;
  }
  state=next;
  Sound.sync(next,games[next.kind]?.[0]);
  if (changed || answered || next.phase==='lobby' || (next.music && !Sound.ready)) {
    bar(); draw();
    if(changed) window.scrollTo(0,0);
  } else refresh();
}
async function hit(i) {
  if(sending || state.answer!=null) return;
  if(state.kind==='memory') {
    if(selected.includes(i)) return;
    selected.push(i);
    if(selected.length<5) return draw();
    i=selected;
  }
  sending=true;
  const round=state.round;
  if(!await command('answer',i) && state?.round===round) {
    sending=false;
    selected=[];
    draw();
  }
}
async function tap() {
  if(!state || state.phase!=='play' || state.host || state.kind!=='tap') return;
  if(localTaps>=100) return;
  const round=state.round;
  const reply=await command('answer');
  if(reply && state?.round===round && state.phase==='play') {
    localTaps=Math.max(localTaps,reply.taps);
    refresh();
  }
}
document.addEventListener('pointerdown',e=>{
  if(e.button!==0) return;
  const a=e.target.closest('button')?.dataset.a;
  if(a==='tap') tap();
  if(a==='hit' && state && !state.host) hit();
});
document.addEventListener('submit',async e=>{
  e.preventDefault();
  const form=e.target;
  const code=digits(form.elements.code.value);
  if(code.length!==11) return toast('کد میز باید ۱۱ رقم باشد');
  const submit=form.querySelector('button');
  submit.disabled=true;
  try {
    const result=await request({action:'join',code,value:form.elements.player.value});
    if(form.isConnected) connect(result);
  } catch(e) {error(e); submit.disabled=false;}
});
document.addEventListener('click',async e=>{
  const button=e.target.closest('[data-a]');
  if(!button || button.disabled) return;
  const {a,k,id}=button.dataset;
  if(!auth || state?.host) Sound.unlock();
  switch(a) {
    case 'create':
      button.disabled=true;
      try {
        const credentials=await request({action:'create'});
        if(button.isConnected) connect(credentials);
      } catch(e) {error(e); button.disabled=false;}
      break;
    case 'join': joinForm(); break;
    case 'full':
      try {await (document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen());}
      catch {toast('تمام‌صفحه در این مرورگر در دسترس نیست');}
      break;
    case 'guide': modal('<h2>راهنمای نبرد</h2><p>روی تلویزیون میز بسازید. هر نفر با گوشی کد را اسکن کند و نامش را بنویسد. پس از ورود همه، میزبان مسابقه را شروع می‌کند. در هر مرحله تا ۱۰۰۰ امتیاز بگیر. سرعت و دقت هر دو مهم‌اند.</p>'+Object.keys(games).map(rule).join('')); break;
    case 'info': modal(rule(k)+btn('close','فهمیدم','gold')); break;
    case 'close': dialog.close(); break;
    case 'sound':
      Sound.toggle();
      toast((Sound.enabled?'موسیقی و افکت روشن شد':'موسیقی و افکت خاموش شد')+'؛ ملودی مسابقه همیشه پخش می‌شود.');
      if(state) Sound.sync(state,games[state.kind]?.[0]);
      bar(); break;
    case 'voice':
      if (!Sound.hasVoice) {toast('صدای فارسی روی این دستگاه در دسترس نیست'); break;}
      Sound.toggleVoice(); bar(); break;
    case 'enable':
      Sound.stop(); Sound.sync(state);
      setTimeout(()=>{if(state?.music) draw();},200); break;
    case 'back':
      if(!auth) exit();
      else if(state && !state.host && state.phase==='lobby') modal('<h2>از میز خارج می‌شوی؟</h2>'+btn('leave','ترک میز','gold'));
      else modal('<h2>از این صفحه خارج می‌شوی؟</h2><p>با خروج، دسترسی به این جایگاه را از دست می‌دهی.</p>'+btn('exit','خروج','gold'));
      break;
    case 'exit': exit(); break;
    case 'address': addressIndex=(addressIndex+1)%auth.addresses.length; draw(); break;
    case 'solo': case 'teams': await command('teams',a==='teams'); break;
    case 'remove': await command('remove',Number(id)); break;
    case 'leave': if(await command('leave')) exit(); break;
    case 'restart': modal('<h2>مسابقه را متوقف می‌کنی؟</h2><p>امتیازها پاک می‌شوند و بازیکنان به سالن برمی‌گردند.</p>'+btn('reset','بازگشت به سالن','gold')); break;
    case 'start': case 'next': case 'reset': dialog.close(); await command(a); break;
    case 'pick': hit(Number(id)); break;
    case 'undo': selected.pop(); draw(); break;
    case 'hit': if(e.detail===0) hit(); break;
    case 'tap': if(e.detail===0) tap(); break;
  }
});
function init() {
  const params=new URLSearchParams(location.search);
  const code=digits(params.get('room')||'');
  let saved;
  try {saved=JSON.parse(sessionStorage.getItem('battle:'+location.search.slice(1)));} catch {}
  if(saved) connect(saved);
  else if(params.has('room')) joinForm(code);
  else home();
}
init();
