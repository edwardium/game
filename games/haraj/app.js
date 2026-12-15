'use strict';
const app = document.querySelector('#app');
const notice = document.querySelector('#notice');
const query = new URLSearchParams(location.search);
const fa = n => Number(n).toLocaleString('fa-IR');
const digits = s => String(s).replace(/[۰-۹٠-٩]/g, c => String(c.charCodeAt(0) & 15));
const icon = name => `<svg aria-hidden="true"><use href="#${name}"/></svg>`;
const button = (action, label, cls='primary', extra='') =>
  `<button type="button" class="${cls}" data-do="${action}" ${extra}>${label}</button>`;
const art = '<img class="case" src="/case.svg" alt="چمدان چرمی، ساعت جیبی و سکه‌های طلا">';
const home = '<a class="back" href="/">بازگشت به خانه</a>';
const hostTab = query.has('table');
let code = digits(query.get('table') || query.get('room') || '');
let token, state, pending = false, polling, errorTimer;
let rounds = 5, amount = 0, signature, deadline = 0, showClue = false;
function notify(msg) {
  notice.textContent = msg;
  notice.hidden = false;
  clearTimeout(errorTimer);
  errorTimer = setTimeout(()=>notice.hidden=true, 3500);
}
function landing() {
  app.innerHTML = `<section class="hero">
    <div class="intro">
      <h1>حراج‌باشی</h1>
      <p>یک چمدان مُهروموم‌شده، چند سرنخ و یک فرصت برای بلوف. عتیقه را چند می‌خری؟</p>
      <div class="actions">
        ${button('create', icon('tv')+'ساخت میز تلویزیون')}
        ${button('enter', icon('phone')+'ورود با کد میز','outline')}
      </div>
      <div class="meta">${icon('people')} ۳ تا ۱۲ بازیکن <i></i> یک گوشی برای هر نفر</div>
    </div>${art}</section>`;
}
function entrance(withCode) {
  app.innerHTML = `<section class="panel center enter">
    ${art}<h2>${withCode?'به میز بپیوند':'ورود با کد میز'}</h2>
    <form id="${withCode?'join':'code'}">
      ${withCode?`<p>کد میز <b dir="ltr">${code}</b></p>
      <label>نام تو<input name="name" required autocomplete="nickname" maxlength="18" placeholder="نام بازیکن"></label>`:
      `<label>کد ۱۰ رقمی روی تلویزیون<input name="code" dir="ltr" inputmode="numeric" required autocomplete="off" placeholder="۱۲۳۴۵۶۷۸۹۰"></label>`}
      <button class="primary">${withCode?'ورود به حراج':'ادامه'}</button>
    </form>${home}</section>`;
}
function saveSession(host) {
  try {
    (host ? sessionStorage : localStorage).setItem('haraj-'+code, token);
  } catch { notify('ذخیرهٔ ورود ممکن نیست. صفحه را نبند.'); }
}
async function request(action, params={}) {
  if (pending) return;
  if (action !== 'state') {
    pending = true;
    polling?.abort();
  }
  const ctrl = new AbortController();
  if (action === 'state') polling = ctrl;
  const timeout = setTimeout(()=>ctrl.abort('timeout'), 7000);
  try {
    const response = await fetch('/api', {
      method:'POST', headers:{'Content-Type':'application/json', ...(token?{Authorization:token}:{})},
      body:JSON.stringify({action,code,stage:state?.stage,...params}), signal:ctrl.signal
    });
    const data = await response.json();
    if (ctrl.signal.aborted) return;
    if (!response.ok) {
      if ([401,404].includes(response.status) && token) {
        token = null;
        if (state?.host || hostTab || response.status===404) landing();
        else entrance(true);
        state = null;
        signature = null;
      }
      notify(data.error);
      return;
    }
    if (data.token) {
      code = data.code;
      token = data.token;
      delete data.token;
      saveSession(data.host);
      history.replaceState(null,'','/?'+(data.host?'table':'room')+'='+code);
    }
    render(data);
  } catch (e) {
    if (ctrl.signal.aborted && ctrl.signal.reason !== 'timeout') return;
    if (!(e instanceof TypeError) && !ctrl.signal.aborted) console.error(e);
    notify(token?'ارتباط قطع شد. در حال اتصال دوباره…':'ارتباط برقرار نشد. دوباره تلاش کن.');
  } finally {
    clearTimeout(timeout);
    if (action !== 'state') pending = false;
    else if (polling === ctrl) polling = null;
  }
}
function roster(s) {
  return `<ul class="roster">${s.players.map((p,i)=>`<li>
    <span class="avatar">${fa(i+1)}</span>
    <div><bdi>${p.name}</bdi>${s.phase==='lobby'?'':`<small>${fa(p.cash)} نقد · ${fa(p.wealth)} ثروت</small>`}</div>
    <div class="status">
    ${!p.online?'<small>قطع</small>':''}
    ${s.phase==='lobby' && s.host ? button('remove','×','plain',`data-id="${p.id}" aria-label="حذف ${p.name}"`):''}
    ${s.phase==='talk' && p.claim ? `<small>«${p.claim}»</small>`:''}
    ${s.phase==='bid' ? p.ready?'✓ ثبت شد':'…':''}
    </div></li>`).join('')}</ul>`;
}
function lobby(s) {
  const count = s.players.length;
  const status = `<h2>خریداران <span class="count">${fa(count)} از ۱۲</span></h2>
    ${count ? roster(s) : '<p>هنوز کسی وارد نشده است.</p>'}`;
  if (!s.host) return `<section class="panel center">
    <h2>خوش آمدی، <bdi>${s.players.find(p=>p.id===s.me).name}</bdi></h2>
    <p>وارد میز <b dir="ltr">${code}</b> شدی. منتظر شروع حراج باش.</p>${status}</section>`;
  return `<section class="split">
    <div class="panel center invitation">
      <h2>ورود به حراج‌باشی</h2>
      <p>با گوشی به همین شبکه وصل شوید و کد را اسکن کنید.</p>
      <div id="qr"></div>
      <div class="code" dir="ltr">${code}</div>
      <div id="url" dir="ltr"></div>
    </div>
    <div class="desk">${status}
      <div class="choices" aria-label="تعداد دورها">${[5,7,9].map(n=>button('rounds',fa(n)+' دور','option',`data-n="${n}" aria-pressed="${n===rounds}"`)).join('')}</div>
      ${button('start',count<3?fa(3-count)+' نفر دیگر لازم است':icon('hammer')+'شروع حراج','primary',count<3?'disabled':'')}
    </div></section>`;
}
function board(s) {
  const final = s.phase==='final';
  const list = [...s.players].sort((a,b)=>final ? b.wealth-a.wealth : (b.bid||0)-(a.bid||0));
  return `<table><thead><tr><th>خریدار</th><th>${final?'عتیقه‌ها':'پیشنهاد'}</th><th>نقد</th><th>ثروت</th></tr></thead>
  <tbody>${list.map(p=>{
    const rank = list.findIndex(x=>x.wealth===p.wealth)+1;
    const winner = final ? rank===1 : p.id===s.result.winner;
    return `<tr class="${winner?'win':''}"><td>${final?fa(rank)+'٫ ':''}<bdi>${p.name}</bdi>${p.id===s.me?' (تو)':''}</td>
      <td>${final?fa(p.collection):p.bid===null?'بی‌پاسخ':p.bid===0?'انصراف':fa(p.bid)}</td>
      <td>${fa(p.cash)}</td><td>${fa(p.wealth)}</td></tr>`;
  }).join('')}</tbody></table>`;
}
// Engravings follow the server catalogue order. Only the reveal carries an index.
const engravings = [
  'M44 21v-6a6 6 0 1 1 12 0v6 M50 23a34 34 0 1 1 0 68 34 34 0 1 1 0-68 M50 30a27 27 0 1 1 0 54 27 27 0 1 1 0-54 M50 34v5m0 36v5M27 57h4m38 0h4M37 47l13 10 16-14',
  'M50 11a39 39 0 1 1 0 78 39 39 0 1 1 0-78 M50 16v8m0 52v8M16 50h8m52 0h8M71 29 56 56 29 71 44 44Z M44 44l12 12M29 29l8 8m26 26 8 8',
  'M12 32h19l6-11h26l6 11h19v49H12Z M12 42h20m36 0h20M50 35a20 20 0 1 1 0 40 20 20 0 1 1 0-40 M50 42a13 13 0 1 1 0 26 13 13 0 1 1 0-26 M20 26h7M76 50h5',
  'M15 19Q9 60 50 68 91 60 85 19 M50 68Q30 85 50 92 70 85 50 68 M15 19Q50 2 85 19 M24 26Q50 76 76 26 M23 29l-7 6m14 4-9 10m18-1-6 12m17-8v13m11-17 6 12m3-21 9 10m-3-23 8 9',
  'M17 69h65v17H17Z M23 69v-7h53v7 M69 58q24-9 10-28L64 45q9 7 0 10H43 M79 30Q51 40 32 10L12 42Q37 36 64 45Z M32 10Q33 40 12 42 M24 78h5m41 0h5',
  'M22 17h56v66H22Z M29 24h42v52H29Z M50 30l15 20-15 20-15-20Z M50 43l6 7-6 7-6-7Z M25 11v6m10-6v6m10-6v6m10-6v6m10-6v6m10-6v6M25 83v6m10-6v6m10-6v6m10-6v6m10-6v6m10-6v6',
  'M12 60Q9 53 18 51L65 26Q74 22 80 29L89 43Q92 50 83 54L34 79Q27 83 21 76Z M16 65l64-34 M22 74l62-33 M26 55l5 8M66 35l4 7 M35 55l21-11',
  'M31 12H69Q50 28 70 43C98 68 63 77 69 88H31C37 77 2 68 30 43Q50 28 31 12Z M36 32H64 M25 49Q50 39 75 49M29 73Q50 80 71 73M50 48l10 12-10 11-10-11Z M28 59h6m32 0h6',
  'M21 15h58v70H21Z M29 24h42v52H29Z M36 58l12-16 8 9 6-7 9 13M37 66h26 M61 31a5 5 0 1 1 0 10 5 5 0 1 1 0-10 M32 11v7m12-7v7m12-7v7m12-7v7M32 82v7m12-7v7m12-7v7m12-7v7',
  'M45 18a6 6 0 1 1 10 0 M50 18a36 36 0 1 1 0 72 36 36 0 1 1 0-72 M50 26a28 28 0 1 1 0 56 28 28 0 1 1 0-56 M50 26v56M22 54h56M20 74l60-40 M35 55a15 15 0 1 0 30 0 15 15 0 1 0-30 0',
  'M10 23l25-8 30 8 25-8v62l-25 8-30-8-25 8Z M35 15v62m30-54v62 M17 35l13-8 20 12-4 9-17 5-9-8Z M52 59l13-13 12 10-8 11-12 3Z',
  'M23 45h46Q82 63 62 77H31Q12 63 23 45Z M23 46Q3 35 10 57L24 69 M71 51Q81 51 84 39H94Q85 61 72 65 M23 45Q45 21 69 45 M46 31v-9M41 21h10 M30 83h33 M25 56Q47 67 69 56'
];
function antique(index) {
  return `<svg class="antique" viewBox="0 0 128 128" aria-hidden="true">
    <circle cx="64" cy="64" r="61" stroke-dasharray="1 5"/>
    <circle cx="64" cy="64" r="56" fill="#073337"/>
    <path transform="translate(14 14)" d="${engravings[index]}" stroke-width="3.2"/>
  </svg>`;
}
function summary(s) {
  if (s.phase==='final') {
    const max = Math.max(...s.players.map(p=>p.wealth));
    const winners = s.players.filter(p=>p.wealth===max);
    return `<section class="results center"><h2>رتبه‌بندی نهایی</h2>
      <h3>${winners.map(p=>'<bdi>'+p.name+'</bdi>').join(' و ')} با ${fa(max)} سکه ${winners.length>1?'برنده شدند':'برنده شد'}!</h3>
      ${board(s)}${s.host?button('again','بازی دوباره'): '<p>میزبان می‌تواند بازی تازه‌ای با همین جمع بسازد.</p>'}</section>`;
  }
  const {winner,price,item,value,tied} = s.result;
  const buyer = s.players.find(p=>p.id===winner);
  const delta = value-price;
  return `<section class="split">
    <div class="center reveal">
      ${antique(s.result.art)}<h2>${item}</h2><h3>ارزش واقعی ${fa(value)} سکه</h3>
      <p>${buyer?`${tied?'برندهٔ قرعه، ':''}<bdi>${buyer.name}</bdi> با ${fa(price)} سکه خرید.<br>
      ${delta===0?'سر به سر':fa(Math.abs(delta))+' سکه '+(delta<0?'زیان':'سود')}`:'هیچ‌کس پیشنهاد مثبت نداد. چمدان فروش نرفت.'}</p>
      ${s.host?button('next',s.round===s.rounds?'رتبه‌بندی نهایی':'چمدان بعدی'):''}
    </div><div>${board(s)}</div></section>`;
}
function controls(s) {
  const p = s.players.find(x=>x.id===s.me);
  return `<section class="panel center private">
    <div class="balance"><bdi>${p.name}</bdi><span>${fa(p.cash)} سکهٔ نقد</span></div>
    <h2>${s.title}</h2>
    ${button('clue',showClue?s.clue:'نمایش سرنخ خصوصی','clue',`aria-pressed="${showClue}"`)}
    ${s.phase==='talk'?`<p>چه ادعایی می‌کنی؟ می‌توانی بلوف بزنی.</p>
      <div class="claims">${s.claims.map((c,i)=>button('claim',c,'option',`data-i="${i}" aria-pressed="${p.claim===c}"`)).join('')}</div>
      <small>${p.claim?'ادعایت روی میز نمایش داده می‌شود.':'ادعا روی تلویزیون دیده می‌شود.'} منتظر شروع پیشنهادها باش.</small>`:
      s.bid!==null?`<h3>${s.bid?'پیشنهاد تو ثبت شد.':p.cash?'از این حراج انصراف دادی.':'سکهٔ نقد نداری.'}</h3>
        <p>منتظر رونمایی عتیقه باش.</p>`:
      `<label for="amount">پیشنهاد مخفی</label>
      <div class="stepper" dir="ltr">${button('less','−','outline')}<output id="amount">${fa(amount)}</output>${button('more','+','outline')}</div>
      <input id="slider" type="range" dir="ltr" min="0" max="${p.cash}" value="${amount}" aria-label="مبلغ پیشنهاد">
      ${button('bid','ثبت قطعی '+fa(amount)+' سکه','primary',amount===0?'disabled':'')}${button('pass','انصراف از این دور','plain')}
      <small>بعد از ثبت، پیشنهاد قابل تغییر نیست.</small>`}
    </section>`;
}
function live(s) {
  if (!s.host) return controls(s);
  const talk = s.phase==='talk';
  return `<section class="split">
    <div class="center lot">${art}<h2>${s.title}</h2><p>${s.detail}</p>
      ${talk?button('open',icon('hammer')+'شروع پیشنهادها · ۴۵ ثانیه'):`<h3>${fa(s.players.filter(x=>x.ready).length)} از ${fa(s.players.length)} پیشنهاد ثبت شد</h3>`}</div>
    <div><h2>${talk?'گفت‌وگو و بلوف':'پیشنهادهای مخفی'}</h2>
    <p>${talk?'سرنخ‌ها روی گوشی است. به کدام ادعا اعتماد می‌کنید؟':'روی گوشی قیمت بدهید. سکوت یعنی انصراف.'}</p>
    ${roster(s)}</div></section>`;
}

