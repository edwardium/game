'use strict';
const $=q=>document.querySelector(q);
const all=q=>Array.from(document.querySelectorAll(q));
const icon=name=>'<svg class="icon" aria-hidden="true"><use href="#'+name+'"/></svg>';
const persian=s=>String(s).replace(/\d/g,d=>'۰۱۲۳۴۵۶۷۸۹'[d]);
const digits=s=>s.replace(/[۰-۹]/g,c=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(c)).replace(/[٠-٩]/g,c=>'٠١٢٣٤٥٦٧٨٩'.indexOf(c));
const normalize=s=>digits(s).replace(/[\s‌ـ-]/g,'').replace(/ي/g,'ی').replace(/ك/g,'ک');
const meta={
  mind:["استدلال",15,10,"جواب دوستت رو قبل از اینکه رو بشه حدس بزن. هر دور یک نفر سوژه می‌شه."],
  midnight:["استدلال",30,11,"الماس هتل ناپدید شده. از روی مدارک و حرف مهمان‌ها دزد و روش سرقت رو پیدا کن."],
  trust:["روان‌شناسی",20,12,"با رقیب مذاکره کن، بعد مخفیانه بین اعتماد و خیانت تصمیم بگیر."],
  isles:["استراتژی",45,13,"جزیره رو کشف کن، روستا و شهر بساز و با تجارت و مأموریت پنهانی به ۱۲ امتیاز تمدن برس."],
  bluff:["خلاقیت",15,14,"جواب ساختگی بنویس تا بقیه به اشتباه انتخابش کنن. بعد جواب اصلی رو بین گزینه‌ها پیدا کن."],
  vault:["همکاری",20,15,"با کنار هم گذاشتن سرنخ‌های خصوصی، پنج قفل گاوصندوق رو قبل از پایان زمان باز کنید."],
  court:["استراتژی",40,16,"در شورای سلطنتی مالیات و تجارت رو به رأی بذار، وزیر انتخاب کن و برای تاج‌وتخت رقابت کن."],
  mosaic:["استدلال",20,17,"دو گروه روی نقشهٔ ۲۵ تصویر با یک سرنخ، مسیر ستاره‌های خودشون رو کامل می‌کنن."],
  market:["اقتصادی",35,18,"با اعتبار مجازی در یک بازار خیالی شرکت تأسیس کن و بین طلا، ملک و سهام معامله کن."],
  architect:["همکاری",15,19,"هر تیم با توصیف نقشه‌های مخفی یک سازهٔ رنگی سه‌بعدی رو بازسازی می‌کنه."],
  "spy":["استدلال",10],"malak":["اقتصادی",45],"ghazi":["خلاقیت",15],"naghash":["خلاقیت",15],"bomb":["مهارت",5],"mission":["استدلال",30],"haraj":["اقتصادی",10],"battle":["مهارت",10],"tank":["مسابقه",5],"tank2":["مسابقه",10],"drift":["مسابقه",2,0,"از چهار ایست بازرسی به‌ترتیب رد شو. سه دور کامل یا بیشترین پیشروی برنده است."],"kooche":["ورزشی",2,1,"قرمز به راست و آبی به چپ حمله می‌کند. تیمی که بیشتر گل بزند برنده است."],"last":["بقا",2,2,"در شش چالش از ریزش زمین و خطرها فرار کن و در پایان تاج را نگه دار."],"kebab":["همکاری",3,3,"با هم ۸ سفارش درست تحویل دهید. قطع برق و دیرکرد مشتری را مدیریت کنید."],"neon":["ورزشی",2,4,"با راکت نورانی از دروازه‌ات محافظت کن. هر گل خورده یک امتیاز کم می‌کند."],"express":["همکاری",15,5,"۱۵ دقیقه برای باز کردن قفل پنج واگن دارید. هر گوشی فقط یک بخش از معما را می‌بیند."],"beat":["موسیقی",2,6,"اجرای کوتاه هر قطعه را به خاطر بسپار و بعد آهنگ و نوازنده را تشخیص بده."],"build":["مهارت",2,7,"جرثقیل را تنظیم کن و بلندترین برج پایدار را بساز. وزن طبقه‌ها و باد تعادل را عوض می‌کنند."],"taxi":["مسابقه",3,8,"مسافر سوار کن و به مقصد هم‌رنگ برسان. درآمد خالص بیشتر برنده است."],"dub":["خلاقیت",3,9,"هر نفر برای نقش خودش یک دیالوگ ضبط می‌کند. اجرای جمع را ببینید و به بهترین صدا رأی بدهید."]};
