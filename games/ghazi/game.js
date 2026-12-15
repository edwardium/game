const $ = s=>document.querySelector(s);
const app=$('#app'), modal=$('#modal');
const icon=id=>`<svg aria-hidden="true"><use href="#${id}"/></svg>`;
const num=n=>String(n).replace(/[0-9]/g,x=>'۰۱۲۳۴۵۶۷۸۹'[x]);
const digits=s=>s.replace(/[۰-۹٠-٩]/g,x=>x.charCodeAt(0)&15);
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const button=(a,title,style='',attrs='')=>`<button data-do="${a}" class="${style}" ${attrs}>${title}</button>`;
const options=(list,value)=>list.map(([id,text])=>`<option value="${id}" ${String(value)===String(id)?'selected':''}>${esc(text)}</option>`).join('');
const art='<img class="court" src="/court.svg" alt="">';
const query=new URLSearchParams(location.search);
const tv=query.has('table');
let code=digits(query.get(tv?'table':'room')||'');
const storage=tv?sessionStorage:localStorage;
let token=code && storage.getItem('ghazi-'+code);
let state,lastView='',busy=false,request=0,expiry=0,rounds='all',ip='',qrCache={},errorTimer;
let concealed=false;
function error(message) {
  clearTimeout(errorTimer);
  const el=$('#error');
  el.textContent=message;
  el.hidden=!message;
  if(message) errorTimer=setTimeout(()=>el.hidden=true,5000);
}
function header(title='دورهمی') {
  $('#brand').innerHTML=icon('scale')+title;
  $('[data-do=expand]').hidden=!document.fullscreenEnabled;
}
function home(join=false) {
  header();
  app.className='home';
  app.innerHTML=`<section class="intro">
    ${join?`<form id="join">
      <h2>ورود به دادگاه</h2>
      <label>کد چهاررقمی میز<input dir="ltr" id="code" inputmode="numeric" pattern="[0-9۰-۹٠-٩]{4}" maxlength="4" placeholder="ــــ" required value="${/^\d{4}$/.test(code)?code:''}"></label>
      <label>نامت در بازی<input id="name" maxlength="18" placeholder="اسم یا لقب" autocomplete="nickname" required></label>
      <button>${icon('phone')} ورود به میز</button>
    </form>${button('home',icon('back')+' بازگشت','plain')}`:`
      <div class="ornament">${icon('scale')}</div>
      <h1>قاضی‌باشی</h1>
      <p>دادگاه شروع شد! کی می‌تونه با یه دفاع خنده‌دار، خودش رو تبرئه کنه؟</p>
      <div class="meta">${icon('people')} ۴ تا ۱۲ نفر <i></i> بداهه‌گویی و رأی مخفی</div>
      <div class="actions">
        ${button('create',icon('tv')+' ساخت میز تلویزیون')}
        ${button('enter',icon('phone')+' ورود با کد میز','outline')}
      </div>`}
  </section>${art}`;
  if(join) $(/^\d{4}$/.test(code)?'#name':'#code').focus();
}
function help() {
  modal.innerHTML=`<h2>قانون دادگاه</h2>
  <p>یک میز روی تلویزیون بسازید. هر نفر با گوشی خودش QR را اسکن کند یا با کد وارد شود. همه در یک جمع بازی می‌کنید و بلند حرف می‌زنید.</p>
  <h3>پرونده را بازی کنید</h3>
  <p>نقش و مأموریت را یواشکی بخوانید. قاضی جلسه را باز می‌کند، شاهد شهادت می‌دهد، هیئت منصفه سؤال می‌پرسد و در پایان متهم و وکیل دفاع می‌کنند. هر نفر روی گوشی نوبتش را تمام کند. زمان پیشنهادی است.</p>
  <h3>رأی و حکم</h3>
  <p>به‌جز متهم همه به اتهام رأی می‌دهند. اکثریت تعیین‌کننده است و در تساوی، رأی قاضی ملاک است. قاضی از بین سه حکم یکی را می‌خواند.</p>
  <h3>چطور برنده شویم؟</h3>
  <p>هرکس اجرای مأموریت یک نفر دیگر را بررسی می‌کند. تأیید مأموریت ۲ امتیاز، هر رأی بهترین اجرا ۱ امتیاز و تبرئه برای متهم و وکیل هرکدام ۱ امتیاز دارد. در پایان، بالاترین امتیاز برنده است.</p>
  ${button('cancel','فهمیدم')}`;
  modal.showModal();
}
function confirmAction(a,text) {
  modal.innerHTML=`<h3>${text}</h3><div class="row">${button(a,'تأیید')}${button('cancel','انصراف','outline')}</div>`;
  modal.showModal();
}
function connect(s) {
  const local=['localhost','0.0.0.0','[::1]'].includes(location.hostname)||/^127\./.test(location.hostname);
  const ips=local?s.ips:[];
  if(!ips.includes(ip)) ip=ips[0]||'';
  const link=new URL('/?room='+s.code,location.origin);
  if(ip) link.hostname=ip;
  if(qrCache.url!==link.href) {
    const qr=qrcode(0,'M');
    qr.addData(link.href);
    qr.make();
    qrCache={url:link.href,src:qr.createDataURL(7)};
  }
  return `<aside class="paper connect">
    <strong>با دوربین گوشی اسکن کنید</strong>
    <img alt="کد ورود گوشی" src="${qrCache.src}">
    <span>یا با کد میز وارد شوید</span>
    <b class="code" dir="ltr">${num(s.code)}</b>
    <a dir="ltr" href="${esc(link.href)}" target="_blank" rel="noopener">${esc(link.href)}</a>
    ${ips.length>1?`<select aria-label="آدرس شبکه" id="ip" dir="ltr">${options(ips.map(x=>[x,x]),ip)}</select>`:''}
    ${local&&!ip?'<small>شبکه پیدا نشد. اتصال وای‌فای را بررسی کنید.</small>':''}
  </aside>`;
}
const player=(s,id)=>s.players.find(x=>x.id===id);
const nameOf=(s,id)=>esc(player(s,id).name);
function roster(s) {
  return `<div class="roster">${s.players.map(p=>`<div class="person ${p.id===s.speaker?'active':''}">
    <span><b>${esc(p.name)}</b>${!p.online?' · قطع':''}${p.role?`<small>${p.role}</small>`:''}</span>
    ${s.phase==='lobby'?s.host?button('remove','×','plain',`data-id="${p.id}" aria-label="حذف ${esc(p.name)}"`):'':p.ready?'✓':num(p.score)}
  </div>`).join('')}</div>`;
}
function lobby(s) {
  const n=s.players.length;
  const count=`<h2>حاضران دادگاه <small>${num(n)} از ۱۲</small></h2>`;
  if(!s.host) return `<div class="center">${art}<h2>${nameOf(s,s.me)}، خوش آمدی!</h2>
    <p>وقتی میز بازی را شروع کند، نقش خصوصی‌ات همین‌جا می‌آید.</p></div>
    ${count}${roster(s)}${button('leave','خروج از میز','plain')}`;
  if(Number(rounds)>n) rounds='all';
  return `<div class="lobby">
    <section>${count}
    ${n?roster(s):'<div class="empty">'+icon('people')+'منتظر ورود اولین بازیکن هستیم.</div>'}
    <p>${n<4?num(4-n)+' نفر دیگر برای شروع لازم است.':'گوشی‌ها آماده؟ نقش‌ها روی گوشی پخش می‌شوند.'}</p>
    <div class="row setup">
      <label>تعداد دور<select id="rounds">${options([['all','کامل، هر نفر یک بار قاضی'],...Array.from({length:Math.max(n-2,0)},(_,i)=>[i+2,num(i+2)+' دور'])],rounds)}</select></label>
      ${button('start','شروع دادگاه','',n<4?'disabled':'')}
    </div>${button('close','بستن میز','plain')}
    </section>${connect(s)}</div>`;
}
const hints={
  'قاضی':'اتهام را با آب‌وتاب بخوان و از شاهد بخواه حقیقت را بگوید.',
  'شاهد':'از سرنخ خودت یک خاطرهٔ عجیب بساز و شهادت بده.',
  'هیئت منصفه':'از متهم یک سؤال بپرس که جواب دادنش سخت باشد.',
  'متهم':'به سؤال‌ها جواب بده و برای خودت یک بهانهٔ قانع‌کننده بساز.',
  'وکیل':'به شهادت ایراد بگیر و از موکلت دفاع کن.'
};
const phaseTitle={brief:'تقسیم نقش‌ها',speech:'جلسهٔ رسیدگی',vote:'رأی مخفی',sentence:'صدور حکم',result:'نتیجهٔ دور',final:'پایان دادگاه'};
function file(s) {
  return `<article class="paper file"><div class="filetop">${icon('scale')} پروندهٔ ${num(s.round)} از ${num(s.total)}</div>
  <h2>${s.file[0]}</h2><p>${s.file[1]}</p></article>`;
}
function secret(s) {
  const c=s.private;
  return `<section class="secret">
    <button class="plain" data-do="hide">${icon('lock')} ${concealed?'نمایش نقش و مأموریت':'پنهان کردن کارت'}</button>
    ${concealed?'':`<h2>تو ${c.role} هستی</h2><p>${hints[c.role]}</p>
    ${c.clue?`<p><b>سرنخ تو</b> · ${c.clue}</p>`:''}
    <div class="mission"><b>مأموریت پنهان</b><br>${c.task}</div>`}
  </section>`;
}
function progress(s) {
  const done=s.players.filter(p=>p.ready).length;
  return `<div class="progress">${num(done)} از ${num(s.players.length)} نفر ${s.phase==='vote'?'رأی داده‌اند':'آماده‌اند'}</div>`;
}
function tally(s) {
  const v=s.verdict;
  return `<div class="center"><h2 class="seal ${v.convicted?'red':''}">${v.convicted?'محکوم':'تبرئه'}</h2>
    <div>${num(v.guilty)} رأی به محکومیت · ${num(v.free)} رأی به تبرئه</div>
    ${v.tie?`<small>${v.missingJudge?'تساوی بدون رأی قاضی، به نفع متهم':'تساوی با رأی قاضی شکسته شد.'}</small>`:''}</div>`;
}
function stage(s) {
  const me=player(s,s.me);
  if(s.phase==='brief') return `<h2>${s.host?'کارت‌ها روی گوشی‌هاست':me.ready?'آماده‌ای!':'نقشت را به خاطر بسپار'}</h2>
    ${progress(s)}${me&&!me.ready?button('ready','آماده‌ام'):''}`;
  if(s.phase==='speech') {
    const who=player(s,s.speaker),mine=who.id===s.me;
    return `<div class="turn"><div><small>نوبت ${num(s.turn)} از ${num(s.players.length)}</small>
      <h2>${mine?'نوبت توست':esc(who.name)} · ${who.role}</h2></div><b id="timer" dir="ltr"></b></div>
      <p>${hints[who.role]}</p>
      ${mine?`<form id="speech"><label>یک جمله برای صورت‌جلسه (اختیاری)<input id="quote" placeholder="حرف آخر..." maxlength="100"></label><button>پایان صحبت من</button></form>`:''}`;
  }
  if(s.phase==='vote') {
    if(!me||me.ready) return `<h2>${s.host?'رأی خود را روی گوشی ثبت کنید':'رأی تو ثبت شد'}</h2>${progress(s)}`;
    const c=s.private,review=c.review;
    return `<form id="vote"><h2>رأی مخفی</h2>
      ${c.role==='متهم'?'<p>متهم دربارهٔ خودش رأی نمی‌دهد.</p><input type="hidden" name="vote" value="pass">':
        choices('vote','متهم را چطور دیدی؟','guilty','مقصر','free','بی‌گناه')}
      <label>بهترین اجرا<select name="star" required><option value="">یک نفر را انتخاب کن</option>${options(s.players.filter(p=>p!==me).map(p=>[p.id,p.name+' · '+p.role]))}</select></label>
      ${choices('done',nameOf(s,review.id)+' این مأموریت را انجام داد؟<br><b>'+review.task+'</b>','yes','بله','no','خیر')}
      <button>ثبت نهایی رأی</button></form>`;
  }
  if(s.phase==='sentence') return tally(s)+(s.private?.choices?
    '<h3>قاضی، یک حکم انتخاب کن</h3>'+s.private.choices.map((x,i)=>button('rule',x,'outline',`data-index="${i}"`)).join(''):
    `<p>منتظر حکم ${esc(s.players.find(p=>p.role==='قاضی').name)} هستیم.</p>`);
}
function choices(id,label,a,x,b,y) {
  return `<fieldset><legend>${label}</legend><div class="row">
    <label><input type="radio" name="${id}" value="${a}" required> ${x}</label>
    <label><input type="radio" name="${id}" value="${b}"> ${y}</label>
  </div></fieldset>`;
}