function clock() {
  const el = document.getElementById('clock');
  if (el) {
    const seconds = Math.max(0, Math.ceil((deadline-Date.now())/1000));
    el.textContent = fa(seconds)+' ثانیه';
    el.classList.toggle('urgent', seconds<=10);
  }
}
function render(s) {
  const changed = s.stage !== state?.stage || s.code !== state?.code;
  if (changed) {
    showClue = false;
    amount = Math.min(10,s.players.find(x=>x.id===s.me)?.cash ?? 0);
    if (!state || s.code !== state.code) rounds = s.rounds;
  }
  state = s;
  if (s.phase==='bid') deadline = Date.now()+s.remaining;
  // Do not replace active slider or other inputs on a routine refresh.
  const key = JSON.stringify(!s.host && ['talk','bid'].includes(s.phase)
    ? [s.stage,s.code,s.bid,s.players.find(x=>x.id===s.me).claim,showClue]
    : [{...s,remaining:undefined},rounds]);
  if (signature===key) return;
  const phase = s.phase;
  const strip = ['talk','bid','reveal'].includes(phase) ?
    `<div class="strip"><span>دور ${fa(s.round)} از ${fa(s.rounds)}</span>
    ${phase==='bid'?'<strong id="clock"></strong>':phase==='talk'?'گفت‌وگو':'رونمایی'}</div>`:'';
  app.innerHTML = strip + (phase==='lobby'?lobby(s):['final','reveal'].includes(phase)?summary(s):live(s));
  if (s.host && phase==='lobby') {
    document.getElementById('url').textContent = s.url;
    const qr = qrcode(0,'M');
    qr.addData(s.url);
    qr.make();
    document.getElementById('qr').innerHTML = qr.createSvgTag(5,20);
  }
  clock();
  signature = key;
  if (changed) window.scrollTo(0,0);
}
function setAmount(value) {
  const slider = document.getElementById('slider');
  amount = Math.min(Number(slider.max),Math.max(0,value));
  slider.value = amount;
  document.getElementById('amount').textContent = fa(amount);
  const submit = document.querySelector('[data-do="bid"]');
  submit.disabled = amount===0;
  submit.textContent = 'ثبت قطعی '+fa(amount)+' سکه';
}
app.addEventListener('input',e=>{
  if (e.target.id==='slider') setAmount(Number(e.target.value));
});
app.addEventListener('submit',e=>{
  e.preventDefault();
  const data = new FormData(e.target);
  if (e.target.id==='join') return request('join',{name:data.get('name')});
  const input = digits(data.get('code')).replace(/[\s-]/g,'');
  if (!/^\d{10}$/.test(input)) return notify('کد میز باید ۱۰ رقم باشد.');
  location.assign('/?room='+input);
});
document.addEventListener('click',async e=>{
  const btn = e.target.closest('button[data-do]');
  if (!btn) return;
  const d = btn.dataset;
  switch(d.do) {
    case 'rules': return document.getElementById('rules').showModal();
    case 'screen':
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await document.documentElement.requestFullscreen();
      } catch {notify('تمام‌صفحه در این مرورگر در دسترس نیست.');}
      return;
    case 'enter': return entrance(false);
    case 'rounds': rounds = Number(d.n); return render(state);
    case 'start': return request('start',{rounds});
    case 'remove':
      if (confirm('این بازیکن از میز خارج شود؟')) request('remove',{id:d.id});
      return;
    case 'claim': return request('claim',{index:Number(d.i)});
    case 'clue': showClue=!showClue; return render(state);
    case 'less': return setAmount(amount-1);
    case 'more': return setAmount(amount+1);
    case 'pass': return request('bid',{amount:0});
    case 'bid': return request('bid',{amount});
    default: return request(d.do);
  }
});
if (!document.fullscreenEnabled) document.getElementById('screen').hidden=true;
if (/^\d{10}$/.test(code)) {
  try {token=(hostTab?sessionStorage:localStorage).getItem('haraj-'+code);} catch {}
  if (token) {
    app.innerHTML='<p class="center">در حال اتصال به میز…</p>';
    request('state');
  } else if (hostTab) landing();
  else entrance(true);
} else if (query.has('room')) entrance(false);
else landing();
setInterval(()=>{if (token && !polling && !pending) request('state');},900);
setInterval(clock,200);