const cards={
  mind:[0,3,20],midnight:[0,4,12],trust:[0,3,12],isles:[0,3,8],bluff:[0,3,20],vault:[0,2,10],court:[0,5,15],mosaic:[0,4,20],market:[0,3,10],architect:[0,2,12],
  drift:[0,2,8],kooche:[0,2,10],last:[0,2,12],kebab:[0,2,8],neon:[0,2,10],express:[0,3,10],beat:[0,2,20],build:[0,2,8],taxi:[0,2,8],dub:[0,3,12],
  spy:[0,3,30],malak:[4,2,6],ghazi:[0,4,12],naghash:[1,4,16],bomb:[2,3,12],
  mission:[3,4,20],haraj:[4,3,12],battle:[5,2,20],tank:[0,2,8],tank2:[0,2,6]
};
// A curated selection. Only show games enabled in this deployment.
const picks=[
  ['spy','spy-banner.jpg','#041830','همه می‌دونن کجا هستن، جز یه نفر. جاسوس رو پیدا کن!'],
  ['tank2','wind.jpg','#102654','باد رو بسنج و توی نوبتت، ستاره‌ها رو به پرواز دربیار.'],
  ['malak','malak-banner.jpg','#151a35','محله بخر، خونه بساز و با دوستات معامله کن.'],
  ['tank','island.jpg','#052840','گوشی رو بچرخون و توی جزیره به رقابت با دوستات برو.']
];
const hints={
  spy:'با سؤال و جواب، جاسوس جمع رو پیدا کن.',
  malak:'تاس بریز، محله بخر و اجاره بگیر.',
  ghazi:'از خودت دفاع کن و رأی جمع رو بگیر.',
  naghash:'نقاشی کن، دست‌به‌دست کن و حدس بزن.',
  bomb:'قبل از زنگ ساعت یه کلمه بگو و پاس بده.',
  mission:'مأموریتت رو بدون اینکه لو بری انجام بده.',
  haraj:'برای چمدون مرموز مخفیانه قیمت بده.',
  battle:'توی هفت چالش سرعت و حافظه رقابت کن.',
  tank:'توی جزیره با دوستات مسابقه بده.',
  tank2:'باد رو بسنج و نوبتی ستاره پرتاب کن.'
};
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
let currentPreview=null;
function stopPreview(link){
  const active=currentPreview;
  if(!active||(link&&link!==active.link))return;
  clearTimeout(active.timer);
  clearInterval(active.ticker);
  active.node?.remove();
  currentPreview=null;
}
function startPreview(link,id,title,arcade){
  if(currentPreview?.link===link)return;
  stopPreview();
  if(document.hidden||localStorage.lite==='1'||reducedMotion.matches)return;
  const active=currentPreview={link};
  active.timer=setTimeout(()=>{
    if(!link.getClientRects().length)return stopPreview(link);
    const node=active.node=document.createElement(arcade?'iframe':'canvas');
    node.className='reel';
    node.setAttribute('aria-hidden','true');
    if(arcade){
      const url=new URL(link.href);url.searchParams.set('demo','1');
      node.title='پیش‌نمایش '+title;node.tabIndex=-1;
      node.onload=()=>node.classList.add('loaded');
      node.src=url.href;
    }else{
      node.width=600;node.height=325;
      const start=performance.now();
      const draw=()=>paintSample(node,id,(performance.now()-start)/1000);
      draw();
      active.ticker=setInterval(draw,50);
      requestAnimationFrame(()=>node.classList.add('loaded'));
    }
    link.querySelector('.poster').append(node);
    active.timer=setTimeout(()=>stopPreview(link),6500);
  },650);
}
function attachPreview(link,id,title,count,slot,tip){
  const hint=document.createElement('span');
  hint.className='preview';hint.textContent=tip||hints[id];
  link.querySelector('.poster').append(hint);
  link.setAttribute('aria-label',title+' • '+count);
  const start=()=>startPreview(link,id,title,slot!=null);
  const stop=()=>stopPreview(link);
  link.addEventListener('focus',start);
  link.addEventListener('blur',stop);
  link.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')start()});
  link.addEventListener('pointerleave',stop);
  link.addEventListener('click',stop);
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopPreview()});
window.addEventListener('pagehide',()=>stopPreview());
reducedMotion.addEventListener?.('change',()=>stopPreview());
const games=new Map();
for(const link of all('#grid a[data-game]')){
  const id=link.dataset.game,title=link.textContent;
  if(link.dataset.port){
    const target=new URL('/',location.origin);
    target.port=link.dataset.port;
    if(id==='malak')target.hash='malak';
    link.href=target.href;
  }
  const [tile,min,max]=cards[id]||[0,2,30];
  const count=persian(min+' تا '+max+' نفر');
  const [genre,minutes,slot,tip]=meta[id]||[];
  games.set(id,{link,title,count,min,max,genre,minutes,slot});
  if(genre&&!Array.from($('#stylePick').options).some(o=>o.value===genre))$('#stylePick').add(new Option(genre,genre));
  link.innerHTML='<span class="poster"><span class="picture"></span></span><span class="caption"><strong></strong><span class="players">'+icon('people')+count+'</span></span>';
  link.querySelector('strong').textContent=title;
  link.querySelector('.picture').style.backgroundPosition=id.startsWith('tank')?'center':(tile%2)*100+'% '+Math.floor(tile/2)*50+'%';
  if(slot!=null){
    if(slot>=10)link.dataset.collection='thinking';
    const pic=link.querySelector('.picture');
    const sheet=slot>=10?'thinking':'arcade';
    pic.style.background='url(/'+sheet+'.jpg) '+(slot%2)*100+'% '+Math.floor(slot%10/2)*25+'% / 200% 500%';
  }
  if(slot!=null||hints[id])attachPreview(link,id,title,count,slot,tip);
}
const hero=$('#featured'),slides=[],dots=[];
let index=0,animations=[];
function choose(n,direction){
  const next=(n+slides.length)%slides.length;
  if(next===index||slides.length<2)return;
  for(const a of animations)a.cancel();
  animations=[];
  const old=slides[index],current=slides[next];
  const focusOnPlay=old.contains(document.activeElement);
  old.classList.remove('active');old.setAttribute('aria-hidden','true');
  old.querySelector('a').tabIndex=-1;
  dots[index].removeAttribute('aria-current');
  current.classList.add('active');current.removeAttribute('aria-hidden');
  const play=current.querySelector('a');play.tabIndex=0;
  dots[next].setAttribute('aria-current','true');
  if(focusOnPlay)play.focus({preventScroll:true});
  if(current.animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
    const opts={duration:380,easing:'cubic-bezier(.22,.75,.22,1)'};
    old.classList.add('leaving');
    const out=old.animate([{transform:'translateX(0)'},{transform:'translateX('+100*direction+'%)'}],opts);
    out.onfinish=out.oncancel=()=>old.classList.remove('leaving');
    animations=[out,current.animate([{transform:'translateX('+-100*direction+'%)'},{transform:'translateX(0)'}],opts)];
  }
  index=next;
  $('#announce').textContent=current.querySelector('h1').textContent+'، '+persian(index+1)+' از '+persian(slides.length);
}
for(const [id,file,bg,description] of picks){
  if(!games.has(id))continue;
  const {link,title,count}=games.get(id),i=slides.length;
  const slide=document.createElement('article');
  slide.className='slide'+(i===0?' active':'')+(id.startsWith('tank')?' toy':'');
  if(i)slide.setAttribute('aria-hidden','true');
  slide.style.setProperty('--bg',bg);
  slide.innerHTML='<div class="art"></div><div class="shade"></div><div class="details"><div class="eyebrow">'+icon('crown')+'بازی‌های برتر</div><h1></h1><p></p><div class="meta"><a class="action" draggable="false">'+icon('play')+'شروع بازی</a><span class="players">'+icon('people')+count+'</span></div></div>';
  slide.querySelector('.art').style.backgroundImage='url(/'+file+')';
  slide.querySelector('h1').textContent=title;
  slide.querySelector('p').textContent=description;
  const play=slide.querySelector('a');play.href=link.href;play.tabIndex=i?-1:0;play.setAttribute('aria-label','شروع بازی '+title);
  const dot=document.createElement('button');dot.setAttribute('aria-label','نمایش '+title);
  if(!i)dot.setAttribute('aria-current','true');
  dot.onclick=()=>choose(i,i>index?1:-1);
  slides.push(slide);dots.push(dot);
  $('#slides').append(slide);$('#dots').append(dot);
}
hero.hidden=!slides.length;
$('.arrows').hidden=$('#dots').hidden=slides.length<2;
$('#prev').onclick=()=>choose(index-1,-1);
$('#next').onclick=()=>choose(index+1,1);
let start=null,blockClick=false,scrollAt=0;
hero.addEventListener('pointerdown',e=>{
  blockClick=false;
  if(slides.length<2||e.target.closest('button')||e.button!==0||!e.isPrimary)return;
  start={x:e.clientX,y:e.clientY,id:e.pointerId};
});
window.addEventListener('pointerup',e=>{
  if(!start||e.pointerId!==start.id)return;
  const dx=e.clientX-start.x,dy=e.clientY-start.y;start=null;
  if(Math.abs(dx)>40&&Math.abs(dx)>Math.abs(dy)*1.25){
    blockClick=true;const dir=Math.sign(dx);choose(index+dir,dir);
    setTimeout(()=>blockClick=false,300);
  }
});
window.addEventListener('pointercancel',()=>start=null);
hero.addEventListener('click',e=>{if(blockClick){e.preventDefault();e.stopPropagation()}},true);
hero.addEventListener('wheel',e=>{
  const delta=e.shiftKey?e.deltaY:e.deltaX;
  if(slides.length<2||!delta||(!e.shiftKey&&Math.abs(e.deltaY)>Math.abs(delta)))return;
  e.preventDefault();
  if(Date.now()-scrollAt<550||Math.abs(delta)<3)return;
  scrollAt=Date.now();const dir=-Math.sign(delta);choose(index+dir,dir);
},{passive:false});