function results(s) {
  const end=s.phase==='final';
  const list=[...s.players].sort((a,b)=>b.score-a.score);
  const winners=list.filter(p=>p.score===list[0].score).map(p=>esc(p.name)).join(' و ');
  const next=s.round===s.total?'اعلام برنده':'پروندهٔ بعدی';
  return `<div class="results">
    <section class="center">
      ${end?`${art}<h3>برندهٔ قاضی‌باشی با ${num(list[0].score)} امتیاز</h3><h2 class="winner">${winners}</h2>`:
        `${tally(s)}<h3>حکم پروندهٔ «${s.file[0]}»</h3>
        <p>${esc(list.find(p=>p.role==='متهم').name)} · ${s.ruling}</p>`}
      ${s.host?button(end?'reset':'next',end?'بازی دوباره':next):'<small>منتظر ادامهٔ بازی از روی میز باش.</small>'}
    </section>
    <section><h2>${end?'جدول نهایی':'امتیازها'}</h2>
      ${end?'':'<small>برای دیدن مأموریت و جزئیات امتیاز هر نفر، نامش را بزن.</small>'}
      ${list.map((p,i)=>`<details ${end?'class="final"':''}>
        <summary><b>${num(list.findIndex(q=>q.score===p.score)+1)}. ${esc(p.name)}</b>
        ${end?'':`<small>${p.role} · <bdi dir="ltr">+${num(p.points.gain)}</bdi></small>`}<strong>${num(p.score)}</strong></summary>
        ${end?'':`<p>${p.task}<br>مأموریت ${num(p.points.task)} · بهترین اجرا ${num(p.points.applause)} · دفاع ${num(p.points.defense)}</p>`}
      </details>`).join('')}
    </section></div>`;
}
function game(s) {
  const quotes=s.players.filter(p=>p.quote).map(p=>`<p><b>${esc(p.name)}</b> «${esc(p.quote)}»</p>`).join('');
  const notes=quotes?`<section class="notes"><h3>صورت‌جلسه</h3>${quotes}</section>`:'';
  if(s.phase==='result'||s.phase==='final') return results(s);
  if(!s.host) return `<section class="stage">${s.phase==='brief'?secret(s):''}${stage(s)}</section>
    ${s.phase==='speech'?secret(s):''}${file(s)}${notes}${roster(s)}`;
  const skip={brief:'شروع با همین جمع',speech:'رد کردن نوبت',vote:'بستن رأی‌گیری',sentence:'صدور حکم پیش‌فرض'};
  return `<div class="live"><section>${file(s)}
    <div class="stage">${stage(s)}</div>
    <div class="row">${button('skipConfirm',skip[s.phase],'outline')}${button('resetConfirm','برگشت به لابی','plain')}</div>
    </section><section><h3>${phaseTitle[s.phase]}</h3>${roster(s)}${notes}</section></div>`;
}
function clock() {
  const el=$('#timer');
  if(!el)return;
  const sec=Math.max(0,Math.ceil((expiry-Date.now())/1000));
  el.textContent=num('۰:'+String(sec).padStart(2,'0'));
  el.classList.toggle('low',sec<10);
}
function display(s,force=false) {
  const change=!state||s.version!==state.version;
  if(change) {
    if(!state||s.round!==state.round) concealed=false;
    if(modal.open) modal.close();
    window.scrollTo(0,0);
  }
  state=s;
  expiry=Date.now()+s.remaining;
  // Do not replace active forms while another phone is voting or reconnecting.
  const key=JSON.stringify({...s,remaining:undefined,
    players:s.players.map(p=>!s.host&&['vote','speech'].includes(s.phase)&&p.id!==s.me?
      {...p,online:undefined,ready:undefined}:p)});
  if(key===lastView&&!force) {clock();return;}
  lastView=key;
  header(`قاضی‌باشی <small>میز ${num(code)}${s.host?'':' · '+nameOf(s,s.me)}</small>`);
  app.className=s.host?'table':'hand';
  app.innerHTML=s.phase==='lobby'?lobby(s):game(s);
  clock();
}
async function send(action,fields={}) {
  if(busy)return;
  const id=++request;
  busy=action!=='state';
  app.classList.toggle('busy',busy);
  const controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),6000);
  try {
    const res=await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json',Authorization:token||''},
      body:JSON.stringify({action,code,version:state?.version,...fields}),signal:controller.signal});
    const data=await res.json();
    if(id!==request) return;
    if(!res.ok) {
      if((res.status===401||res.status===404)&&token) {
        storage.removeItem('ghazi-'+code);
        token='';
        state=null;
        home(!tv);
      }
      error(data.error);
      return;
    }
    if(data.token) {
      const host=action==='create';
      (host?sessionStorage:localStorage).setItem('ghazi-'+data.code,data.token);
      location.replace('/?'+(host?'table':'room')+'='+data.code);
      return;
    }
    if(action==='leave'||data.closed) {
      storage.removeItem('ghazi-'+code);
      location.replace('/');
      return;
    }
    if($('#error').dataset.offline) {error('');delete $('#error').dataset.offline;}
    display(data);
  } catch(e) {
    if(id!==request) return;
    console.error(e);
    $('#error').dataset.offline='1';
    error('اتصال به میز قطع شد. شبکه را بررسی کن.');
  } finally {
    clearTimeout(timeout);
    if(id===request) {busy=false;app.classList.remove('busy');}
  }
}
async function poll() {
  if(token&&!busy) await send('state');
  setTimeout(poll,document.hidden?3000:1000);
}
document.addEventListener('change',e=>{
  if(e.target.id==='rounds') rounds=e.target.value;
  if(e.target.id==='ip') {ip=e.target.value;display(state,true);}
});
document.addEventListener('submit',e=>{
  e.preventDefault();
  const f=e.target;
  if(f.id==='join') {
    code=digits($('#code').value);
    const saved=localStorage.getItem('ghazi-'+code);
    if(saved) {location.replace('/?room='+code);return;}
    send('join',{name:$('#name').value});
  }
  if(f.id==='speech') send('end',{quote:$('#quote').value});
  if(f.id==='vote') {
    const data=new FormData(f);
    send('vote',{star:data.get('star'),vote:data.get('vote'),done:data.get('done')==='yes'});
  }
});
let removeId;
document.addEventListener('click',e=>{
  const b=e.target.closest('button[data-do]');
  if(!b)return;
  const a=b.dataset.do;
  if(modal.open)modal.close();
  switch(a) {
    case 'expand': return document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen();
    case 'help':return help();
    case 'cancel':return;
    case 'home':location.replace('/');return;
    case 'enter':return home(true);
    case 'hide':
      concealed=!concealed;
      $('.secret').outerHTML=secret(state);
      return;
    case 'close':return confirmAction('shutdown','این میز بسته شود و همه بیرون بروند؟');
    case 'shutdown':return send('shutdown');
    case 'remove':
      removeId=b.dataset.id;
      return confirmAction('kick',nameOf(state,removeId)+' از میز خارج شود؟');
    case 'kick':return send('remove',{id:removeId});
    case 'start':return send(a,{rounds:rounds==='all'?state.players.length:Number(rounds)});
    case 'rule':return send(a,{index:Number(b.dataset.index)});
    case 'resetConfirm':return confirmAction('reset','بازی تمام شود و امتیازها پاک شوند؟');
    case 'skipConfirm':return confirmAction('skip',({
      vote:'فقط رأی‌های ثبت‌شده شمرده می‌شوند. رأی‌گیری بسته شود؟',
      speech:'بدون ثبت جمله به نوبت بعد برویم؟',
      brief:'بدون انتظار برای همه شروع کنیم؟',
      sentence:'اولین حکم به جای انتخاب قاضی صادر شود؟'
    })[state.phase]);
    default:return send(a);
  }
});
if(token) {
  header('قاضی‌باشی');
  app.textContent='در حال اتصال به میز…';
} else home(query.has('room'));
setInterval(clock,250);
poll();
