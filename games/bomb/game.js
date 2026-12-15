'use strict';
const $ = selector => document.querySelector(selector);
const stage = $('#stage');
const modal = $('#modal');
const fa = n => String(n).replace(/\d/g, i => '۰۱۲۳۴۵۶۷۸۹'[i]);
const digits = s => s.replace(/[۰-۹٠-٩]/g, c => c.charCodeAt(0) % 16).replace(/[\s-]/g, '');
const escapeHTML = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const symbols = {
  tv:'M4 4h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V6q0-2 2-2zm4 17h8',
  phone:'M7 2h10q2 0 2 2v16q0 2-2 2H7q-2 0-2-2V4q0-2 2-2zm4 16h2',
  reverse:'M3 8h14a4 4 0 0 1 4 4M7 4 3 8l4 4m14 4H7a4 4 0 0 1-4-4m14 0 4 4-4 4',
  swap:'M3 6h2q3 0 7 6t7 6h2m-4-4 4 4-4 4M3 18h2q2 0 4-3m6-6q2-3 4-3h2m-4-4 4 4-4 4',
  send:'M2 10 22 2l-8 20-3-9zm9 3L22 2',
  pass:'M21 12H3m8-8-8 8 8 8',
  enabled:'M11 4 5 9H2v6h3l6 5zM15 8q4 4 0 8m3-11q7 7 0 14',
  muted:'M11 4 5 9H2v6h3l6 5zM16 9l6 6m0-6-6 6',
  users:'M14 20v-1q0-5-6-5t-6 5v1m6-9a4 4 0 1 1 0-8 4 4 0 1 1 0 8zm7-8q6 4 0 8m2 3q5 1 5 6',
  close:'M6 6l12 12M6 18 18 6'
};
const icon = name => `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${symbols[name]}"/></svg>`;
const clock = '<img src="/clock.svg" class="clock" alt="">';
const button = (action,text,kind='primary',extra='') => `<button data-do="${action}" class="${kind}" ${extra}>${text}</button>`;
let state, session, busy = false, rounds = 5, toastTimer, audio, watching;
let sound = localStorage.getItem('bomb-sound') !== 'off';
function soundIcon() {
  $('#sound').innerHTML = icon(sound ? 'enabled' : 'muted');
  $('#sound').setAttribute('aria-label',sound ? 'قطع صدا' : 'پخش صدا');
}
function tone(notes, length = .12) {
  if (!audio || !sound) return;
  notes.forEach((f,i) => {
    const start = audio.currentTime + i*length;
    const oscillator = audio.createOscillator(), gain = audio.createGain();
    oscillator.type = 'triangle';
    oscillator.frequency.value = f;
    gain.gain.setValueAtTime(.001,start);
    gain.gain.linearRampToValueAtTime(.17,start+.01);
    gain.gain.exponentialRampToValueAtTime(.001,start+length*1.5);
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start(start);
    oscillator.stop(start+length*1.6);
  });
}
function notify(text) {
  const box = $('#toast');
  box.textContent = text;
  box.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => box.hidden = true, 3800);
}
function dialog(title,content,kind='') {
  modal.className = kind;
  modal.innerHTML = `<div class="row"><h2>${title}</h2>${button('close',icon('close'),'small','aria-label="بستن"')}</div>${content}`;
  modal.showModal();
}
function rules() {
  dialog('راهنمای بازی',`
    <p>با ۳ تا ۱۲ نفر بازی کنید. روی تلویزیون میز بسازید و با هر گوشی کد روی میز را اسکن کنید یا کد ۸ رقمی را وارد کنید.</p>
    <p>نوبت تو که شد، یک جواب تازه برای موضوع روی صفحه بلند بگو و «پاس» را بزن. داوری با جمع است. در هر دور جواب تکراری برای همان موضوع قبول نیست.</p>
    <p><b>تغییر جهت</b> بعد از جواب، نوبت را در جهت مخالف پاس بده. جهت تازه باقی می‌ماند.</p>
    <p><b>تعویض موضوع</b> بدون جواب، موضوع را عوض کن. هنوز نوبت توست!</p>
    <p><b>انتقال ویژه</b> بعد از جواب، نوبت را به هرکس خواستی بده. جهت عوض نمی‌شود.</p>
    <p>هر قابلیت را در هر دور فقط یک بار داری. زمان پنهان است و با حرکت‌ها از نو شروع نمی‌شود.</p>
    <p>با زنگ پایان، همه جز صاحب نوبت یک امتیاز می‌گیرند. او دور بعد را شروع می‌کند. بیشترین امتیاز برنده است و تساوی برندهٔ مشترک دارد.</p>`);
}
function home() {
  stage.innerHTML = `<section class="hero">
    <div class="intro">
      <span class="count">${icon('users')} ۳ تا ۱۲ نفر</span>
      <h1>بمب ساعتی</h1>
      <p>یه کلمه بگو و قبل از زنگ، پاس بده!</p>
      <div class="actions">
        ${button('create',icon('tv')+'ساخت میز تلویزیون')}
        ${button('joinPage',icon('phone')+'ورود با کد میز','secondary')}
      </div>
    </div>
    <div class="art">${clock}</div>
  </section>`;
}
function joinPage(code = '') {
  stage.innerHTML = `<form id="join" class="paper narrow">
    ${clock}<h2>ورود به میز</h2>
    <label>کد ۸ رقمی میز<input dir="ltr" name="code" inputmode="numeric" autocomplete="off" maxlength="12" value="${escapeHTML(code)}" placeholder="− − − − − − − −" required></label>
    <label>نام تو<input name="name" maxlength="16" placeholder="اسمت رو بنویس" autocomplete="nickname" required></label>
    <button class="primary">ورود به بازی ${icon('pass')}</button>
    ${button('home','بازگشت','plain','type="button"')}
  </form>`;
}
function avatar(p) {
  return `<span class="face c${p.id%6}" aria-hidden="true">${escapeHTML(Array.from(p.name)[0])}</span>`;
}
function roster(s, ranking=false) {
  const list = [...s.players];
  if (ranking) list.sort((a,b) => b.score - a.score);
  return `<div class="roster">${list.map(p => `
    <div class="person ${p.id===s.current ? 'active' : ''}">
      ${avatar(p)}<b dir="auto">${escapeHTML(p.name)}</b>${p.id===s.me ? '<small>تو</small>' : ''}
      ${s.phase === 'lobby' ? s.host ? button('remove',icon('close'),'remove',`data-id="${p.id}" aria-label="حذف ${escapeHTML(p.name)}"`) : '' : `<strong>${fa(p.score)}</strong>`}
    </div>`).join('')}</div>`;
}
function lobby(s) {
  const n = s.players.length;
  const list = `<div class="row"><h2>بازیکن‌ها</h2><b>${fa(n)} از ۱۲</b></div>
    ${n ? roster(s) : '<div class="empty">منتظر اولین بازیکن…</div>'}`;
  if (!s.host) return `<section class="paper narrow">
    <h2>${escapeHTML(s.players.find(p => p.id===s.me).name)}، خوش اومدی!</h2>
    <p>منتظر شروع بازی از روی تلویزیون باش.</p>${list}
    ${button('leave','خروج از میز','plain')}</section>`;
  const qr = qrcode(0,'M');
  qr.addData(s.url);
  qr.make();
  return `<section class="lobby">
    <aside class="paper qr">
      <h2>با گوشی اسکن کن</h2>
      ${qr.createSvgTag({scalable:true,title:'کد ورود به میز'})}
      <div>یا کد میز را وارد کن</div>
      <strong dir="ltr">${fa(s.code)}</strong>
      <a dir="ltr" href="${escapeHTML(s.url)}" target="_blank" rel="noopener">${escapeHTML(s.url)}</a>
    </aside>
    <div class="players">${list}
      <div class="row settings"><b>تعداد دور</b><div>${[3,5,7].map(n => button('rounds',fa(n),'small',`data-id="${n}" aria-pressed="${rounds===n}"`)).join('')}</div></div>
      ${button('start',n<3 ? `${fa(3-n)} نفر دیگر لازم است` : 'شروع بازی '+icon('pass'),'primary',n<3 ? 'disabled' : '')}
      ${button('exit','بستن میز','plain')}
    </div></section>`;
}
function roundLabel(s) {
  return `<div class="row status"><b>دور ${fa(s.round)} از ${fa(s.rounds)}</b><span>${fa(s.passes)} پاس</span></div>`;
}
function playing(s) {
  const index = s.players.findIndex(p => p.id === s.current);
  const current = escapeHTML(s.players[index].name);
  const next = escapeHTML(s.players[(index+s.direction+s.players.length)%s.players.length].name);
  const mine = s.me === s.current;
  const powers = [['reverse','تغییر جهت'],['swap','تعویض موضوع'],['send','انتقال ویژه']];
  const topic = `<div class="topic">${escapeHTML(s.topic)}</div>`;
  if (s.host) return `<section class="table">
    ${roundLabel(s)}
    <div class="live"><div><div>موضوع</div>${topic}
      <h2>نوبت <bdi>${current}</bdi></h2>
      <p>بعدی <bdi>${next}</bdi> ・ ${s.direction===1?'جهت عادی':'جهت برعکس'}</p>
      <div class="last">${escapeHTML(s.last || 'یک جواب تازه با صدای بلند بگو!')}</div></div>${clock}</div>
    ${roster(s)}${button('abort','پایان بازی','plain')}</section>`;
  return `<section class="controller narrow ${mine?'mine':''}">
    ${roundLabel(s)}
    <div class="turn" role="status">${mine?'نوبت توئه!':`نوبت <bdi>${current}</bdi>`}</div>
    ${topic}
    ${mine ? `<p>جوابت رو بلند بگو و پاس بده.</p>
      ${button('pass',`پاس به <bdi>${next}</bdi> ${icon('pass')}`)}
      <div class="powers">${powers.map(([action,label]) => button(action,icon(action)+label,'secondary',s.powers[action]?'':'disabled')).join('')}</div>
      <small>هر حرکت ویژه، یک بار در هر دور</small>` :
      `${clock}<h3>${s.me === s.players[(index+s.direction+s.players.length)%s.players.length].id ? 'بعدی تویی، آماده باش!' : `بعدی <bdi>${next}</bdi>`}</h3>
      <p>${escapeHTML(s.last)}</p>`}
  </section>`;
}
function result(s) {
  const final = s.phase === 'final';
  const loser = escapeHTML(s.players.find(p => p.id===s.current).name);
  const best = Math.max(...s.players.map(p => p.score));
  const winners = s.players.filter(p => p.score === best);
  return `<section class="result ${s.host?'':'narrow'}">
    ${roundLabel(s)}
    <h2>${final ? winners.length>1 ? 'برنده‌های مشترک' : 'برندهٔ بازی' : 'وقت تموم شد!'}</h2>
    <div class="topic">${final ? winners.map(p => `<bdi>${escapeHTML(p.name)}</bdi>`).join(' و ') : loser}</div>
    <p>همه به‌جز <bdi>${loser}</bdi> یک امتیاز گرفتند.</p>
    ${roster(s,true)}
    ${s.host ? final ? button('reset','بازی دوباره '+icon('reverse')) :
      button('next','شروع دور بعد '+icon('pass')) + button('abort','پایان بازی','plain') :
      '<p>منتظر میز تلویزیون باش.</p>'}
  </section>`;
}