const code=$('#code'),error=$('#error');
$('#join').onsubmit=event=>{
  event.preventDefault();
  const number=digits(code.value).toUpperCase().replace(/[\s-]/g,'');
  const route=routes[/^[DF][0-9]{5}$/.test(number)?number.slice(0,2):number.length];
  if(!route||!/^(?:\d+|[DF]\d{5})$/.test(number)){
    error.textContent='کد میز روی تلویزیون رو بررسی کن.';
    code.setAttribute('aria-invalid','true');code.focus();return;
  }
  const [address,query]=route;
  const url=typeof address==='number'?new URL('/',location.origin):new URL(address);
  if(typeof address==='number')url.port=address;
  url.searchParams.set(query,number);
  location.assign(url.href);
};
function clearError(){error.textContent='';code.removeAttribute('aria-invalid')}
code.addEventListener('input',clearError);
code.addEventListener('blur',clearError);
$('#focusCode').onclick=()=>code.focus();

const group=$('#group'),query=$('#query'),find=$('#find');
for(let n=2;n<=30;n++){
  if([...games.values()].some(g=>n>=g.min&&n<=g.max))group.add(new Option(persian(n)+' نفر',n));
}
function filter(){
  stopPreview();
  const n=Number(group.value),q=normalize(query.value);
  let count=0;
  for(const {link,title,min,max,genre,minutes} of games.values()){
    const show=(!$('#stylePick').value||genre===$('#stylePick').value||($('#stylePick').value==='thinking'&&link.dataset.collection==='thinking'))&&(!$('#timePick').value||minutes<=Number($('#timePick').value))&&(!n||n>=min&&n<=max)&&normalize(title).includes(q);
    link.hidden=!show;if(show)count++;
  }
  $('#number span').textContent=n?persian(n)+' نفر':'تعداد بازیکن‌ها';
  $('#number').classList.toggle('chosen',!!n);
  $('#empty').hidden=count>0||games.size===0;
}
$('#stylePick').onchange=$('#timePick').onchange=group.onchange=query.oninput=filter;
function toggleSearch(open){
  find.setAttribute('aria-expanded',String(open));
  $('#searchBox').hidden=!open;
  if(open)query.focus();
  else{query.value='';filter();find.focus()}
}
find.onclick=()=>toggleSearch($('#searchBox').hidden);
$('#closeSearch').onclick=()=>toggleSearch(false);
$('#clear').onclick=()=>{group.value=$('#stylePick').value=$('#timePick').value='';toggleSearch(false)};
function lightMode(yes){
  if(yes)stopPreview();
  document.body.classList.toggle('lite',yes);$('#light').setAttribute('aria-pressed',String(yes));
  for(const {link,slot} of games.values())if(slot!=null){const u=new URL(link.href);if(yes)u.searchParams.set('lite','1');else u.searchParams.delete('lite');link.href=u.href}
}
lightMode(localStorage.lite==='1');
$('#light').onclick=()=>{localStorage.lite=localStorage.lite==='1'?'0':'1';lightMode(localStorage.lite==='1')};
$('#lucky').onclick=()=>{const links=all('#grid a:not([hidden])');links[Math.floor(Math.random()*links.length)]?.click()};
const partyGames=[...games.values()].filter(g=>g.slot!=null);$('#showParty').hidden=!partyGames.length;
$('#showParty').onclick=()=>{const entry=partyGames.find(g=>!g.link.hidden)||partyGames[0];const u=new URL(entry.link.href);u.searchParams.set('party','1');location.assign(u)};
function routePage(){
  stopPreview();
  const name=['about','subscription','login'].includes(location.hash.slice(1))?location.hash.slice(1):'games';
  for(const page of all('.page'))page.hidden=page.id!==name;
  for(const a of all('.tabs a,.login')){
    if(a.hash==='#'+name)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
  }
  clearError();
  document.title='دورهمی | '+$('.top [aria-current]').textContent.trim();
  window.scrollTo(0,0);
}
window.addEventListener('hashchange',routePage);
routePage();filter();

