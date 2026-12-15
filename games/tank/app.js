const $=q=>document.querySelector(q), root=$('#root');
const colors=['#12bccc','#ff4e46','#fec21c','#ac6bf8','#72c938','#ff67aa','#4478ff','#ff872d'];
const modes={
  solo:['همه علیه همه','آخرین تانک باقی‌مانده برنده است.'],
  teams:['تیمی','تیم آبی و قرمز به نوبت چیده می‌شوند. آخرین تیم باقی‌مانده برنده است.'],
  flag:['تصرف پرچم','پرچم رقیب را به پایگاه خودت برسان. اولین تیم با سه پرچم برنده است.'],
  survival:['بقا','از حاشیهٔ قرمز دور بمان. هر ثانیه یک جان از دست می‌دهی.'],
  cup:['تورنمنت','سه دور مسابقه، هر حذف یک امتیاز و هر برد سه امتیاز.']
};
const fa=n=>String(n).replace(/\d/g,c=>'۰۱۲۳۴۵۶۷۸۹'[c]);
const digits=n=>n.replace(/[۰-۹]/g,c=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(c)).replace(/[٠-٩]/g,c=>'٠١٢٣٤٥٦٧٨٩'.indexOf(c)).replace(/\s/g,'');
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const local=location.port==='4197';
const hub=local?location.protocol+'//'+location.hostname+':4200/':'/all';
const logo='<h1>تانک‌باشی</h1>';
const btn=(a,t,cl='',attrs='')=>'<button class="'+cl+'" data-act="'+a+'" '+attrs+'>'+t+'</button>';
const skinNames=['گرد','چهارگوش','دوقلو'];
let socket,seat,state,screen='',noticeID,sound=true,ac,seen=0,scene,qr='',move={x:0,y:0},aim=0,fire=false,keys=new Set(),online=false;
let colorIndex=null,skin=0,active=false;
function notice(t){
  $('#notice').textContent=t;clearTimeout(noticeID);
  noticeID=setTimeout(()=>$('#notice').textContent='',3500);
}
function audio(){
  if(!sound||!seat?.host)return;
  try{ac ||= new (window.AudioContext||window.webkitAudioContext)();ac.resume()}catch{}
}
function effect(type){
  if(!sound||!ac||!seat?.host||ac.state!=='running')return;
  const [start,end,len,kind]=({
    go:[480,960,.3,'sine'],win:[350,1400,.65,'triangle'],gift:[560,1160,.22,'sine'],
    hit:[210,55,.14,'square'],pop:[165,40,.12,'triangle'],spark:[670,180,.07,'sine'],
    boom:[137,26,.42,'sawtooth'],crate:[190,48,.21,'sawtooth']
  })[type]||[300,150,.09,'sine'];
  const oscillator=ac.createOscillator(),gain=ac.createGain(),now=ac.currentTime;
  oscillator.type=kind;oscillator.frequency.setValueAtTime(start,now);oscillator.frequency.exponentialRampToValueAtTime(end,now+len);
  gain.gain.setValueAtTime(kind==='square'?.035:.105,now);gain.gain.exponentialRampToValueAtTime(.0001,now+len);
  oscillator.connect(gain);gain.connect(ac.destination);oscillator.start();oscillator.stop(now+len);
}
$('#audio').onclick=()=>{sound=!sound;$('#audio').textContent=sound?'صدا روشن':'بی‌صدا';if(sound){audio();effect('gift')}else ac?.suspend()};
$('#full').onclick=async()=>{try{
  if(document.fullscreenElement)await document.exitFullscreen();
  else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();
  else notice('برای فضای بیشتر، گوشی را افقی بگیر.');
}catch{notice('تمام‌صفحه در این مرورگر در دسترس نیست.')}};
document.addEventListener('fullscreenchange',()=>$('#full').textContent=document.fullscreenElement?'خروج از تمام‌صفحه':'تمام‌صفحه');
document.addEventListener('pointerdown',()=>{if(ac?.state!=='running')audio()});
function home(){
  $('#back').href=hub;
  root.innerHTML='<section class="welcome"><div class="poster"></div><article>'+logo+
    '<p>۲ تا ۸ نفر روی یک جزیره</p>'+btn('create','ساخت میز روی تلویزیون','gold')+
    '<form id="enter"><input aria-label="کد میز" inputmode="numeric" required placeholder="کد میز" maxlength="16"><button>ورود با کد</button></form></article></section>';
  $('#enter').onsubmit=e=>{e.preventDefault();const code=digits($('#enter input').value);
    if(!/^\d{12}$/.test(code))return notice('کد ۱۲ رقمی روی تلویزیون را وارد کن');
    location.href='/?room='+code};
}
function register(code){
  root.innerHTML='<form class="register" id="join"><h2>تانکت رو انتخاب کن</h2><label>نام بازیکن<input autocomplete="nickname" id="nickname" placeholder="اسمت رو بنویس" required maxlength="14"></label>'+
    '<div class="paint">'+colors.map((co,i)=>btn('color','', '', 'style="--paint:'+co+'" aria-label="رنگ '+fa(i+1)+'" type="button" data-i="'+i+'"')).join('')+'</div>'+
    '<small>اگه رنگی انتخاب نکنی، یک رنگ آزاد می‌گیری.</small><div class="skins">'+skinNames.map((t,i)=>btn('skin',t,'','type="button" data-i="'+i+'" aria-pressed="'+(i===0)+'"')).join('')+'</div><button class="gold">پیوستن به بازی</button></form>';
  $('#join').onsubmit=e=>{e.preventDefault();connect({action:'join',name:$('#nickname').value,code,color:colorIndex,skin})};
}
function send(data){if(socket?.readyState===1)socket.send(JSON.stringify(data))}
function connect(first){
  const prev=socket;socket=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/play');
  if(prev)prev.close();
  const current=socket;
  current.onopen=()=>{if(current===socket)send(first)};
  current.onmessage=e=>{
    if(current!==socket)return;
    const d=JSON.parse(e.data);
    if(d.reset){
      socket=null;current.close();sessionStorage.removeItem('tank-'+first.code);notice(d.reset);
      setTimeout(()=>location.replace('/'),1400);return;
    }
    if(d.error){notice(d.error);return}
    if(d.seat){
      seat=d.seat;online=true;$('#notice').textContent='';
      sessionStorage.setItem('tank-'+seat.code,JSON.stringify(seat));
      history.replaceState(null,'','/?room='+seat.code);
      $('#audio').hidden=!seat.host;
      $('#back').href='/';$('#back').textContent='تانک‌باشی';
    }
    if(d.state){state=d.state;render()}
  };
  current.onclose=()=>{
    if(current!==socket)return;
    online=false;
    if(!seat)return notice('اتصال برقرار نشد، دوباره تلاش کن.');
    notice('ارتباط قطع شد، در حال اتصال دوباره…');
    setTimeout(()=>{if(socket===current)connect({action:'resume',code:seat.code,token:seat.token})},1200);
  };
}
function teamColor(p,i){
  return ['flag','teams'].includes(state.mode)?['#418bff','#ff5951'][i%2]:colors[p.color];
}
function lobby(){
  if(!qr){
    const q=qrcode(0,'M');q.addData(seat.url);q.make();qr=q.createDataURL(7,28);
  }
  const n=state.players.length;
  root.innerHTML='<section class="lobby"><aside>'+logo+'<img src="'+qr+'" alt="بارکد ورود با گوشی"><b dir="ltr">'+fa(seat.code.match(/.{4}/g).join(' '))+'</b><p>برای ورود با گوشی اسکن کن</p></aside><article>'+
    '<div class="row"><h2>بازیکن‌ها</h2><strong>'+fa(n)+' از ۸ نفر</strong></div>'+
    '<div class="slots">'+Array.from({length:8},(_,i)=>{
      const p=state.players[i];return p?btn('remove','<i style="background:'+teamColor(p,i)+'"></i><span>'+esc(p.name)+'</span><b>×</b>','slot','data-i="'+p.id+'" title="حذف بازیکن"'):'<div class="empty">'+fa(i+1)+'</div>';
    }).join('')+'</div><div class="add">'+btn('bot','+ ربات','',n===8?'disabled':'')+
    btn('local','+ بازیکن با کیبورد','',n===8||state.players.some(p=>p.local)?'disabled':'')+'</div>'+
    '<h3>حالت بازی</h3><div class="modes">'+Object.entries(modes).map(([v,[t]])=>btn('mode',t,'','data-mode="'+v+'" aria-pressed="'+(state.mode===v)+'"')).join('')+
    '</div><p>'+modes[state.mode][1]+'</p>'+btn('start','شروع مسابقه','gold',n<2?'disabled':'')+
    '<small>'+(state.players.some(p=>p.local)?'حرکت با WASD یا فلش‌ها، هدف با موس و شلیک با کلیک یا فاصله':'برای تمرین، یک بازیکن با کیبورد و یک ربات اضافه کن.')+'</small></article></section>';
}
function waiting(){
  const p=state.players.find(p=>p.id===seat.id),i=state.players.indexOf(p);
  root.innerHTML='<article class="wait"><div class="sticker" style="--mine:'+teamColor(p,i)+'">'+['●','■','◆'][p.skin]+'</div><h2>'+esc(p.name)+'</h2><p>منتظر شروع '+modes[state.mode][0]+' باش</p><p>گوشی رو افقی بگیر. با دست چپ حرکت کن و با دست راست جهت رو بگیر و شلیک کن.</p>'+btn('leave','خروج از میز')+'</article>';
}
function results(){
  const cup=state.mode==='cup';
  const ranked=[...state.players].sort((a,b)=>cup?b.points-a.points:b.kills-a.kills||b.hp-a.hp);
  root.innerHTML='<article class="results"><small>'+(state.phase==='break'?'پایان دور '+fa(state.round):cup?'نتیجهٔ تورنمنت':'نتیجهٔ مسابقه')+'</small><h2>'+
    (state.winner==='مساوی'?'مساوی شد!':'برنده، '+esc(state.winner))+'</h2><div class="ranking">'+ranked.map(p=>'<div><i style="background:'+(state.team?['#418bff','#ff5951'][p.side]:colors[p.color])+'"></i>'+esc(p.name)+'<b>'+fa(cup?p.points:p.kills)+(cup?' امتیاز':' حذف')+'</b></div>').join('')+
    '</div>'+(seat.host?'<div class="row">'+btn(state.phase==='break'?'next':'start',state.phase==='break'?'دور بعد':'دوباره بازی کنیم','gold')+btn('lobby','بازگشت به میز')+'</div>':'<p>منتظر تصمیم میزبان باش.</p>')+'</article>';
}
function stage(){
  root.innerHTML='<section class="field"><div class="score"><strong>'+modes[state.mode][0]+(state.mode==='cup'?' · دور '+fa(state.round):'')+'</strong><span id="score"></span><b id="timer"></b>'+btn('pause','مکث')+'</div>'+
    '<div class="board"><canvas id="world"></canvas><canvas id="effects" width="1500" height="850"></canvas><div id="overlay"></div></div></section>';
  const surface=$('.board');
  import('./scene.js').then(({arena})=>{
    if(!surface.isConnected)return;
    scene=arena($('#world'),$('#effects'));scene.update(state);
  }).catch(()=>notice('نمای زمین بارگذاری نشد. صفحه را تازه کن.'));
  surface.onpointermove=e=>{
    const p=state.players.find(p=>p.local);if(!p)return;
    const b=surface.getBoundingClientRect();
    aim=Math.atan2(((e.clientY-b.top)/b.height-.5)*18.31-p.y,((e.clientX-b.left)/b.width-.5)*30-p.x);
  };
  surface.onpointerdown=e=>{if(e.target.tagName!=='CANVAS')return;surface.onpointermove(e);fire=true;emit()};
}
function controller(){
  root.innerHTML='<section class="pad"><div class="stick" id="drive"><i></i><b>حرکت</b></div><div class="status"><h2 id="myname"></h2><div id="health"></div><div id="power"></div><small>حرکت و شلیک هم‌زمان</small></div><div class="stick" id="shoot"><i></i><b>هدف و شلیک</b></div></section>';
  for(const id of ['drive','shoot']){
    const el=$('#'+id);let pointer=null;
    function drag(e){
      if(pointer!==e.pointerId)return;
      const rect=el.getBoundingClientRect(),rx=(e.clientX-rect.left-rect.width/2)/(rect.width*.31),ry=(e.clientY-rect.top-rect.height/2)/(rect.width*.31);
      const n=Math.max(1,Math.hypot(rx,ry)),x=rx/n,y=ry/n;
      el.firstChild.style.transform='translate('+x*rect.width*.31+'px,'+y*rect.height*.31+'px)';
      if(id==='drive'){move={x,y};if(!fire&&n>0&&(x||y))aim=Math.atan2(y,x)}
      else {if(Math.hypot(x,y)>.12)aim=Math.atan2(y,x);fire=true}
    }
    el.onpointerdown=e=>{if(pointer!==null)return;pointer=e.pointerId;el.setPointerCapture(pointer);drag(e);emit()};
    el.onpointermove=drag;
    el.onlostpointercapture=el.onpointercancel=el.onpointerup=e=>{
      if(pointer!==e.pointerId)return;
      pointer=null;el.firstChild.style.transform='';
      if(id==='drive')move={x:0,y:0};else fire=false;
      emit();
    };
  }
}
function emit(){
  if(!online||state?.phase!=='play'||state.paused||socket.bufferedAmount>4096)return;
  if(seat.host&&!state.players.some(p=>p.local))return;
  const down=(...k)=>Number(k.some(x=>keys.has(x)));
  const x=down('KeyD','ArrowRight')-down('KeyA','ArrowLeft'),y=down('KeyS','ArrowDown')-down('KeyW','ArrowUp');
  send({action:'input',x:x||move.x,y:y||move.y,a:aim,fire:fire||keys.has('Space')});
}
setInterval(emit,45);
function reset(){keys.clear();fire=false;move={x:0,y:0};emit()}
window.onblur=reset;
window.onpointerup=()=>{if(seat?.host){fire=false;emit()}};
window.onkeydown=e=>{
  if(!active)return;
  if(e.code==='Escape'&&seat.host&&!e.repeat)send({action:'pause'});
  if(!/^(Key[WASD]|Arrow\w+|Space)$/.test(e.code))return;
  e.preventDefault();keys.add(e.code);emit();
};
window.onkeyup=e=>{keys.delete(e.code);emit()};
function text(q,t){const el=$(q);if(el.textContent!==t)el.textContent=t}
function render(){
  const s=state;
  active=['ready','play'].includes(s.phase);
  const key=active?'game':s.phase;
  const me=s.players.find(p=>seat.host?p.local:p.id===seat.id);
  if(seat.host)for(const e of s.events||[])if(e.n>seen){seen=e.n;effect(e.type)}
  if(key!==screen){
    scene?.dispose();scene=null;screen=key;reset();aim=me?.aim||0;
    document.body.className=active?(seat.host?'playing':'controlling'):'';
    if(active)seat.host?stage():controller();
    if(['result','break'].includes(key))results();
  }
  if(key==='lobby'){if(seat.host)lobby();else waiting();return}
  if(!active)return;
  if(seat.host){
    scene?.update(s);
    text('#timer',fa(Math.ceil(s.remain))+' ثانیه');
    text('#score',s.team?'آبی  '+fa(s.scores[0])+'   |   '+fa(s.scores[1])+'  قرمز':fa(s.players.filter(p=>p.hp).length)+' تانک در بازی');
    text('[data-act=pause]',s.paused?'ادامه':'مکث');
    const overlay=$('#overlay'),status=s.paused?'paused':s.phase==='ready'?fa(Math.ceil(s.count)):'';
    if(overlay.dataset.status!==status){
      overlay.dataset.status=status;
      overlay.innerHTML=s.paused?'<div><h2>توقف بازی</h2>'+btn('pause','ادامه','gold')+btn('lobby','بازگشت به میز')+'</div>':status;
      overlay.hidden=!status;
    }
  }else if(me){
    $('.pad').style.setProperty('--mine',s.team?['#418bff','#ff5951'][me.side]:colors[me.color]);
    text('#myname',me.name);
    text('#health',me.hp?'♥'.repeat(me.hp):me.wait>0?'بازگشت '+fa(Math.ceil(me.wait)):'حذف شدی');
    text('#power',s.paused?'مکث':s.phase==='ready'?fa(Math.ceil(s.count)):me.guard?'سپر '+fa(Math.ceil(me.guard)):me.power?(me.power==='rapid'?'شلیک سریع':'سرعت')+' '+fa(Math.ceil(me.boost)):fa(Math.ceil(s.remain))+' ثانیه');
  }
}
root.onclick=e=>{
  const b=e.target.closest('button[data-act]');if(!b)return;
  const a=b.dataset.act;
  if(a==='create')return connect({action:'create'});
  if(a==='skin'||a==='color'){
    if(a==='skin')skin=+b.dataset.i;else colorIndex=+b.dataset.i;
    for(const v of b.parentNode.children)v.setAttribute('aria-pressed',String(v===b));return;
  }
  if(a==='start'||a==='next')audio();
  if(a==='pause')reset();
  send({action:a,id:Number(b.dataset.i),value:b.dataset.mode});
};
const code=new URLSearchParams(location.search).get('room');
if(code){
  const saved=sessionStorage.getItem('tank-'+code);
  if(saved){seat=JSON.parse(saved);connect({action:'resume',code,token:seat.token})}
  else register(code);
}else home();
