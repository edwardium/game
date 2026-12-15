'use strict';
const $ = selector => document.querySelector(selector);
const app = $('#app');
const fa = n => String(n).replace(/\d/g,d=>'۰۱۲۳۴۵۶۷۸۹'[d]);
const digits = s => s.replace(/[۰-۹٠-٩]/g,d=>d.charCodeAt(0)&15).replace(/\D/g,'');
const esc = s => String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const palette = ['#191941','#f24957','#ff8a28','#ffcd19','#16b984','#3263eb','#9149cf','#ed55a6','#ffffff'];
const icons = {
  tv:'<rect x="2" y="4" width="20" height="14" rx="3"/><path d="M8 21h8M12 18v3"/>',
  arrow:'<path d="M21 12H3m8-8-8 8 8 8"/>',
  people:'<circle cx="9" cy="8" r="4"/><path d="M2 20q0-6 7-6t7 6M16 5q6 3 0 6m2 3q4 1 4 6"/>',
  eraser:'<path d="m3 13 10-10 8 8-10 10H8l-5-5zM8 8l8 8m-5 5h10"/>',
  undo:'<path d="M4 10h10q7 0 7 9M10 4l-6 6 6 6"/>',
  redo:'<path d="M20 10H10q-7 0-7 9M14 4l6 6-6 6"/>',
  trash:'<path d="M3 6h18M9 6V3h6v3m-10 0 2 15h10l2-15M10 10v7m4-7v7"/>',
  check:'<path d="m4 12 5 5L21 5"/>'
};
const icon = name => `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`;
const params = new URLSearchParams(location.search);
const table = params.has('table');
const code = digits(params.get(table?'table':'room') || '');
const key = 'naghash:'+(table?'host:':'seat:')+code;
let token = sessionStorage.getItem(key) || '';
let state, viewKey, polling = false, busy = false, messageTimer, showTimer;
$('#help').onclick = () => $('#rules').showModal();
function ask(text) {
  const box = $('#confirm');
  $('#question').textContent = text;
  box.returnValue = '';
  box.showModal();
  return new Promise(resolve=>box.onclose=()=>resolve(box.returnValue==='yes'));
}
function notify(text) {
  const t = $('#toast');
  t.textContent=text;
  t.hidden=false;
  clearTimeout(messageTimer);
  messageTimer=setTimeout(()=>t.hidden=true,4000);
}
async function request(data) {
  const control = new AbortController();
  const timeout = setTimeout(()=>control.abort(),9000);
  try {
    const response = await fetch('/api?room='+code,{
      method:'POST',headers:{'Content-Type':'application/json',Authorization:token},
      body:JSON.stringify(data),signal:control.signal
    });
    const result = await response.json();
    if (result.error) {
      const error = new Error(result.error);
      error.game = true;
      throw error;
    }
    return result;
  } finally { clearTimeout(timeout); }
}
async function act(action, data={}, success=()=>{}) {
  if (busy) return;
  busy = true;
  app.setAttribute('inert','');
  try {
    const result = await request({action,rev:state?.rev,...data});
    success(result);
  } catch(e) {
    notify(e.game ? e.message : 'ارتباط برقرار نشد. دوباره امتحان کن.');
  } finally {
    busy=false;
    app.removeAttribute('inert');
    if(code) poll();
  }
}
async function poll() {
  if (polling || busy) return;
  polling = true;
  let result;
  try {
    result = await request({rev:state?.rev});
    $('#offline').hidden = true;
  } catch(e) {
    if (e.game) {
      $('#offline').hidden=true;
      if (!$('#missing')) app.innerHTML=`<section class="sheet small" id="missing"><h2>${esc(e.message)}</h2><a href="/">بازگشت به خانه</a></section>`;
    } else $('#offline').hidden=false;
  } finally { polling=false; }
  if (!busy && result && !result.unchanged) {
    state=result;
    render(result);
  }
}
function home() {
  app.innerHTML=`
    <div class="home">
      <section class="intro">
        <h1>نقاش‌باشی<svg viewBox="0 0 330 20" fill="none"><path d="M6 14Q155-6 322 9Q190 9 101 17" stroke="#ffdf53" stroke-width="6" stroke-linecap="round"/></svg></h1>
        <p>یه جمله بنویس، بده نفر بعد بکشه. <br>ببین آخرش چی از آب درمیاد!</p>
        <span class="count">${icon('people')} ۴ تا ۱۶ نفر</span>
      </section>
      <section class="actions">
        <button class="primary" id="create">${icon('tv')} ساخت میز روی تلویزیون</button>
        <div class="divider">یا با گوشی وارد شو</div>
        <form id="code" class="code">
          <input required inputmode="numeric" autocomplete="off" aria-label="کد هفت‌رقمی میز" placeholder="کد ۷ رقمی میز" dir="ltr">
          <button>ورود ${icon('arrow')}</button>
        </form>
      </section>
      <div class="art">
        <div class="sketch"><img src="/cat.svg" alt="گربهٔ فضانورد در کنار سیاره‌ای صورتی"></div>
        <div class="caption">گربه‌م رفته فضا!</div>
        <svg class="pencil" viewBox="0 0 240 45" fill="#ffdf53" stroke="#181943" stroke-width="4" stroke-linejoin="round">
          <path d="M3 23 43 5h187v35H43Z"/><path fill="#fff3d4" d="M3 23 43 5l7 8-6 10 6 8-7 9Z"/>
          <path d="M50 13h147M50 31h147M3 23l12-5v10Z" fill="#181943"/>
          <path d="M201 5h25q18 17 0 35h-25Z" fill="#ff8390"/><path d="M185 5h20v35h-20Z" fill="#bcf2ff"/>
        </svg>
      </div>
    </div>`;
  $('#create').onclick=()=>act('create',{},({code,token})=>{
    sessionStorage.setItem('naghash:host:'+code,token);
    location.assign('/?table='+code);
  });
  const field=$('#code input');
  field.oninput=()=>field.value=digits(field.value).slice(0,7);
  $('#code').onsubmit=e=>{
    e.preventDefault();
    if(field.value.length!==7) return notify('کد هفت‌رقمی روی تلویزیون را وارد کن.');
    location.assign('/?room='+field.value);
  };
}
function guest(s) {
  if(table) {
    app.innerHTML='<section class="sheet small"><h2>این برگه به میزبان دسترسی ندارد.</h2><a href="/">خانه</a></section>';
    return;
  }
  const available=s.phase==='lobby' && s.count<16;
  const saved=localStorage.getItem(key);
  app.innerHTML=`<section class="sheet small">
    <img class="mini" src="/cat.svg" alt="">
    <h2>میز ${fa(code)}</h2>
    ${saved?'<button class="secondary" id="recover">بازگشت به صندلی قبلی</button>':''}
    ${available?`<form id="join">
      <label for="name">با چه اسمی بازی می‌کنی؟</label>
      <input id="name" maxlength="18" autocomplete="off" placeholder="نام تو" required>
      <button class="primary">پیوستن به میز ${icon('arrow')}</button>
    </form>`:`<p>${s.phase==='lobby'?'میز پر شده است.':'بازی در جریان است. برای دست بعد منتظر بمان.'}</p>`}
    <a href="/">تغییر کد میز</a>
  </section>`;
  if(saved) $('#recover').onclick=async()=>{
    token=saved;
    sessionStorage.setItem(key,token);
    localStorage.removeItem(key);
    state=null;
    viewKey='';
    await poll();
    if(state?.guest) notify('صندلی قبلی در دسترس نیست.');
  };
  if(available) $('#join').onsubmit=e=>{
    e.preventDefault();
    act('join',{name:$('#name').value},result=>{
      token=result.token;
      sessionStorage.setItem(key,token);
      localStorage.setItem(key,token);
      state=null;
      viewKey='';
    });
  };
}
function roster(s) {
  return `<div class="roster">${s.players.map((p,i)=>`<div class="person ${p.done?'done':''}">
    <span style="background:${palette[1+i%7]}">${p.done?icon('check'):fa(i+1)}</span>
    <bdi>${esc(p.name)}</bdi>
    ${s.phase==='lobby' && s.host?`<button data-remove="${p.id}" aria-label="حذف ${esc(p.name)}">×</button>`:''}
  </div>`).join('')}</div>`;
}
function lobby(s) {
  const n=s.players.length;
  if (!s.host) {
    app.innerHTML=`<section class="sheet small"><h2>روی میز ${fa(code)} هستی!</h2>
      <p>منتظر شروع بازی از روی تلویزیون باش.</p>
      ${roster(s)}<button class="plain" id="leave">ترک میز</button></section>`;
    $('#leave').onclick=()=>act('leave',{},()=>{
      sessionStorage.removeItem(key);
      if(localStorage.getItem(key)===token) localStorage.removeItem(key);
      location.replace('/');
    });
    return;
  }
  const link=new URL(s.url);
  app.innerHTML=`<section class="lobby">
    <div class="sheet qr">
      <h2>با گوشی اسکن کن</h2>
      <div id="qr"></div><strong dir="ltr">${fa(code)}</strong>
      <a dir="ltr" href="${esc(s.url)}" target="_blank" rel="noopener">${esc(link.origin)}</a>
    </div>
    <div class="group">
      <h2>بازیکن‌ها <small>${fa(n)} از ۱۶ نفر</small></h2>
      ${n?roster(s):'<p>هنوز کسی وارد نشده. کد روی میز را با گوشی اسکن کنید.</p>'}
      <button id="start" class="primary" ${n<4?'disabled':''}>${n<4?fa(4-n)+' نفر دیگر لازم است':'شروع بازی '+icon('arrow')}</button>
    </div>
  </section>`;
  const qr=qrcode(0,'M');
  qr.addData(s.url);
  qr.make();
  $('#qr').innerHTML=qr.createSvgTag({cellSize:6,margin:24,scalable:true});
  $('#start').onclick=()=>act('start');
  app.querySelectorAll('[data-remove]').forEach(b=>b.onclick=async()=>{
    const id=b.dataset.remove;
    if(await ask('«'+s.players.find(p=>p.id===id).name+'» از میز حذف شود؟')) act('remove',{id});
  });
}
function title(step) { return !step?'جمله‌نویسی':step%2?'نقاشی':'حدس جمله'; }
function progress(s) {
  const done=s.players.filter(p=>p.done).length;
  return `<p class="progress">${fa(done)} از ${fa(s.players.length)} نفر فرستاده‌اند</p>
    <progress max="${s.players.length}" value="${done}"></progress>`;
}
function play(s,changed) {
  const stage='مرحلهٔ '+fa(s.step+1)+' از '+fa(s.players.length);
  if(s.host) {
    app.innerHTML=`<section class="live"><p>${stage}</p><h2>${title(s.step)}</h2>
      ${progress(s)}${roster(s)}<button class="plain" id="stop">لغو دست و بازگشت به میز</button></section>`;
    $('#stop').onclick=async()=>{
      if(await ask('این دست پاک شود و همه به میز برگردند؟')) act('reset');
    };
    return;
  }
  if(s.players[s.me].done) {
    app.innerHTML=`<section class="sheet small"><img class="mini" src="/cat.svg" alt="">
      <p>${stage}</p><h2>فرستادی!</h2>${progress(s)}<p>منتظر بقیه باش. مرحلهٔ بعد خودکار باز می‌شود.</p></section>`;
    return;
  }
  if(!changed) return;
  const draft=key+':'+s.players[s.me].id+':'+s.game+':'+s.step;
  const draw=s.step%2;
  app.innerHTML=`<section class="work">
    <p>${stage}</p>
    <h2>${!s.step?'یک جملهٔ بامزه بنویس':draw?'این جمله را بکش':'نقاشی را حدس بزن'}</h2>
    ${draw?`<blockquote>${esc(s.prompt)}</blockquote><div id="tools"></div>`:
    `${s.step?'<canvas width="900" height="600" aria-label="نقاشی نفر قبل"></canvas>':'<p>مثلاً گربه‌م روی ماه پیتزا می‌پزه!</p>'}
      <textarea maxlength="100" rows="3" aria-label="جمله" placeholder="${s.step?'حدسم اینه که…':'جمله‌ات را اینجا بنویس…'}"></textarea>`}
    <button class="primary" id="send">ارسال ${s.step===0?'جمله':draw?'نقاشی':'حدس'} ${icon('check')}</button>
  </section>`;
  let value;
  if(draw) value=pad(draft);
  else {
    if(s.step) paint($('canvas'),s.prompt);
    const field=$('textarea');
    field.value=sessionStorage.getItem(draft)||'';
    field.oninput=()=>sessionStorage.setItem(draft,field.value);
    value=()=>field.value;
  }
  $('#send').onclick=()=>{
    const answer=value();
    if(draw && !$('canvas').getContext('2d').getImageData(0,0,900,600).data.some((v,i)=>i%4!==3 && v<250))
      return notify('اول چیزی بکش.');
    act('submit',{step:s.step,game:s.game,value:answer},()=>sessionStorage.removeItem(draft));
  };
}

