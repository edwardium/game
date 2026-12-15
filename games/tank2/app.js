import {stage,tint} from './scene.js';
const $=q=>document.querySelector(q),root=$('#root');
let seat,socket,state,online,noticeID,ac,sound=true,screen,scene,qr='',lastTurn=-1,draft,quick=false,aimTimer;
const shots={
  star:['ستاره','★','تیر همیشگی و رایگان'],
  bubble:['حباب','◉','محدودهٔ اثر بزرگ‌تر'],
  bloom:['شکوفه','✿','در هوا سه‌تکه می‌شود'],
  comet:['شهاب','☄','قوی‌ترین ضربه']
};
const fa=n=>String(n).replace(/\d/g,c=>'۰۱۲۳۴۵۶۷۸۹'[c]);
const digits=n=>n.replace(/[۰-۹]/g,c=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(c)).replace(/[٠-٩]/g,c=>'٠١٢٣٤٥٦٧٨٩'.indexOf(c)).replace(/\s/g,'');
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const local=location.port==='4198';
const hubPort=document.body.dataset.hub||'4200';
const hub=local?location.protocol+'//'+location.hostname+':'+hubPort+'/':'/all';
const btn=(a,t,cl='',attrs='')=>'<button class="'+cl+'" data-act="'+a+'" '+attrs+'>'+t+'</button>';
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
$('#sound').onclick=()=>{sound=!sound;$('#sound').textContent=sound?'صدا روشن':'بی‌صدا';if(sound){audio();effect('gift')}else ac?.suspend()};
$('#full').onclick=async()=>{try{
  if(document.fullscreenElement)await document.exitFullscreen();
  else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();
  else notice('برای فضای بیشتر، گوشی را افقی بگیر.');
}catch{notice('تمام‌صفحه در این مرورگر در دسترس نیست.')}};
document.addEventListener('fullscreenchange',()=>$('#full').textContent=document.fullscreenElement?'خروج از تمام‌صفحه':'تمام‌صفحه');
document.addEventListener('pointerdown',()=>{if(ac?.state!=='running')audio()});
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
      socket=null;current.close();sessionStorage.removeItem('tank2-'+(seat?.code||first.code));notice(d.reset);
      setTimeout(()=>location.replace('/'),1400);return;
    }
    if(d.error){notice(d.error);return}
    if(d.seat){
      seat=d.seat;online=true;$('#notice').textContent='';
      sessionStorage.setItem('tank2-'+seat.code,JSON.stringify(seat));
      history.replaceState(null,'','/?room='+seat.code);
      $('#sound').hidden=!seat.host;
      $('#back').href='/';$('#back').textContent='تانک ۲';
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

function home(){
  $('#back').href=hub;
  root.innerHTML='<section class="hero"><h1>تانک ۲</h1><h2>درهٔ باد</h2><p>نبرد نوبتی برای ۲ تا ۶ نفر</p>'+
    btn('create','ساخت میز روی تلویزیون','gold')+btn('quick','تمرین با ربات')+
    '<form id="enter"><input aria-label="کد میز" inputmode="numeric" placeholder="کد میز" maxlength="3" required><button>ورود با کد</button></form></section>';
  $('#enter').onsubmit=e=>{
    e.preventDefault();const n=digits($('#enter input').value);
    if(!/^\d{3}$/.test(n))return notice('کد سه‌رقمی میز را وارد کن');
    location.href='/?room='+n;
  }
}
function register(code){
  document.body.className='joining';
  root.innerHTML='<form class="card narrow" id="join"><h2>میز '+fa(esc(code))+'</h2><label>نام بازیکن<input id="nickname" autocomplete="nickname" maxlength="14" placeholder="اسمت رو بنویس" required></label><button class="gold">پیوستن به بازی</button></form>';
  $('#join').onsubmit=e=>{e.preventDefault();connect({action:'join',name:$('#nickname').value,code})}
}
const modes=['انفرادی','','دو تیم','سه تیم'];
const coin=n=>'<span class="coins"><i aria-hidden="true">★</i>'+fa(n)+' سکه</span>';
function modeOptions(value){
  return [0,2,3].map(n=>'<option value="'+n+'" '+(n===value?'selected':'')+'>'+modes[n]+'</option>').join('');
}
function settings(count,budget){
  return '<div class="settings"><label>حالت بازی<select id="mode">'+modeOptions(count)+'</select></label>'+
    '<label>سکهٔ شروع هر نفر<input id="budget" inputmode="numeric" maxlength="4" value="'+fa(budget)+'" required></label></div>';
}
function readSettings(){
  const raw=digits($('#budget').value.trim());
  if(!/^\d{1,4}$/.test(raw)){notice('مبلغ شروع بین ۰ تا ۹۹۹۹ سکه است');return}
  return {teamCount:Number($('#mode').value),budget:Number(raw)};
}
function createTable(){
  document.body.className='lobby';
  root.innerHTML='<form class="card narrow" id="createTable"><h2>ساخت میز</h2>'+settings(2,50)+
    '<p>با سکه‌های بازی قبل از هر دور تیر ویژه بخر. هر برخورد موفق ۱۰ سکه جایزه دارد.</p>'+
    '<div class="add"><button class="gold">ساخت میز</button>'+btn('cancel','برگشت','','type="button"')+'</div></form>';
  $('#createTable').onsubmit=e=>{
    e.preventDefault();const opts=readSettings();if(opts)connect({action:'create',...opts});
  };
}
function nameTag(p){
  return '<i class="marker" style="background:'+tint(p)+'"></i><b>'+esc(p.name)+'</b>';
}
function teamLabel(p){
  return p.team==null?'':'<strong style="color:'+tint(p)+'">'+state.teams[p.team]+'</strong>';
}
function mapChoice(m,i){
  const count=Math.max(2,state.players.length),gap=150/(count-1);
  let d='M0 62';
  for(let j=0;j<count;j++){
    const x=12+j*gap,y=(m.heights[j]-275)/7;
    if(j)d+=' Q'+(x-gap/2)+' '+((m.valley-200)/6)+' '+(x-8)+' '+y;
    else d+=' L4 '+y;
    d+=' h16';
  }
  const tone=['#aee240','#effdff','#ff9e7e'][i];
  const art='<svg viewBox="0 0 174 62" aria-hidden="true"><circle cx="130" cy="17" r="10" fill="#fff3a9"/>'+
    '<path d="M0 44L36 20 61 39 85 12 142 47 174 30V62H0Z" fill="#fff" opacity=".27"/>'+
    '<path d="'+d+' L174 62Z" fill="'+['#95502d','#426ead','#962d54'][i]+'" stroke="'+tone+'" stroke-width="5"/></svg>';
  return btn('map',art+m.name,'','data-map="'+i+'" aria-pressed="'+(state.map===i)+'"');
}
function lobby(){
  if(quick&&seat.host){
    quick=false;
    for(const action of ['local','bot','start'])send({action});
  }
  const n=state.players.length;
  const list='<div class="slots">'+state.players.map(p=>{
    const team=state.teamCount&&seat.host?'<select class="team" aria-label="تیم '+esc(p.name).replaceAll('"','&quot;')+'" data-id="'+p.id+'" style="color:'+tint(p)+'">'+
      state.teams.slice(0,state.teamCount).map((t,i)=>'<option value="'+i+'" '+(p.team===i?'selected':'')+'>'+t+'</option>').join('')+'</select>':teamLabel(p);
    return '<div>'+nameTag(p)+team+(seat.host?btn('remove','×','','aria-label="حذف بازیکن" data-id="'+p.id+'"'):'')+'</div>';
  }).join('')+'</div>';
  if(!seat.host){
    root.innerHTML='<section class="card narrow"><h2>وارد میز شدی</h2><p>'+modes[state.teamCount]+' · '+state.maps[state.map].name+' · '+coin(state.budget)+'</p>'+list+'<p>منتظر شروع بازی باش.</p>'+btn('leave','خروج از میز')+'</section>';return;
  }
  if(!qr){const q=qrcode(0,'M');q.addData(seat.url);q.make();qr=q.createDataURL(7,28)}
  const complete=n>=2&&(!state.teamCount||new Set(state.players.map(p=>p.team)).size===state.teamCount);
  root.innerHTML='<section class="card lobby"><aside><h2>کد میز <strong>'+fa(seat.code)+'</strong></h2><img src="'+qr+'" alt="بارکد ورود به میز"><p>با گوشی اسکن کن</p></aside><article><h2>درهٔ باد · '+fa(n)+' از ۶ نفر</h2>'+
    settings(state.teamCount,state.budget)+'<div class="maps">'+state.maps.map(mapChoice).join('')+'</div>'+list+
    '<div class="add">'+btn('local','+ بازیکن روی همین صفحه','',n===6?'disabled':'')+btn('bot','+ ربات','',n===6?'disabled':'')+'</div>'+
    btn('start','شروع بازی','gold',complete?'':'disabled')+'<small>'+(state.teamCount?'برای هر تیم حداقل یک نفر بگذار. رنگ کنار نام، تیم را مشخص می‌کند.':'برای شروع حداقل دو بازیکن لازم است.')+'</small></article></section>';
}
let selectedBuyer,shopStamp;
function shop(){
  const {players,shopId,paused,rewards}=state;
  const stamp=JSON.stringify([shopId,paused,players]);
  if(stamp!==shopStamp){
    shopStamp=stamp;
    const owned=players.filter(p=>p.hp&&!p.ready&&(seat.host?p.kind==='local':p.id===seat.id));
    const selected=owned.find(p=>p.id===selectedBuyer)||owned[0];
    selectedBuyer=selected?.id;
    const slots=players.filter(p=>p.hp).map(p=>{
      const mine=owned.includes(p),active=p===selected;
      return btn('buyer',nameTag(p)+(p.ready?'✓':p.kind==='phone'?'گوشی':''),'',
        'data-id="'+p.id+'" aria-pressed="'+active+'" '+(!mine||paused?'disabled':''));
    }).join('');
    const items=Object.entries(shots).filter(([k])=>k!=='star').map(([k,[name,symbol,hint]])=>{
      const price=state.prices[k];
      return btn('buy','<em>'+symbol+'</em><b>'+name+'</b><small>'+hint+'</small>'+coin(price)+
        (selected?'<small>موجودی '+fa(selected.stock[k])+'</small>':''),'',
        'data-kind="'+k+'" data-id="'+selectedBuyer+'" aria-label="خرید '+name+'، '+fa(price)+' سکه" '+
        (!selected||selected.coins<price||paused?'disabled':''));
    }).join('');
    const self=selected||players.find(p=>p.id===seat.id);
    root.innerHTML='<section class="card market"><div class="marketHead"><h2>فروشگاه دور '+fa(state.round)+'</h2><b id="timer"></b></div>'+
      '<div class="buyers">'+slots+'</div>'+
      (self?'<div class="account">'+nameTag(self)+teamLabel(self)+coin(self.coins)+
      (self.roundGain?' <small>دور قبل +'+fa(self.roundGain)+'</small>':'')+'</div>':'')+
      '<div class="shelf">'+items+'</div>'+
      '<p>ستاره رایگان است. هر دور '+fa(rewards.round)+' سکه و هر پرتاب موفق '+fa(rewards.hit)+' سکه جایزه دارد.<br>'+
      (state.teamCount?'هر عضو تیم برنده '+fa(rewards.team)+' سکه می‌گیرد و نفر اول تیم '+fa(rewards.win)+' سکه بیشتر.':
        'جایزهٔ برنده '+fa(rewards.win)+' سکه است.')+'</p>'+
      '<div class="add">'+(selected?btn('ready','آماده‌ام','gold','data-id="'+selected.id+'" '+(paused?'disabled':'')):
      '<b>'+(self&&!self.hp?'تماشاچی هستی':'منتظر بازیکنان دیگر')+'</b>')+
      (seat.host?btn('pause',paused?'ادامه':'مکث')+(paused?btn('lobby','بازگشت به میز'):''):'')+'</div></section>';
  }
  $('#timer').textContent=paused?'توقف':fa(Math.ceil(state.left))+' ثانیه';
}
function finish(){
  const rows=[...state.players].sort((a,b)=>b.hp-a.hp||b.total-a.total);
  root.innerHTML='<article class="card results"><p>پایان دور '+fa(state.round)+'</p><h2>برنده، '+esc(state.winner)+'</h2>'+
    rows.map(p=>'<div class="rank">'+nameTag(p)+teamLabel(p)+'<span>'+fa(p.hp)+' جان</span><span>'+fa(p.total)+' امتیاز</span>'+
      '<span>'+coin(p.coins)+'<small>کسب‌شده +'+fa(p.earned)+(p.bonus?'، شامل '+fa(p.bonus)+' پاداش برد':'')+'</small></span></div>').join('')+
    (seat.host?'<p>در دست بعدی سکه و تیرهای باقی‌مانده حفظ می‌شوند.</p><div class="add">'+btn('start','یک دست دیگه','gold')+btn('lobby','بازگشت به میز')+'</div>':'<p>منتظر تصمیم میزبان باش.</p>')+'</article>';
}
function field(){
  document.body.classList.toggle('shared',seat.host&&state.players.some(p=>p.kind==='local'));
  root.innerHTML='<section class="game"><div class="bar"><b id="turn"></b><div id="wind"></div><span id="seconds"></span>'+
    (seat.host?btn('pause','مکث'):'')+'</div><div class="valley"><canvas width="1440" height="720"></canvas><div id="banner" hidden></div></div><div id="panel"></div></section>';
  scene=stage($('canvas'));
}
function controls(p){
  const scale=(name,title,lo,hi)=>'<label class="meter"><span>'+title+' <b id="'+name+'Value"></b></span><input id="'+name+'" type="range" dir="ltr" min="'+lo+'" max="'+hi+'" value="'+draft[name]+'"></label>';
  return '<div class="tools"><div class="types">'+Object.entries(shots).map(([k,[name,symbol]])=>
    btn('kind','<em>'+symbol+'</em>'+name+'<small>'+(k==='star'?'رایگان':fa(p.stock[k])+' عدد')+'</small>','','data-kind="'+k+'" '+(p.stock[k]===0?'disabled':''))).join('')+
    '</div><div class="meters">'+scale('angle','زاویه',12,83)+scale('power','قدرت',12,100)+'</div><div class="actions">'+btn('dir','تغییر جهت')+btn('fire','شلیک','gold')+'</div></div>'+
    '<div class="legend">'+coin(p.coins)+' <span id="hint"></span></div>';
}
function sync(){
  if(!$('#angle'))return;
  for(const key of ['angle','power']){
    $('#'+key).value=draft[key];$('#'+key+'Value').textContent=fa(draft[key])+(key==='angle'?'°':'٪');
  }
  $('[data-act=dir]').textContent=draft.dir>0?'به راست →':'به چپ ←';
  for(const b of document.querySelectorAll('[data-kind]'))b.setAttribute('aria-pressed',String(b.dataset.kind===draft.kind));
  $('#hint').textContent=shots[draft.kind][2];
}
function canPlay(){
  const p=state?.players[state.active];
  return p&&state.phase==='aim'&&!state.paused&&(seat.host?p.kind==='local':seat.id===p.id);
}
function input(action='aim'){
  if(!canPlay()||!online)return;
  sync();
  if(action==='aim'){
    if(aimTimer)return;
    const turn=state.turn;
    aimTimer=setTimeout(()=>{
      aimTimer=null;
      if(canPlay()&&turn===state.turn)send({...draft,action,turn});
    },30);
  }else{
    clearTimeout(aimTimer);aimTimer=null;send({...draft,action,turn:state.turn});
  }
}
function updateGame(){
  const p=state.players[state.active],self=state.players.find(v=>v.id===seat.id);
  const own=canPlay(),w=state.wind;
  if(lastTurn!==state.turn){
    draft={...state.aim};lastTurn=state.turn;effect('go');
  }
  $('#turn').textContent=(p.team==null?(own?'نوبت تو، ':'نوبت '):state.teams[p.team]+' · ')+p.name;
  $('#turn').style.setProperty('--color',tint(p));
  $('#seconds').textContent=state.phase==='aim'?fa(Math.ceil(state.left))+' ثانیه':'دور '+fa(state.round);
  $('#wind').innerHTML=w?'<b dir="ltr">'+(w>0?'→':'←')+'</b> باد '+fa(Math.abs(w))+' به '+(w>0?'راست':'چپ'):'بدون باد';
  if(seat.host)$('[data-act=pause]').textContent=state.paused?'ادامه':'مکث';
  const banner=$('#banner');
  banner.hidden=!state.paused&&state.phase!=='impact';
  if(state.paused)banner.innerHTML='بازی متوقف شد'+(seat.host?btn('lobby','بازگشت به میز'):'');
  else if(state.phase==='impact')banner.textContent=state.report+(state.hits.length?'  +'+fa(state.rewards.hit)+' سکه':'');
  const key=[state.turn,state.phase,state.paused].join('-');
  const panel=$('#panel');
  if(panel.dataset.key!==key){
    panel.dataset.key=key;
    if(own){panel.innerHTML=controls(p);sync()}
    else panel.innerHTML='<div class="watch"></div>';
    if(state.phase==='flight')effect('pop');
    if(state.phase==='impact')effect(state.hits.length?'boom':'spark');
  }
  if(!own){
    const hits=state.players.map(q=>{
      const n=state.hits.filter(h=>h.id===q.id).reduce((a,h)=>a+h.amount,0);
      return n?q.name+'، '+fa(n)+' جان کم شد':'';
    }).filter(Boolean);
    const status=state.phase==='impact'?(hits.join(' • ')||state.report):
      p.name+'  ·  '+shots[state.aim.kind][0]+'  ·  زاویه '+fa(state.aim.angle)+'°  ·  قدرت '+fa(state.aim.power)+'٪';
    $('.watch').textContent=(self&&!self.hp?'تماشاچی هستی  ·  ':'')+status;
  }
  scene.update(state);
}
function render(){
  const key=['lobby','shop','result'].includes(state.phase)?state.phase:'game';
  if(key!==screen){
    scene?.destroy();scene=null;screen=key;document.body.className=key;
    if(key==='game')field();
    if(key==='shop'){shopStamp=null;selectedBuyer=null;effect('gift')}
    if(key==='result'){finish();effect('win')}
  }
  if(key==='lobby')lobby();
  if(key==='shop')shop();
  if(key==='game')updateGame();
}
root.onchange=e=>{
  if(screen!=='lobby'||!seat.host)return;
  if(e.target.matches('.team'))send({action:'team',id:Number(e.target.dataset.id),team:Number(e.target.value)});
  if(['mode','budget'].includes(e.target.id)){
    const opts=readSettings();
    if(opts)send({action:'settings',...opts,map:state.map});
    else $('#budget').value=fa(state.budget);
  }
};
root.oninput=e=>{
  if(canPlay()&&['angle','power'].includes(e.target.id)){
    draft[e.target.id]=+e.target.value;input()
  }
};
root.onclick=e=>{
  const b=e.target.closest('[data-act]');if(!b)return;
  const action=b.dataset.act;
  if(action==='create'){createTable();return}
  if(action==='cancel'){document.body.className='home';home();return}
  if(action==='quick'){quick=true;connect({action:'create'});return}
  if(action==='map'){
    const opts=readSettings();if(opts)send({action:'settings',...opts,map:Number(b.dataset.map)});return;
  }
  if(action==='buyer'){selectedBuyer=Number(b.dataset.id);shopStamp=null;shop();return}
  if(action==='buy'||action==='ready'){
    send({action,id:Number(b.dataset.id),kind:b.dataset.kind,shopId:state.shopId});return;
  }
  if(action==='kind'){draft.kind=b.dataset.kind;input();return}
  if(action==='dir'){draft.dir*=-1;input();return}
  if(action==='fire'){input('fire');return}
  if(action==='start')audio();
  send({action,id:Number(b.dataset.id)});
};
document.onkeydown=e=>{
  if(!canPlay()||!seat.host)return;
  if(e.code==='Space'){e.preventDefault();if(!e.repeat)input('fire');return}
  if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))return;
  e.preventDefault();const plus=['ArrowUp','ArrowRight'].includes(e.code);
  const k=['ArrowUp','ArrowDown'].includes(e.code)?'angle':'power';
  draft[k]=Math.max(12,Math.min(k==='angle'?83:100,draft[k]+(plus?1:-1)));input();
};
const code=new URLSearchParams(location.search).get('room');
if(code){
  const saved=sessionStorage.getItem('tank2-'+code);
  if(saved){seat=JSON.parse(saved);connect({action:'resume',code,token:seat.token})}
  else register(code);
}else home();