// Spatial navigation for TV remotes that send keyboard events.
document.addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;
  const key=e.key,el=document.activeElement;
  if(key==='Escape'){
    if(!$('#searchBox').hidden&&!$('#games').hidden)toggleSearch(false);
    else if($('#games').hidden)location.hash='games';
    else el.blur();
    return;
  }
  if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(key))return;
  const horizontal=key==='ArrowLeft'||key==='ArrowRight';
  if(horizontal&&el.tagName==='INPUT'&&el.value)return;
  const dir=key==='ArrowLeft'||key==='ArrowUp'?-1:1;
  if(horizontal&&!hero.hidden&&!$('#games').hidden&&(hero.contains(el)||el===document.body)){
    e.preventDefault();choose(index-dir,-dir);
    if(el===document.body)slides[index].querySelector('a').focus();
    return;
  }
  const options=all('a[href],button,input,select').filter(node=>node!==el&&node.tabIndex>=0&&node.getClientRects().length&&!node.closest('[aria-hidden=true]'));
  if(el===document.body){
    const target=options.find(node=>node.matches('.slide.active a,.info .action,#grid a'))||options[0];
    if(target){e.preventDefault();target.focus()}return;
  }
  const center=b=>[b.left+b.width/2,b.top+b.height/2];
  const [x,y]=center(el.getBoundingClientRect());
  let best=Infinity,chosen;
  for(const node of options){
    const [xx,yy]=center(node.getBoundingClientRect());
    const along=(horizontal?xx-x:yy-y)*dir,cross=Math.abs(horizontal?yy-y:xx-x);
    if(along<8||horizontal&&cross>70)continue;
    const cost=along+cross*1.6;
    if(cost<best){best=cost;chosen=node}
  }
  if(chosen){e.preventDefault();chosen.focus()}
});