function render(s) {
  if (state && s.version <= state.version) return;
  const previous = state;
  state = s;
  if (modal.open && modal.className === 'target') modal.close();
  if (s.phase === 'playing' && previous?.phase !== 'playing') modal.close();
  stage.innerHTML = s.phase === 'lobby' ? lobby(s) : s.phase === 'playing' ? playing(s) : result(s);
  if (s.phase === 'playing' && (s.host || s.me===s.current)) tone([490,735],.08);
  if (previous?.phase === 'playing' && ['final','break'].includes(s.phase)) {
    modal.close();
    tone([880,554,880,554,294,147],.115);
    const fx = document.createElement('div');
    fx.className = 'burst';
    fx.innerHTML = '<strong>دینگ!</strong>';
    document.body.append(fx);
    setTimeout(() => fx.remove(),1350);
  }
}
async function api(action, fields={}, signal) {
  const headers = {'Content-Type':'application/json'};
  if (session) headers.Authorization = session.token;
  const response = await fetch('/api',{ method:'POST', headers, signal,
    body:JSON.stringify({ action, code:session?.code, ...fields }) });
  const result = await response.json();
  if (!response.ok) throw Object.assign(new Error(result.error),{status:response.status});
  return result;
}
function clearSession() {
  watching?.abort();
  watching = null;
  sessionStorage.removeItem('bomb');
  history.replaceState(null,'','/');
  session = state = null;
  $('#signal').hidden = true;
  modal.close();
  home();
}
async function watch() {
  watching?.abort();
  const controller = new AbortController();
  watching = controller;
  while (!controller.signal.aborted) {
    const timeout = setTimeout(() => controller.abort(),19000);
    try {
      const result = await api('state',{version:state?.version},controller.signal);
      if (watching !== controller) return;
      $('#signal').hidden = true;
      render(result.state);
    } catch (e) {
      if (watching !== controller || !session) return;
      if ([403,404].includes(e.status)) {
        clearSession();
        notify(e.message);
        return;
      }
      $('#signal').hidden = false;
      await new Promise(resolve => setTimeout(resolve,1300));
      if (controller.signal.aborted && watching===controller && session) return watch();
    } finally { clearTimeout(timeout); }
  }
}
async function move(action, fields={}) {
  if (busy) return;
  busy = true;
  const leaving = action === 'leave' || action === 'closeRoom';
  if (leaving) {
    watching?.abort();
    watching = null;
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(),9000);
  const old = session;
  try {
    const result = await api(action,{version:state?.version,...fields},controller.signal);
    if (session !== old) return;
    if (leaving) return clearSession();
    if (result.token) {
      session = { code:result.state.code, token:result.token, host:result.state.host };
      sessionStorage.setItem('bomb',JSON.stringify(session));
      history.replaceState(null,'',session.host ? '/' : '/?room='+session.code);
    }
    render(result.state);
    if (result.token) watch();
  } catch (e) {
    notify(e.status ? e.message : 'ارتباط برقرار نشد. دوباره امتحان کن.');
    if (session) watch();
  } finally { clearTimeout(timeout); busy = false; }
}
document.addEventListener('submit', event => {
  event.preventDefault();
  const form = new FormData(event.target);
  const code = digits(form.get('code'));
  if (!/^\d{8}$/.test(code)) return notify('کد میز باید ۸ رقم باشد.');
  move('join',{code,name:form.get('name')});
});
document.addEventListener('click', event => {
  const buttonEl = event.target.closest('button');
  if (!buttonEl) return;
  const action = buttonEl.dataset.do;
  if (window.AudioContext) {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') audio.resume();
  }
  if (action === 'sound') {
    sound = !sound;
    localStorage.setItem('bomb-sound',sound?'on':'off');
    soundIcon();
  }
  tone([580],.055);
  const target = Number(buttonEl.dataset.id);
  switch (action) {
    case undefined: case 'sound': return;
    case 'rules': return rules();
    case 'close': return modal.close();
    case 'joinPage': return joinPage();
    case 'home': return clearSession();
    case 'confirmExit': modal.close(); return move('closeRoom');
    case 'rounds':
      rounds = target;
      document.querySelectorAll('.settings button').forEach(el => el.setAttribute('aria-pressed', Number(el.dataset.id)===rounds));
      return;
    case 'send':
      return dialog('به کی پاس می‌دی؟',`<div class="targets">${state.players.filter(p => p.id!==state.me).map(p =>
        button('choose',escapeHTML(p.name),'secondary',`data-id="${p.id}"`)).join('')}</div>`,'target');
    case 'choose': modal.close(); return move('send',{target});
    case 'exit': case 'abort':
      return dialog(action==='exit'?'میز را می‌بندی؟':'به میز برمی‌گردی؟',
        (action==='exit'?'<p>همهٔ بازیکن‌ها از میز خارج می‌شوند.</p>':'<p>بازی تمام می‌شود و امتیازها پاک می‌شوند.</p>')+
        button(action==='exit'?'confirmExit':'reset','تأیید')+button('close','ادامه','plain'));
    case 'remove':
      return dialog('حذف بازیکن',`<p>${escapeHTML(state.players.find(p=>p.id===target).name)} از میز حذف شود؟</p>`+
        button('kick','حذف','primary',`data-id="${target}"`));
    case 'kick': modal.close(); return move('remove',{target});
    case 'reset': modal.close(); return move('reset');
    case 'start': return move('start',{rounds});
    default: return move(action);
  }
});
soundIcon();
const requested = new URLSearchParams(location.search).get('room');
const saved = JSON.parse(sessionStorage.getItem('bomb') || 'null');
if (saved && (requested===saved.code && !saved.host || requested===null && saved.host)) {
  session = saved;
  stage.textContent = 'در حال اتصال به میز…';
  watch();
} else if (requested !== null) joinPage(digits(requested));
else home();
document.addEventListener('visibilitychange',() => {
  if (!document.hidden && session) watch();
});
