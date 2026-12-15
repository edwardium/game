'use strict';
const app = document.querySelector('#app');
const modal = document.querySelector('#modal');
const notice = document.querySelector('#notice');
const params = new URLSearchParams(location.search);
const digits = s => String(s).replace(/[۰-۹٠-٩]/g,c => String(c.charCodeAt(0)%16)).trim();
const fa = s => String(s).replace(/\d/g,c => '۰۱۲۳۴۵۶۷۸۹'[c]);
const esc = s => String(s).replace(/[&<>"']/g,c => '&#'+c.charCodeAt(0)+';');
const nameTag = s => '<bdi>'+esc(s)+'</bdi>';
let code = digits(params.get('room') || params.get('tv') || '');
let tv = params.has('tv');
let state, signature, timer, messageTimer, busy = false, offset = 0, selectedIp = '';
let minutes = 20, page = 0;
const key = () => 'mission:'+(tv ? 'tv:' : 'player:')+code;
function storage(value) {
  try {
    if (value === null) localStorage.removeItem(key());
    else if (value) localStorage.setItem(key(),value);
    else return localStorage.getItem(key());
  } catch { if (value) info('برای بازگشت به بازی، ذخیره‌سازی مرورگر را فعال کن.'); }
}
let token = storage();
const player = id => nameTag(state.players.find(p => p.id === id)?.name || '—');
const labels = {open:'در بازی',done:'موفق',caught:'لو رفته'};
function info(message) {
  clearTimeout(messageTimer);
  if (modal.open) modal.append(notice);
  else document.body.append(notice);
  notice.textContent = message;
  notice.hidden = false;
  messageTimer = setTimeout(()=>notice.hidden=true,4200);
}
function button(action,text,cls='',attrs='') {
  return `<button class="${cls}" data-action="${action}" ${attrs}>${text}</button>`;
}
function dialog(content,kind='') {
  modal.dataset.kind = kind;
  modal.innerHTML = content+button('close','بستن','quiet full');
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
  tick();
}
modal.onclose = () => { if (!modal.open) modal.replaceChildren(); };
document.querySelector('#guide').onclick = () => dialog(`
  <h2>چطور بازی کنیم؟</h2>
  <h3>قبل از مهمانی</h3>
  <p>روی تلویزیون میز بسازید. هر نفر با گوشی کد را اسکن کند و نامش را بنویسد. میزبان هم برای بازی به یک گوشی نیاز دارد.</p>
  <h3>وسط گفتگو</h3>
  <p>روی گوشی کارتت را ببین و ببند. بی‌سروصدا کاری کن هدفت کار روی کارت را انجام دهد. اصرار، تماس بدنی یا فیلم‌برداری ممنوع. هرکس می‌تواند کنار بکشد.</p>
  <h3>موفقیت · ۳ امتیاز</h3>
  <p>فقط بعد از انجام کار، موفقیت را ثبت کن. هدفت ۹۰ ثانیه برای تأیید دارد. اگر تأیید نشد می‌توانی دوباره تلاش کنی. هدف بعد از دریافت کارت برای تأیید دیگر نمی‌تواند همان مأمور را لو بدهد.</p>
  <h3>لو دادن · ۲ امتیاز</h3>
  <p>فکر می‌کنی هدف کسی هستی؟ دو فرصت داری که مأمور خودت و کار خواسته‌شده را حدس بزنی. هر اشتباه یک امتیاز کم می‌کند. نفر درست را که پیدا کنی، بقیه روی گوشی داوری می‌کنند. حدس درست کارت مأمور را می‌بندد.</p>
  <p>رأی بیشتر در ۹۰ ثانیه برنده است. تساوی به نفع مأمور است. بدون رأی امتیازی تغییر نمی‌کند. حین بررسی، کارت قفل است.</p>
  <h3>پایان مهمانی</h3>
  <p>با تمام شدن وقت یا فرمان میزبان، فقط بررسی‌های باز تمام می‌شوند. اگر همهٔ کارت‌ها بسته شوند، بازی خودکار تمام می‌شود. بیشترین امتیاز برنده است و همهٔ کارت‌ها روی تلویزیون رو می‌شوند. تساوی یعنی برد مشترک.</p>`);
function home() {
  app.innerHTML = `<section class="hero">
    <article>
      <h1>مأمور مخفی</h1>
      <p class="lead">وسط مهمانی، هر کسی یک مأموریت دارد.<br>هدفت را به بازی بگیر، بی‌آنکه لو بروی!</p>
      <div class="facts"><span>۴ تا ۲۰ نفر</span> <i></i> یک گوشی برای هر نفر</div>
      <div class="actions">
        ${button('create','<svg viewBox="0 0 24 24"><rect x="2" y="4" width="20" height="13" rx="2"/><path d="M7 21h10M12 17v4"/></svg> ساخت میز تلویزیون','gold')}
        ${button('join','<svg viewBox="0 0 24 24"><rect x="6" y="2" width="12" height="20" rx="2"/><path d="M10 18h4"/></svg> ورود با کد','outline')}
      </div>
    </article>
    <img alt="" src="/agent.svg">
  </section>`;
}
function joinForm() {
  dialog(`<h2>ورود به میز</h2><form id="enter">
    <label>کد ۹ رقمی تلویزیون<input name="code" dir="ltr" inputmode="numeric" maxlength="11" required value="${esc(code)}" placeholder="۰۰۰ ۰۰۰ ۰۰۰"></label>
    <label>نام تو<input name="first" autocomplete="nickname" required maxlength="20" placeholder="مثلاً پرستو"></label>
    <button class="gold full">ورود به بازی</button>
  </form>`,'join');
}
let polling = null;
async function request(action,fields={}) {
  if (polling && action !== 'state') {
    polling.abort();
    polling = null;
    busy = false;
  }
  if (busy) {
    if (action !== 'state') info('در حال دریافت اطلاعات، دوباره بزن.');
    return;
  }
  clearTimeout(timer);
  busy = true;
  const controller = new AbortController();
  if (action === 'state') polling = controller;
  const timeout = setTimeout(()=>controller.abort(),8000);
  try {
    const res = await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json',
      ...(token && {Authorization:token})},body:JSON.stringify({code,round:state?.round,action,...fields}),
      signal:controller.signal});
    const data = await res.json();
    if (!res.ok) {
      if (action === 'state' && [400,404].includes(res.status)) {
        storage(null);
        token = null;
        state = null;
        signature = null;
        modal.close();
        home();
        if (!tv) joinForm();
      }
      return info(data.error);
    }
    if (action === 'leave') {
      token = null;
      storage(null);
      location.replace('/');
      return;
    }
    if (data.token) {
      tv = action === 'create';
      code = data.code;
      token = data.token;
      delete data.token;
      storage(token);
      history.replaceState(null,'','/?'+(tv?'tv':'room')+'='+code);
    }
    offset = data.now - Date.now();
    delete data.now;
    if (action !== 'state') modal.close();
    if (state?.phase !== data.phase) {
      modal.close();
      page = 0;
      minutes = data.minutes;
    }
    if (modal.dataset.kind === 'card' && data.mine?.waiting && modal.open) modal.close();
    state = data;
    const next = JSON.stringify(data);
    if (signature !== next) {
      signature = next;
      render();
    }
  } catch (e) {
    if (action === 'state' && polling !== controller) return;
    info('اتصال برقرار نشد. شبکه را بررسی کن.'+(token?' در حال تلاش دوباره…':''));
    console.error(e);
  } finally {
    clearTimeout(timeout);
    if (action === 'state' && polling !== controller) return;
    polling = null;
    busy = false;
    if (token) timer = setTimeout(()=>request('state'),1600);
  }
}
function joinUrl() {
  const url = new URL('/?room='+code,location.origin);
  if (state.ips?.length) url.hostname = selectedIp || state.ips[0];
  return url.href;
}
function invite() {
  const url = joinUrl();
  const qr = qrcode(0,'M');
  qr.addData(url);
  qr.make();
  return `<aside class="invite">
    <h3>با گوشی اسکن کنید</h3>
    <div class="qr">${qr.createSvgTag(5,20)}</div>
    <strong dir="ltr" class="code">${fa(code.match(/.../g).join(' '))}</strong>
    <div class="url" dir="ltr">${esc(url.split('/?')[0])}</div>
    ${state.ips?.length > 1 ? `<label>نشانی شبکه<select id="ip" dir="ltr">${state.ips.map(ip => `<option ${ip===selectedIp?'selected':''}>${ip}</option>`).join('')}</select></label>` : ''}
    ${state.ips && !state.ips.length ? '<p>نشانی شبکه پیدا نشد. اتصال را بررسی کنید.</p>':''}
    ${button('copy','کپی پیوند ورود','quiet')}
  </aside>`;
}
function lobby() {
  const n = state.players.length;
  return `<section class="stage">
    <article><span class="kicker">اتاق انتظار</span><h2>${fa(n)} نفر از ۲۰ نفر</h2>
    <div class="names">${state.players.map(p => button('remove',nameTag(p.name)+' <span>×</span>','chip',`data-id="${p.id}" title="حذف بازیکن"`)).join('') || '<p>برای شروع، حداقل چهار نفر با گوشی وارد شوند.</p>'}</div>
    <div class="actions"><label>زمان بازی<select id="minutes">${[5,10,20,30,45,60,0].map(m=>`<option value="${m}" ${minutes===m?'selected':''}>${m?fa(m)+' دقیقه':'تا پایان دستی'}</option>`).join('')}</select></label>
    ${button('start',n<4?fa(4-n)+' نفر دیگر لازم است':'پخش کارت‌ها و شروع','gold',n<4?'disabled':'')}</div></article>
    ${invite()}</section>`;
}
function clock(until) {
  return until ? `<bdi class="clock" data-until="${until}"></bdi>` : 'بدون محدودیت زمانی';
}
function tick() {
  document.querySelectorAll('[data-until]').forEach(el => {
    const t = Math.max(0, Math.ceil((Number(el.dataset.until)-Date.now()-offset)/1000));
    el.textContent = fa(String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0'));
  });
}
function ranking() { return [...state.players].sort((a,b)=>b.score-a.score); }
function scores() {
  return `<div class="scores ${state.players.length>10?'dense':''}">${ranking().map(p=>`<div class="row ${p.id===state.me?'self':''}">${nameTag(p.name)}
    <small>${labels[p.status]}</small><bdi class="points">${fa(p.score)}</bdi></div>`).join('')}</div>`;
}
function liveTable() {
  return `<section class="stage live"><article><h2>جدول امتیازها</h2>${scores()}</article>
    <aside><img class="mini" src="/agent.svg" alt=""><span class="kicker">${state.phase==='review'?'فرصت نهایی رأی':'در حال اجرا'}</span>
    <h2 class="bigtime">${clock(state.until)}</h2>
    <p>${fa(state.players.filter(p=>p.status==='done').length)} موفق · ${fa(state.players.filter(p=>p.status==='caught').length)} لو رفته</p>
    <p>${state.pending ? fa(state.pending)+' درخواست روی گوشی‌ها منتظر پاسخ است.' : 'مأموریت‌ها را مخفی نگه دارید.'}</p>
    ${state.phase==='live' ? button('finish','پایان بازی','outline') : 'پس از آخرین رأی، کارت‌ها رو می‌شوند.'}</aside></section>`;
}
function final() {
  const list = ranking();
  const winners = list.filter(p=>p.score===list[0].score);
  const pages = Math.ceil(list.length/4);
  return `<section class="result"><div class="bar"><span class="kicker">افشای دست ${fa(state.round)}</span>
    ${tv ? button('replay','بازی دوباره','gold') : '<small>منتظر تصمیم میزبان</small>'}</div>
    <h2>${winners.length===list.length?'همه مساوی شدند':winners.map(p=>nameTag(p.name)).join('، ')+(winners.length>1?' برنده شدند':' برنده شد')}!</h2>
    <div class="reveal">${list.slice(page*4,page*4+4).map(p=>`<article>
    <div class="row">${nameTag(p.name)}<small>${p.status==='open'?'ناتمام':labels[p.status]}</small><bdi class="points">${fa(p.score)}</bdi></div>
    <p>قرار بود ${player(p.card.target)} ${esc(p.card.text)}</p>
    ${p.guesses.map(g=>`<small>حدس دربارهٔ ${player(g.id)} «${nameTag(g.text)}» · ${g.result}</small>`).join('')}
    </article>`).join('')}</div>
    ${pages>1 ? `<div class="bar">${button('prev','قبلی','outline',page?'':'disabled')} ${fa(page+1)} از ${fa(pages)} ${button('next','بعدی','outline',page===pages-1?'disabled':'')}</div>` : ''}
    <details><summary>جدول کامل امتیازها</summary>${scores()}</details></section>`;
}
function task(t) {
  const claim = t.kind === 'claim';
  return `<article class="task"><div class="bar"><strong>${claim?'تأیید موفقیت':'داوری ناشناس'}</strong>${clock(t.until)}</div>
  <p>${claim?nameTag(t.agent)+' می‌گوید کاری کرده که این کار را انجام بدهی. درست است؟':'آیا حدس به اندازهٔ کافی دقیق است و با کارت می‌خواند؟'}</p>
  <p>کارت · ${esc(t.mission)}</p>
  ${claim?'':'<p>حدس · '+nameTag(t.guess)+'</p>'}
  <div class="actions">${button('yes','بله','gold',`data-id="${t.id}"`)}${button('no','نه','outline',`data-id="${t.id}"`)}</div></article>`;
}
function phone() {
  const c = state.mine;
  const left = 2-c.guesses.length;
  const open = state.phase === 'live';
  return `<section class="phone">
    <div class="bar"><strong>${player(state.me)}</strong>${clock(state.until)}</div>
    ${!open?'<p>وقت تمام شد. فقط بررسی درخواست‌های باز مانده است.</p>':''}
    ${state.tasks.map(task).join('')}
    <article class="wallet">
      <div class="bar">کارت خصوصی <bdi>${fa(state.players.find(x=>x.id===state.me).score)} امتیاز</bdi></div>
      <h2>${c.waiting ? (c.waiting==='claim'?'منتظر تأیید هدف':'در حال داوری') : c.status==='open'?'مأموریت تو':labels[c.status]}</h2>
      ${c.waiting ? clock(c.until):''}
      ${button('card','دیدن کارت','gold full')}
    </article>
    ${c.history.length ? '<p>'+c.history.at(-1)+'</p>':''}
    ${open?button('accuse','لو دادن مأمور من · '+fa(left)+' فرصت','outline full',!left||c.guesses.some(g=>g.result==='در انتظار')?'disabled':''):''}
    ${open && left===2?'<small class="tip">اگر کسی می‌خواهد کاری از تو بخواهد، قبل از انجامش حدس بزن مأموریتش چیست.</small>':''}
    ${c.guesses.map(g=>`<p>حدس دربارهٔ ${player(g.id)} · ${g.result} ${g.yes===undefined?'':fa(g.yes)+' موافق و '+fa(g.no)+' مخالف'}</p>`).join('')}
    <details><summary>امتیازهای جمع</summary>${scores()}</details>
  </section>`;
}
function render() {
  const details = app.querySelector('details')?.open;
  if (state.phase==='lobby') {
    app.innerHTML = tv ? lobby() : `<section class="phone center"><img src="/agent.svg" alt="">
    <h2>خوش آمدی ${player(state.me)}!</h2><p>${fa(state.players.length)} نفر وارد شده‌اند. منتظر شروع میزبان باش.</p>
    <div class="names">${state.players.map(p=>'<span class="chip">'+nameTag(p.name)+'</span>').join('')}</div>
    ${button('leave','خروج از میز','quiet')}</section>`;
  } else app.innerHTML = state.phase==='final' ? final() : tv ? liveTable() : phone();
  if (details && app.querySelector('details')) app.querySelector('details').open = true;
  tick();
}
function showCard() {
  const c = state.mine;
  dialog(`<span class="kicker">هدف تو</span><h2>${player(c.target)}</h2>
    <p class="lead">کاری کن که ${esc(c.text)}</p>
    <p>اگر تمایل نداشت، اصرار نکن.</p>
    ${c.status==='open' && !c.waiting && state.phase==='live'?button('claim','ثبت موفقیت','gold full'):''}`,'card');
}
function accuse() {
  const suspects = state.players.filter(p=>p.id!==state.me && p.status==='open');
  dialog(`<h2>چه کسی دنبال توست؟</h2>
    ${suspects.length ? `<p>اگر اشتباه کنی، یک امتیاز از دست می‌دهی.</p>
    <form id="guess"><label>نام مأمور<select name="suspect" required><option value="">انتخاب کن</option>${suspects.map(p=>`<option value="${p.id}">${esc(p.name)}</option>`).join('')}</select></label>
    <label>می‌خواهد چه کار کنی؟<textarea name="guess" rows="3" required minlength="4" maxlength="120" placeholder="بدون نام، فقط خود کار را بنویس"></textarea></label>
    <button class="gold full">ثبت حدس</button></form>`:'<p>مظنونی با کارت باز نمانده است.</p>'}`,'accuse');
}
function confirmAction(title,text,action,id='') {
  dialog(`<h2>${title}</h2><p>${text}</p>${button('confirm',title,'gold full',`data-command="${action}" data-id="${id}"`)}`,action==='claim'?'card':'confirm');
}
document.addEventListener('click',async e=>{
  const btn = e.target.closest('[data-action]');
  if (!btn) return;
  const {action,id,command} = btn.dataset;
  switch (action) {
    case 'join': return joinForm();
    case 'close': return modal.close();
    case 'create': return request('create');
    case 'start': return request('start',{minutes});
    case 'card': return showCard();
    case 'accuse': return accuse();
    case 'remove': return confirmAction('حذف از میز',player(id)+' از بازی خارج شود؟','remove',id);
    case 'leave': return confirmAction('خروج از میز','تا قبل از شروع می‌توانی دوباره وارد شوی.','leave');
    case 'claim': return confirmAction('ارسال برای تأیید','کارت برای هدفت فرستاده می‌شود. کار انجام شده؟','claim');
    case 'finish': return confirmAction('پایان بازی','بعد از بررسی درخواست‌های باز، همهٔ کارت‌ها رو می‌شوند.','finish');
    case 'replay': return confirmAction('بازی دوباره','امتیازها پاک می‌شوند و با همین بازیکنان به اتاق انتظار برمی‌گردید.','replay');
    case 'confirm': return request(command,{id});
    case 'yes': case 'no': return request('vote',{id,yes:action==='yes'});
    case 'next': case 'prev': page+=action==='next'?1:-1; return render();
    case 'copy':
      try { await navigator.clipboard.writeText(joinUrl()); info('پیوند کپی شد.'); }
      catch { dialog(`<label>پیوند ورود<input readonly dir="ltr" value="${esc(joinUrl())}"></label>`); modal.querySelector('input').select(); }
  }
});
document.addEventListener('change',e=>{
  if (e.target.id==='ip') { selectedIp=e.target.value; render(); }
  if (e.target.id==='minutes') minutes=Number(e.target.value);
});
document.addEventListener('submit',e=>{
  e.preventDefault();
  const data = new FormData(e.target);
  if (e.target.id==='enter') {
    code = digits(data.get('code')).replace(/\s/g,'');
    if (!/^\d{9}$/.test(code)) return info('کد باید ۹ رقم باشد.');
    tv = false;
    token = storage();
    if (token) {
      history.replaceState(null,'','/?room='+code);
      return request('state');
    }
    request('join',{name:data.get('first')});
  } else request('accuse',{id:data.get('suspect'),text:data.get('guess')});
});
document.addEventListener('visibilitychange',()=>{
  if (document.hidden && modal.dataset.kind==='card') modal.close();
  if (!document.hidden && token) request('state');
});
setInterval(tick,500);
if (token && /^\d{9}$/.test(code)) request('state');
else {
  token = null;
  home();
  if (params.has('room')) joinForm();
}