// Silent sample rounds for the ten games that don't expose an arcade demo.
// The card owns its canvas. No game page, session or player data is used.
function paintSample(canvas,id,t){
  const c=canvas.getContext('2d'),tau=Math.PI*2;
  const night='#111930',paper='#fff5de',white='#fff',gold='#ffd362',red='#ff5967',mint='#55f1be',blue='#419aff';
  const unit=n=>Math.min(1,Math.max(0,n));
  const ease=n=>unit(n)**2*(3-2*unit(n));
  const progress=(start,duration)=>ease((t-start)/duration);
  function rect(x,y,w,h,fill,r=0){
    c.fillStyle=fill;
    if(r&&c.roundRect){c.beginPath();c.roundRect(x,y,w,h,r);c.fill()}
    else c.fillRect(x,y,w,h);
  }
  function dot(x,y,r,fill){
    c.fillStyle=fill;c.beginPath();c.arc(x,y,r,0,tau);c.fill();
  }
  function path(points,color,width=0){
    c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
    if(width){c.strokeStyle=color;c.lineWidth=width;c.stroke()}
    else{c.fillStyle=color;c.fill()}
  }
  function label(msg,x,y,size,color=white,width=430){
    c.fillStyle=color;c.font='900 '+size+'px V,Tahoma,sans-serif';
    c.textAlign='center';c.textBaseline='middle';c.fillText(persian(msg),x,y,width);
  }
  function at(x,y,angle,fn){
    c.save();c.translate(x,y);c.rotate(angle);fn();c.restore();
  }
  function plaque(msg,y,w=300,color=gold){
    rect(240-w/2,y-23,w,46,night,21);label(msg,240,y,28,color,w-22);
  }
  function sparkle(x,y,amount){
    if(amount<=0||amount>=1)return;
    for(let i=0;i<14;i++){
      const a=i*tau/14,d=(40+i%3*26)*amount;
      dot(x+d*Math.cos(a),y+d*Math.sin(a),6*(1-amount),[mint,gold,white][i%3]);
    }
  }
  c.save();c.setTransform(canvas.width/480,0,0,canvas.height/260,0,0);
  c.lineCap=c.lineJoin='round';c.direction='rtl';
  const sky=c.createLinearGradient(0,0,480,260);
  sky.addColorStop(0,({spy:'#034b65',malak:'#26645e',ghazi:'#7c354b',naghash:'#187b90',bomb:'#a93530',
    mission:'#164757',haraj:'#5d2864',battle:'#3829a1',tank:'#1681b4',tank2:'#2469b5'})[id]);
  sky.addColorStop(1,night);rect(0,0,480,260,sky);
  for(let i=0;i<55;i++)dot((i*93+t*7)%480,(i*157)%260,1+i%3,'#ffffff25');
  switch(id){
    case 'spy':{
      const flip=progress(2.4,.65);
      label(t<2.8?'همه کلمه رو می‌دونن؟':'جاسوس پیدا شد!',240,38,33,gold);
      for(let i=0;i<3;i++){
        const spy=i===1;
        const f=spy?flip:progress(.25+i*.4,.65);
        at(94+146*i,149+(spy?-12*flip:0)+4*Math.sin(t*3+i),(i-1)*.09,()=>{
          c.scale(Math.max(.02,Math.abs(1-2*f)),1);
          rect(-60,-73,120,158,'#05132488',16);
          rect(-60,-80,120,158,f>.5?(spy?red:paper):'#2866ad',16);
          if(f>.5){label(spy?'🕵️':'✈️',0,-19,58);label(spy?'جاسوس':'فرودگاه',0,40,25,night)}
          else label('؟',0,0,74,gold);
        });
      }
      sparkle(240,136,progress(2.8,1.3));break;
    }
    case 'malak':{
      const route=[];
      for(let i=0;i<8;i++)route.push([43+56*i,214]);
      for(let i=0;i<3;i++)route.push([435,158-56*i]);
      for(let i=0;i<7;i++)route.push([379-56*i,46]);
      for(let i=0;i<2;i++)route.push([43,102+i*56]);
      route.forEach(([x,y],i)=>{
        rect(x-26,y-25,52,51,paper,6);rect(x-25,y-24,50,14,[mint,blue,red,gold,'#ad72ff'][Math.floor(i/3)],4);
        dot(x,y+7,5,'#c7ab81');
      });
      const step=5*unit((t-1.1)/2.3),bounce=Math.sin(Math.PI*(step%1));
      const x=43+56*step,y=214-26*bounce;
      dot(x,224,17,'#503b3044');dot(x,y,18,night);dot(x,y-3,15,red);dot(x-4,y-8,5,white);
      if(t<3.45){
        at(240,130,t<1.1?t*10:0,()=>{
          rect(-36,-36,72,72,white,13);
          for(const [a,b] of [[0,0],[-20,20],[20,20],[-20,-20],[20,-20]])dot(a,b,6,night);
        });
      }else{
        label('سند خریدی!',240,133,33,gold);
        label('🏠',323,210-48*progress(3.45,.6),48);
        sparkle(323,177,progress(3.6,.9));
      }
      break;
    }
    case 'ghazi':{
      rect(0,202,480,58,'#663924');rect(0,205,480,8,'#dc9e53');
      label(t<3.4?'کی کیک رو خورده؟':'حکم صادر شد!',240,36,32,paper);
      rect(265,175,125,28,'#c78645',10);rect(253,191,148,13,'#ecb461',6);
      const strike=progress(2.7,.64);
      at(194,157,-.75+.75*strike+.07*Math.sin(t*5)*(1-strike),()=>{
        rect(-25,-8,165,16,'#c57a31',8);rect(106,-40,64,70,'#945224',9);
        rect(99,-46,78,15,gold,5);rect(99,16,78,15,gold,5);
      });
      rect(40,76,108,116,paper,11);label('🗳️',94,115,41);
      label(Math.min(4,Math.floor(t*1.6))+' رأی',94,163,26,night);
      if(strike===1){sparkle(332,183,progress(3.34,.9));plaque('ظرف‌ها با تو!',137,238)}
      break;
    }
    case 'naghash':{
      rect(25,15,430,230,paper,16);
      for(let i=0;i<14;i++)dot(50+29*i,29,5,'#537089');
      const strokes=[[108,140],[106,63],[150,95],[185,90],[219,93],[268,59],[262,140],[247,174],[212,191],[155,190],[122,174],[108,140]];
      const pos=unit(t/2.5)*(strokes.length-1),i=Math.min(strokes.length-2,Math.floor(pos));
      const tip=strokes[i].map((n,j)=>n+(strokes[i+1][j]-n)*(pos-i));
      path([...strokes.slice(0,i+1),tip],night,7);
      if(t<2.5)label('✏️',tip[0]+15,tip[1]-15,46);
      if(t>2.5){dot(150,129,8,night);dot(218,129,8,night);dot(184,145,7,red)}
      if(t>2.9)for(let k of [-1,1])for(let n of [-1,1])path([[184+k*43,150],[184+k*105,150+n*12]],night,4);
      if(t>3.4){
        const x=365+120*(1-progress(3.4,.4));
        rect(x-62,89,124,80,'#087a6a',18);label('گربه!',x,130,34);
      }
      break;
    }
    case 'bomb':{
      const end=t>=4.5;
      at(240+(end?7*Math.sin(t*50):0),127,.08*Math.sin(t*5),()=>{
        for(let i of [-1,1])dot(i*49,-56,30,gold);
        dot(0,0,87,'#601922');dot(0,0,82,gold);dot(0,0,69,paper);
        for(let i=0;i<12;i++)dot(57*Math.cos(i*tau/12),57*Math.sin(i*tau/12),4,night);
        const a=Math.min(t,4.5)*5;
        path([[-22,-20],[0,0],[47*Math.cos(a),47*Math.sin(a)]],red,7);dot(0,0,7,night);
      });
      label('اسم میوه بگو',240,24,28);
      plaque(end?'وقت تمومه!':['سیب','انار','گیلاس','آلو'][Math.floor(t/1.125)],224,238,end?red:mint);break;
    }
    case 'mission':{
      const rise=progress(.45,1.2);
      rect(74,108,332,125,'#d29649',14);
      path([[74,110],[240,108-97*rise],[406,110]],'#b77a38');
      rect(92,146-125*rise,296,Math.min(83+125*rise,144),paper,11);
      if(rise>.3)label('مأموریت مخفی',240,180-125*rise,27,'#983245');
      if(rise>.64)label('نیما رو بخندون',240,229-125*rise,34,night);
      path([[74,114],[240,186],[406,114],[406,232],[74,232]],'#f7be69');
      dot(240,184,30,'#ba3441');label('★',240,184,30,gold);
      if(t>3.5){plaque('تأیید شد  •  ۳ امتیاز',187,306,mint);sparkle(240,175,progress(3.5,1.1))}
      break;
    }
    case 'haraj':{
      const open=progress(2.6,.85);
      for(let i=0;i<3;i++){
        const show=t>.45+i*.58;
        rect(29+145*i,18,132,52,i===1&&open?gold:night,14);
        label(show?[85,140,110][i]+' سکه':'؟',95+145*i,46,24,i===1&&open?night:white);
      }
      rect(179,89,122,50,'#c2864a',12);rect(192,102,96,32,night,8);
      rect(97,112,286,123,'#a35137',14);rect(105,119,270,100,'#501f37',10);
      if(open){label('👑',240,170-46*open,72);sparkle(240,132,progress(3.1,1.15))}
      rect(98,110+55*open,284,100-48*open,'#b77344',8);
      for(let x of [133,325])rect(x,116+55*open,22,115-55*open,gold,4);
      if(open===1)plaque('فروخته شد!',209,230);
      break;
    }
    case 'battle':{
      const go=t>2.2;
      label(go?'حالا بزن!':'منتظر سبز باش',240,39,35,go?mint:white);
      rect(112,78,256,96,night,45);
      [red,gold,mint].forEach((col,i)=>{
        const lit=i===(go?2:t<1?0:1);
        c.shadowBlur=lit?25:0;c.shadowColor=col;dot(161+i*79,126,31,lit?col:'#323c59');c.shadowBlur=0;
      });
      if(go)for(let i=0;i<2;i++){
        const y=202+i*36;
        rect(63,y-10,352,21,night,10);rect(63,y-10,(i?232:350)*progress(2.4+i*.25,.75),21,i?blue:mint,10);
      }
      if(t>3.6)plaque('آوا برنده شد!',128,269);break;
    }
    case 'tank':
    case 'tank2':{
      const valley=id==='tank2';
      function toy(x,y,color,dir){
        at(x,y,0,()=>{
          c.scale(dir,1);
          rect(-30,-6,60,28,night,12);
          for(let j=-1;j<2;j++)dot(j*17,9,7,'#8293ac');
          rect(-29,-18,58,22,color,8);dot(0,-18,17,color);
          path([[0,-19],[37,valley?-36:-19]],color,12);
          label('★',0,-12,16,white);
        });
      }
      if(valley){
        dot(399,55,33,'#fce190');
        path([[0,166],[98,60],[200,187],[325,73],[480,170],[480,260],[0,260]],'#5365ad');
        path([[0,153],[128,164],[167,229],[301,255],[353,184],[480,167],[480,260],[0,260]],'#b36648');
        path([[0,155],[126,166],[166,230],[302,255],[355,184],[480,169]],'#ffba67',13);
        toy(74,140,mint,1);toy(407,155,red,-1);
        const u=(t%3)/3;
        const star=q=>[110+274*q,106+37*q-302*q*(1-q)];
        for(let j=0;j<u;j+=.055)dot(...star(j),3,white);
        label('★',...star(u),34,gold);
        if(u>.84)sparkle(389,141,(u-.84)/.16);
        plaque('باد  ←',38,128);
      }else{
        rect(19,15,442,230,'#e5bf76',75);rect(30,26,420,208,'#399868',66);
        for(let i=0;i<4;i++){rect(136+i%2*163,48+Math.floor(i/2)*126,45,36,'#965438',5);rect(136+i%2*163,43+Math.floor(i/2)*126,45,36,'#dd9952',5)}
        const u=(t%3)/3,offset=34*Math.cos(u*tau);
        toy(87+94*u,132+offset,mint,1);toy(398-82*u,132-offset,red,-1);
        dot(240,130,23,'#fff4');label('⭐',240,130,33);
        for(let j=0;j<4;j++)dot(121+u*216-j*8,113+offset,6-j,gold);
        if(u>.79)sparkle(319,107,(u-.79)/.21);
      }
      break;
    }
  }
  c.restore();
}