function line(ctx,stroke,from=2) {
  const [color,width]=stroke;
  ctx.lineWidth=width;
  ctx.strokeStyle=ctx.fillStyle=palette[color];
  ctx.lineCap=ctx.lineJoin='round';
  ctx.beginPath();
  if(stroke.length===4) {
    ctx.arc(stroke[2],stroke[3],width/2,0,Math.PI*2);
    ctx.fill();
  } else {
    ctx.moveTo(stroke[from],stroke[from+1]);
    for(let i=from+2;i<stroke.length;i+=2) ctx.lineTo(stroke[i],stroke[i+1]);
    ctx.stroke();
  }
}
function paint(canvas,strokes) {
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='white';
  ctx.fillRect(0,0,900,600);
  for(const stroke of strokes) line(ctx,stroke);
}
function pad(draft) {
  const colors=['سرمه‌ای','قرمز','نارنجی','زرد','سبز','آبی','بنفش','صورتی','پاک‌کن'];
  $('#tools').innerHTML=`
    <canvas width="900" height="600" aria-label="صفحهٔ نقاشی"></canvas>
    <div class="palette">${colors.map((c,i)=>`<button data-ink="${i}" aria-label="${c}" style="background:${palette[i]}">${i===8?icon('eraser'):''}</button>`).join('')}</div>
    <div class="tools">
      ${[4,10,22].map((w,i)=>`<button data-width="${w}" aria-label="${['نازک','معمولی','ضخیم'][i]}"><i style="width:${w}px"></i></button>`).join('')}
      <button id="undo" aria-label="برگردان">${icon('undo')}</button>
      <button id="redo" aria-label="انجام دوباره">${icon('redo')}</button>
      <button id="trash" aria-label="پاک کردن همه">${icon('trash')}</button>
    </div>`;
  const canvas=$('canvas'), ctx=canvas.getContext('2d');
  let strokes=JSON.parse(sessionStorage.getItem(draft)||'[]'), redo=[], color=0, width=10;
  let pointer=null, stroke, points;
  function refresh() {
    points=strokes.reduce((sum,s)=>sum+s.length/2-1,0);
    paint(canvas,strokes);
    sessionStorage.setItem(draft,JSON.stringify(strokes));
    $('#undo').disabled=$('#trash').disabled=!strokes.length;
    $('#redo').disabled=!redo.length;
    app.querySelectorAll('[data-ink]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.ink===color));
    app.querySelectorAll('[data-width]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.width===width));
  }
  app.querySelectorAll('[data-ink]').forEach(b=>b.onclick=()=>{color=+b.dataset.ink;refresh();});
  app.querySelectorAll('[data-width]').forEach(b=>b.onclick=()=>{width=+b.dataset.width;refresh();});
  $('#undo').onclick=()=>{if(pointer===null){redo.push(strokes.pop());refresh();}};
  $('#redo').onclick=()=>{if(pointer===null){strokes.push(redo.pop());refresh();}};
  $('#trash').onclick=async()=>{
    if(pointer===null && await ask('همهٔ نقاشی پاک شود؟')) {strokes=[];redo=[];refresh();}
  };
  function add(e) {
    if(e.pointerId!==pointer) return;
    if(points>=14000) {finish(e);notify('کاغذ پر شده. نقاشی را بفرست یا یک حرکت را برگردان.');return;}
    const r=canvas.getBoundingClientRect();
    const x=Math.round(Math.min(900,Math.max(0,(e.clientX-r.left)*900/r.width)));
    const y=Math.round(Math.min(600,Math.max(0,(e.clientY-r.top)*600/r.height)));
    if(stroke.length>2 && Math.hypot(stroke.at(-2)-x,stroke.at(-1)-y)<2) return;
    stroke.push(x,y);
    points++;
    line(ctx,stroke,stroke.length-4);
  }
  function finish(e) {
    if(e.pointerId!==pointer) return;
    pointer=null;
    refresh();
  }
  canvas.onpointerdown=e=>{
    if(pointer!==null || e.button!==0) return;
    if(strokes.length>=500 || points>=14000) return notify('کاغذ پر شده. نقاشی را بفرست یا یک حرکت را برگردان.');
    pointer=e.pointerId;
    canvas.setPointerCapture(pointer);
    stroke=[color,color===8?36:width];
    strokes.push(stroke);
    redo=[];
    add(e);
  };
  canvas.onpointermove=add;
  canvas.onpointerup=e=>{add(e);finish(e);};
  canvas.onlostpointercapture=canvas.onpointercancel=finish;
  refresh();
  return ()=>strokes;
}
function show(s) {
  if(!s.host) {
    app.innerHTML='<section class="sheet small"><img class="mini" src="/cat.svg" alt=""><h2>وقت تماشاست!</h2><p>گوشی را کنار بگذار و زنجیره‌ها را روی تلویزیون ببین.</p></section>';
    return;
  }
  const n=s.players.length, total=n*n;
  const bookmark=key+':show:'+s.game;
  let pos=Number(sessionStorage.getItem(bookmark)||0), playing=true;
  const label=i=>esc(s.players[i].name);
  function frame() {
    clearTimeout(showTimer);
    sessionStorage.setItem(bookmark,pos);
    if(pos===total) {
      app.innerHTML=`<section class="live"><h2>پایان دفترها!</h2>
        <p>${fa(total)} برگ کشیدید و نوشتید. برای مرور هر دفتر، اسمش را بزنید.</p>
        <div class="roster">${s.players.map((p,i)=>`<button class="secondary" data-chain="${i}">${label(i)}</button>`).join('')}</div>
        <button id="again" class="primary">بازی دوباره</button></section>`;
      app.querySelectorAll('[data-chain]').forEach(b=>b.onclick=()=>{pos=n*Number(b.dataset.chain);playing=false;frame();});
      $('#again').onclick=()=>act('reset',{},()=>sessionStorage.removeItem(bookmark));
      return;
    }
    const chain=Math.floor(pos/n), index=pos%n, entries=s.chains[chain];
    const card=i=>{
      const entry=entries[i];
      return `<article class="sheet page"><h3>${title(i)} · <bdi>${label(entry.seat)}</bdi></h3>
        ${i%2?`<canvas width="900" height="600" data-page="${i}"></canvas>`:`<blockquote class="${entry.value.length>45?'long':''}">${esc(entry.value)}</blockquote>`}
      </article>`;
    };
    app.innerHTML=`<section class="cinema">
      <h2>دفتر ${label(chain)} <small>${fa(chain+1)} از ${fa(n)}</small></h2>
      <div class="frames">${index?card(index-1)+icon('arrow'):''}${card(index)}</div>
      <div class="steps">${entries.map((_,i)=>`<i class="${i<=index?'filled':''}"></i>`).join('')}</div>
      <div class="row">
        <button class="secondary" id="prev" ${!pos?'disabled':''}>قبلی</button>
        <button class="primary" id="pause">${playing?'مکث':'پخش'}</button>
        <button class="secondary" id="next">بعدی</button>
        <button class="plain" id="end">فهرست دفترها</button>
      </div>
    </section>`;
    app.querySelectorAll('canvas').forEach(c=>paint(c,entries[+c.dataset.page].value));
    $('#prev').onclick=()=>{pos--;frame();};
    $('#next').onclick=()=>{pos++;frame();};
    $('#pause').onclick=()=>{playing=!playing;frame();};
    $('#end').onclick=()=>{pos=total;frame();};
    if(playing) showTimer=setTimeout(()=>{pos++;frame();},4500);
  }
  frame();
}
function render(s) {
  const next=s.guest?'guest:'+s.phase+':'+(s.count>=16):
    [s.phase,s.game,s.step,s.me,s.players[s.me]?.done].join(':');
  const changed=next!==viewKey;
  viewKey=next;
  if (changed) {
    clearTimeout(showTimer);
    $('#confirm').close();
    window.scrollTo(0,0);
  }
  $('#identity').textContent=s.guest?'نقاش‌باشی':s.host?'میز '+fa(code):s.players[s.me].name;
  if(s.guest) {
    if(token) {sessionStorage.removeItem(key);if(localStorage.getItem(key)===token)localStorage.removeItem(key);token='';}
    if(changed) guest(s);
    return;
  }
  if(!s.host) localStorage.setItem(key,token);
  if(s.phase==='lobby') lobby(s);
  if(s.phase==='play') play(s,changed);
  if(s.phase==='show' && changed) show(s);
}
if(!code) home();
else {
  app.innerHTML='<p>در حال اتصال به میز…</p>';
  poll();
  setInterval(poll,1200);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden) poll();});
}
