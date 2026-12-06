const panel=document.querySelector('#panel'), error=document.querySelector('#error');
const catalogueResponse=await fetch('/packs');
if(!catalogueResponse.ok && ['5188','5189'].includes(location.port)){
  const preview=new URL(location.href);preview.port='5190';location.replace(preview.href);
  await new Promise(()=>{});
}
const catalogue=await catalogueResponse.json();
const savedLibrary=()=>JSON.parse(localStorage.getItem('spy-library')||'{}');
let editing=false,audioContext,lastAlarm='',reservation=null,hideSecret=()=>{};
function unlockAudio(){
  const Audio=window.AudioContext||window.webkitAudioContext;
  if(Audio){audioContext??=new Audio();audioContext.resume().catch(()=>{});}
}
document.addEventListener('pointerdown',unlockAudio);
document.addEventListener('keydown',unlockAudio);
function alarm(){
  navigator.vibrate?.([180,80,180]);
  if(audioContext?.state!=='running')return;
  [660,880,990].forEach((frequency,i)=>{
    const tone=audioContext.createOscillator(),gain=audioContext.createGain(),t=audioContext.currentTime+i*.22;
    tone.frequency.value=frequency;gain.gain.setValueAtTime(.001,t);gain.gain.exponentialRampToValueAtTime(.18,t+.025);gain.gain.exponentialRampToValueAtTime(.001,t+.2);
    tone.connect(gain);gain.connect(audioContext.destination);tone.start(t);tone.stop(t+.21);
  });
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)hideSecret();});
window.addEventListener('blur',()=>hideSecret());
const params=new URLSearchParams(location.search);
const tv=params.get('display');
const icons=['🦊','🐼','🐯','🐸','🐱','🐰','🐻','🐨',...Array.from('🐶🐹🐷🐮🐵🦁🐺🦝🐭🐔🐧🐦🦉🐙🦈🐳🐬🐢🐥🦋🐞🐲')];
const colors=['#beaaff','#ffabbb','#f9bf77','#d7ec75','#85dda9','#88cffa'];
const colorNames=['بنفش','صورتی','نارنجی','لیمویی','سبز','آبی'];
const animalNames=['روباه','پاندا','ببر','قورباغه','گربه','خرگوش','خرس','کوالا',...'سگ همستر خوک گاو میمون شیر گرگ راکون موش مرغ پنگوئن پرنده جغد اختاپوس کوسه نهنگ دلفین لاک‌پشت جوجه پروانه کفشدوزک اژدها'.split(' ')];
const modes={classic:'کلاسیک',undercover:'نفوذی',speed:'سریع',survival:'بقا',all:'همه جاسوس',party:'مهمانی شلوغ'};
const packs={places:'مکان‌ها',food:'خوراکی‌ها',sports:'ورزش',iran:'ایران و فرهنگ',cinema:'سینما',adult:'۱۸+ | روابط و قرارها',nightlife:'۱۸+ | شب‌نشینی'};
const talks={free:'بحث آزاد',question:'پرسش نوبتی',clue:'سرنخ نوبتی'};
const titles={lobby:'اتاق انتظار',count:'آماده باش!',reveal:'کارت محرمانه',live:'گفت‌وگو',vote:'رأی‌گیری',meeting:'جلسهٔ اضطراری',chance:'آخرین فرصت',result:'نتیجهٔ دور'};
const fa=n=>Number(n).toLocaleString('fa');
let seat=JSON.parse(sessionStorage.getItem('spy-seat')||'null'),state,last='',busy=false,revision=0,stream,scanId=0;
let origin=location.origin;
if (['localhost','127.0.0.1','[::1]'].includes(location.hostname)) {
  fetch('/join-origin').then(r=>r.json()).then(v=>{origin=v.origin;last='';}).catch(()=>{});
}
function el(tag,text,parent=panel,cls=''){
  const n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;parent.append(n);return n;
}
function stopScan(){scanId++;stream?.getTracks().forEach(t=>t.stop());stream=null;}
function clear(){hideSecret();hideSecret=()=>{};stopScan();panel.replaceChildren();error.textContent='';}
function btn(label,fn,parent=panel,cls=''){
  const b=el('button',label,parent,cls);b.type='button';b.onclick=async()=>{
    if(busy)return; busy=true;revision++;error.textContent='';
    try{await fn();}catch(e){error.textContent=e.message;}finally{busy=false;}
  };return b;
}
function box(title,parent=panel){const b=el('section','',parent,'box');el('h2',title,b);return b;}
function field(label,parent,tag='input'){
  const l=el('label','',parent,'field');el('span',label,l);return el(tag,'',l);
}
function pick(label,items,parent,initial){
  const n=field(label,parent,'select');
  for(const [k,v] of Object.entries(items)){const o=el('option',v,n);o.value=k;}n.value=initial;return n;
}
function num(label,value,min,max,parent){
  const n=field(label,parent);Object.assign(n,{type:'number',value,min,max,required:true});return n;
}
function check(label,on,parent){
  const l=el('label','',parent,'tick');const n=el('input','',l);n.type='checkbox';n.checked=on;l.append(' '+label);return n;
}
function details(label){const d=el('details','');el('summary',label,d);return d;}
function home(){
  clear();const hero=el('section','',panel,'hero');
  const artwork=el('div','',hero,'art');artwork.setAttribute('aria-hidden','true');el('b','',artwork);
  el('h1','جاسوس',hero);el('p','کلمه را می‌دانی یا باید وانمود کنی؟',hero);
  btn('جاسوس  ←  شروع دورهمی روی تلویزیون',()=>enter('',{name:'نمایشگر اتاق',director:true,television:true}),hero,'launch');
  const a=el('div','',panel,'actions home');btn('ورود به بازی',join,a,'primary');btn('ساخت اتاق',()=>create(),a,'secondary');
  const guide=box('چطور بازی کنیم؟');guide.classList.add('guide');
  for(const [icon,text] of [['▣','بازی را روی تلویزیون باز کن'],['▦','کد اتاق را با گوشی اسکن کن'],['◈','کارتت را ببین و جاسوس را پیدا کن']]){
    const item=el('div','',guide);el('b',icon,item);el('span',text,item);
  }
}
function profile(parent,codeInput){
  const name=field('نام نمایشی',parent);name.maxLength=24;name.autocomplete='nickname';
  let avatar=0,color=0,heldAvatar=-1,roomCode='',refreshing=false;
  reservation=null;
  const normalized=()=>codeInput?.value.trim().replace(/[۰-۹]/g,x=>x.charCodeAt(0)-1776)||'';
  async function reserve(i){
    const c=normalized();
    if(!/^\d{6}$/.test(c))throw Error('اول کد اتاق را وارد کن');
    const ticket=await request('/'+c+'/reserve',{avatar:i,reservation});
    reservation=ticket.reservation;heldAvatar=i;roomCode=c;
  }
  function choices(label,values,names,changed,swatches){
    el('p',label,parent,'hint');const row=el('div','',parent,'picks');
    values.forEach((v,i)=>{
      const b=btn(swatches?'':v,async()=>{if(codeInput && !swatches)await reserve(i);changed(i);[...row.children].forEach((x,j)=>x.setAttribute('aria-pressed',j===i));},row,'pick');
      if(!swatches)b.dataset.avatar=i;b.setAttribute('aria-label',names[i]);b.setAttribute('aria-pressed',i===0);
      if(swatches)el('span','',b,'swatch').style.background=v;
    });
  }
  choices('آواتار',icons,animalNames,i=>avatar=i,false);choices('رنگ کارت',colors,colorNames,i=>color=i,true);
  if(codeInput){
    async function sync(){
      if(!parent.isConnected)return;
      const c=normalized();
      if(c!==roomCode){reservation=null;heldAvatar=-1;roomCode=c;}
      if(/^\d{6}$/.test(c) && !busy && !refreshing){
        refreshing=true;
        try{
          if(reservation)await reserve(heldAvatar);
          const used=await request('/'+c+'/avatars');
          if(c===normalized()){
            const buttons=[...parent.querySelectorAll('[data-avatar]')];
            buttons.forEach((b,i)=>b.disabled=used.includes(i) && i!==heldAvatar);
            if(buttons[avatar]?.disabled)avatar=buttons.findIndex(b=>!b.disabled);
            buttons.forEach((b,i)=>b.setAttribute('aria-pressed',i===avatar));
          }
        }catch{heldAvatar=-1;reservation=null;}finally{refreshing=false;}
      }
      setTimeout(sync,1300);
    }
    sync();
  }
  return ()=>({name:name.value,avatar,color,reservation});
}
async function request(path,data){
  const r=await fetch('/rooms'+path,{method:data?'POST':'GET',headers:{'Content-Type':'application/json','X-Seat':seat?.token||''},body:data&&JSON.stringify(data)});
  if(!r.ok)throw Error((await r.text()).replace(/^"|"$/g,'')||'دریافت اطلاعات ممکن نشد');return r.json();
}
async function enter(path,body){
  const ticket=await request(path,body);seat=ticket;sessionStorage.setItem('spy-seat',JSON.stringify(seat));
  history.replaceState(null,'',location.pathname);clear();last='';await refresh();
}
function head(title){clear();btn('→  بازگشت',home,panel,'back');el('h1',title);}
function join(){
  head('ورود به بازی');const b=box('اتاق دوستان');const code=field('کد شش‌رقمی',b);
  code.inputMode='numeric';code.maxLength=6;code.value=params.get('join')||'';
  scanControls(b,code);const get=profile(box('کارت بازیکن'),code);
  btn('ورود به اتاق',()=>{const c=code.value.trim().replace(/[۰-۹]/g,x=>x.charCodeAt(0)-1776);if(!/^\d{6}$/.test(c))throw Error('کد شش‌رقمی اتاق را وارد کن');return enter('/'+c+'/join',get());},panel,'primary');
}
function create(config=null){
  if(config){editing=true;clear();el('h1','تنظیمات اتاق');btn('بازگشت',()=>{editing=false;last='';show(state);});}else head('ساخت اتاق');
  const b=box('میزبان اتاق');const role=pick('نقش من',{player:'میزبان و بازیکن',director:'فقط گرداننده'},b,'player');
  const get=profile(b);b.hidden=!!config;const rules=box('تنظیمات بازی');const g=el('div','',rules,'grid');
  const mode=pick('حالت بازی',modes,g,'classic'),talk=pick('گفت‌وگو',talks,g,'free');
  const capacity=num('ظرفیت بازیکن',12,3,30,g),spies=num('تعداد جاسوس',1,1,14,g);
  const seconds=num('زمان دور (دقیقه)',2,2,20,g),rounds=pick('تعداد دور',{3:'۳ دور',5:'۵ دور',10:'۱۰ دور',0:'نامحدود'},g,'3');
  mode.onchange=()=>{seconds.min=mode.value==='speed'?1:2;seconds.max=mode.value==='speed'?2:20;seconds.value=Math.max(+seconds.min,Math.min(+seconds.max,+seconds.value));};
  const library=savedLibrary();
  const packBox=box('کتابخانهٔ کلمات');const list=el('div','',packBox,'pack-list');let pk=[];
  const selected=new Set(config?.packs||['places']);
  function drawPacks(){
    list.replaceChildren();pk=Object.keys({...catalogue,...library}).map(k=>[k,check(packs[k]||k,selected.has(k),list)]);
    pk.forEach(([k,n])=>n.onchange=()=>n.checked?selected.add(k):selected.delete(k));
  }
  drawPacks();
  const editor=el('details','',packBox);el('summary','ساخت یا ویرایش بسته',editor);
  const options=()=>Object.fromEntries(Object.keys({...catalogue,...library}).map(k=>[k,packs[k]||k]));
  const source=pick('انتخاب بسته',{new:'بستهٔ تازه',...options()},editor,'new');
  const name=field('نام بسته',editor),words=field('هر خط یک کلمه یا دو کلمهٔ مشابه با جداکنندهٔ |',editor,'textarea');
  words.rows=6;
  source.onchange=()=>{name.value=source.value==='new'?'':(packs[source.value]||source.value);words.value=source.value==='new'?'':(library[source.value]||catalogue[source.value]).join('\n');};
  btn('ذخیرهٔ بسته',()=>{
    const k=source.value==='new'?name.value.trim():source.value;
    if(!k || k.length>60 || ['new','__proto__','constructor','prototype'].includes(k))throw Error('نام معتبر انتخاب کن');
    const lines=words.value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
    if(!lines.length || lines.length>300)throw Error('بین یک تا ۳۰۰ ردیف وارد کن');
    const pairs=lines.map((x,i)=>x.includes('|')?x:x+'|'+(lines[(i+1)%lines.length].split('|')[0]));
    if(pairs.some(x=>x.split('|').length!==2 || x.split('|').some(w=>!w.trim() || w.length>70)))throw Error('ردیف نامعتبر در بسته');
    library[k]=pairs;localStorage.setItem('spy-library',JSON.stringify(library));selected.add(k);drawPacks();
    if(![...source.options].some(o=>o.value===k)){const o=el('option',k,source);o.value=k;}source.value=k;source.onchange();editor.open=false;
  },editor);
  btn('حذف بستهٔ شخصی یا بازگرداندن بستهٔ اصلی',()=>{
    const k=source.value;
    if(!Object.hasOwn(library,k))throw Error('این بسته تغییر ذخیره‌شده‌ای ندارد');
    if(!window.confirm('تغییرات ذخیره‌شدهٔ این بسته پاک شود؟'))return;
    delete library[k];localStorage.setItem('spy-library',JSON.stringify(library));
    if(!catalogue[k]){selected.delete(k);source.selectedOptions[0].remove();}
    source.value='new';source.onchange();drawPacks();
  },editor);
  const d=details('نقش‌ها و امکانات دور');const flags={};
  for(const [k,v,on] of [['voting','رأی‌گیری',true],['quick','تشخیص سریع'],['guess','حدس زودهنگام جاسوس'],['chance','آخرین فرصت پس از شناسایی',true],['category','نمایش دسته به جاسوس'],['allies','معرفی جاسوس‌ها به یکدیگر'],['revealOut','افشای نقش حذف‌شده'],['meeting','جلسهٔ اضطراری با درخواست اکثریت']])flags[k]=check(v,!!on,d);
  const score=el('div','',details('امتیازدهی'),'grid'),points={};
  for(const [k,v,n] of [['votePoints','رأی صحیح',100],['quickPoints','تشخیص سریع',250],['guessPoints','حدس صحیح',300],['survivalPoints','بقا',200]])points[k]=num(v,n,0,1000,score);
  if(config){
    mode.value=config.mode;mode.onchange();seconds.value=config.seconds/60;rounds.value=config.rounds;capacity.value=config.capacity;spies.value=config.spies;talk.value=config.talk;
    Object.entries(flags).forEach(([k,n])=>n.checked=config[k]);Object.entries(points).forEach(([k,n])=>n.value=config[k]);
  }
  btn(config?'ذخیرهٔ تنظیمات':'ساخت اتاق بازی',async()=>{
    for(const n of panel.querySelectorAll('input[type=number]'))if(!n.reportValidity())return;
    const settings={mode:mode.value,talk:talk.value,capacity:+capacity.value,spies:+spies.value,rounds:+rounds.value,seconds:Math.round(+seconds.value*60),packs:pk.filter(([,n])=>n.checked).map(([k])=>k)};
    for(const [k,n] of Object.entries(points))settings[k]=+n.value;
    for(const [k,n] of Object.entries(flags))settings[k]=n.checked;
    if(config){
      const updated=await request('/'+seat.code+'/play',{action:'settings',round:0,settings,library});
      editing=false;last='';show(updated);return;
    }
    return enter('',{...get(),director:role.value==='director',settings,library});
  },panel,'primary');
}
function scanControls(parent,input){
  const area=el('div','',parent);const upload=el('input','',area);upload.type='file';upload.accept='image/*';upload.setAttribute('capture','environment');upload.hidden=true;
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true});
  function decode(source,w,h){
    const scale=Math.min(1,1000/Math.max(w,h));canvas.width=w*scale;canvas.height=h*scale;
    ctx.drawImage(source,0,0,canvas.width,canvas.height);const frame=ctx.getImageData(0,0,canvas.width,canvas.height);
    const raw=jsQR(frame.data,frame.width,frame.height)?.data;if(!raw)return false;
    let value=raw;try{value=new URL(raw).searchParams.get('join')||'';}catch{}
    if(!/^\d{6}$/.test(value))return false;
    input.value=value;stopScan();video.hidden=true;return true;
  }
  const video=el('video','',area);video.hidden=true;video.playsInline=true;video.muted=true;
  btn('اسکن کد QR',async()=>{
    if(!navigator.mediaDevices?.getUserMedia){upload.click();return;}
    stopScan();const id=scanId;
    try{stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'}});
      if(!area.isConnected || id!==scanId){stopScan();return;}
      video.srcObject=stream;video.hidden=false;await video.play();
      function read(){if(id!==scanId)return;if(video.videoWidth && decode(video,video.videoWidth,video.videoHeight))return;setTimeout(read,180);}read();
    }catch{stopScan();video.hidden=true;error.textContent='می‌توانی عکس کد را انتخاب کنی یا کد اتاق را بنویسی.';}
  },area);
  btn('انتخاب عکس کد',()=>upload.click(),area);
  upload.onchange=async()=>{if(!upload.files[0])return;const url=URL.createObjectURL(upload.files[0]);try{
    const img=new Image();img.src=url;await img.decode();if(!decode(img,img.width,img.height))throw Error();error.textContent='';
  }catch{error.textContent='کد اتاق در تصویر خوانده نشد.';}finally{URL.revokeObjectURL(url);upload.value='';}};
}
function stat(parent,label,value){const s=el('div',label,parent,'stat');return el('strong',value,s);}
const ballot={key:null,choice:null};
function show(next){
  const focusedCandidate=document.activeElement?.dataset.candidate;
  const submitFocused=document.activeElement?.classList.contains('vote-submit');
  const key=JSON.stringify(next);state=next;if(key===last)return;last=key;clear();
  document.body.classList.toggle('public',!!tv || !!(next.television && next.director));
  const code=tv||seat.code, c=next.settings, me=next.players.find(p=>p.id===next.id);
  const title=next.phase==='result' && c.rounds===next.number?'جدول نهایی':titles[next.phase];
  el('h1',title);
  const widgets=el('div','',panel,'stats');stat(widgets,'کد اتاق',code);
  stat(widgets,'بازیکنان',fa(next.players.length)+' / '+fa(c.capacity));
  stat(widgets,next.phase==='lobby'?'آماده':'دور',fa(next.phase==='lobby'?next.readyCount:next.number));
  if(!['lobby','result'].includes(next.phase))stat(widgets,'زمان مانده','').id='timer';
  const actions=el('div','',panel,'actions');
  function act(action,extra={}){return request('/'+code+'/play',{action,round:next.number,...extra}).then(show);}
  if(next.phase==='lobby'){
    const b=box('دعوت به اتاق');const url=origin+'/?join='+code;
    const qr=qrcode(0,'M');qr.addData(url);qr.make();
    const img=el('img','',b,'qr');img.src=qr.createDataURL(5,4);img.alt='کد QR ورود به اتاق '+code;
    el('p','دوربین گوشی را روی کد بگیر یا کد شش‌رقمی را در صفحهٔ ورود بنویس.',b);
    if(!tv){const link=el('a','باز کردن نمایشگر عمومی',b,'link');link.href='/?display='+code;link.target='_blank';link.rel='noopener';}
    if(me && !me.ready)btn('آماده‌ام',()=>act('ready'),actions,'primary');
    if(next.host && !(next.television && next.director))btn('تنظیمات اتاق',()=>create(c),actions);
    if(next.host && next.canStart)btn('شروع بازی',()=>act('start'),actions,'primary');
    el('p',modes[c.mode]+' · '+talks[c.talk]+' · حداقل '+fa(Math.max(3,2*c.spies+1))+' بازیکن آماده');
    if(next.director)el('p','تو گردانندهٔ این اتاقی.');
  }
  if(next.card){
    const b=box('کارت محرمانهٔ من');const content=el('div','',b);
    const toggle=btn('نمایش کارت',()=>{
      if(content.childElementCount){hideSecret();return;}
      el('strong',next.card.word||'تو جاسوسی',content,'secret');
      if(next.card.category)el('p','دستهٔ کلمه '+(packs[next.card.category]||next.card.category),content);
      if(next.card.allies?.length)el('p',next.card.allies.join('، '),content);
      toggle.textContent='پنهان کردن';timer=setTimeout(hideSecret,4000);
    },b,'secondary');
    let timer;hideSecret=()=>{clearTimeout(timer);content.replaceChildren();toggle.textContent='نمایش کارت';};
  }
  if(next.finalVote && next.phase==='vote'){
    const banner=box(next.voted?'گفت‌وگو تمام شد':'زمان تمام شد');banner.classList.add('ballot');
    el('p',next.submitted?'رأی تو ثبت شد.':'اکنون با گوشی رأی بدهید.',banner);
    const event=code+'-'+next.number;
    if(event!==lastAlarm){lastAlarm=event;alarm();}
  }
  if(next.phase==='live'){
    const b=box(talks[c.talk]);
    if(next.speaker){el('p','نوبت '+next.players.find(x=>x.id===next.speaker)?.name,b);
      if(next.host||next.id===next.speaker)btn('نوبت بعد',()=>act('turn'),b);}
    else el('p','از هم سؤال بپرسید و کلمه را مخفی نگه دارید.',b);
    if(next.partyRule)el('p',next.partyRule,b);
    if(next.host && c.voting)btn('پایان گفت‌وگو و شروع رأی نهایی',()=>act('poll'),actions,'primary');
    if(me && !me.eliminated && c.meeting && !next.meetingUsed && !next.requested)btn('درخواست جلسهٔ اضطراری',()=>act('meeting'),b);
  }
  if(next.canQuick){
    const b=box('تشخیص سریع');
    const choices=next.players.filter(p=>p.id!==next.id && !p.eliminated).map(p=>[p.id,p.name]);
    const target=pick('بازیکن',Object.fromEntries(choices),b,choices[0]?.[0]);
    btn('تأیید اتهام',()=>act('quick',{target:target.value}),b);
  }
  if(next.phase==='vote'){
    const active=next.players.filter(p=>!p.eliminated);
    const count=stat(widgets,'رأی‌های ثبت‌شده',fa(next.votesCount)+' از '+fa(active.length));
    const progress=el('progress','',count.parentElement,'vote-progress');
    progress.max=active.length;progress.value=next.votesCount;progress.setAttribute('aria-label','پیشرفت رأی‌گیری');
    if(me && !me.eliminated && !next.submitted){
      const b=box('به چه کسی مشکوکی؟'),grid=el('div','',b,'vote-grid');
      const choices=active.filter(p=>p.id!==me.id).concat({id:'',name:'رأی سفید'});
      const key=code+'/'+next.number+'/'+me.id;
      if(ballot.key!==key){ballot.key=key;ballot.choice=null;}
      const confirm=btn('ثبت رأی محرمانه',()=>act('vote',{target:ballot.choice||null}),b,'primary vote-submit');
      confirm.disabled=ballot.choice===null;
      for(const player of choices){
        const card=btn('',()=>{
          ballot.choice=player.id;
          grid.querySelectorAll('button').forEach(button=>button.setAttribute('aria-pressed',button===card));
          confirm.disabled=false;
        },grid,'vote-card');
        card.dataset.candidate=player.id;card.setAttribute('aria-pressed',ballot.choice===player.id);
        const icon=el('span',player.id?icons[player.avatar]:'○',card,'avatar');
        icon.setAttribute('aria-hidden','true');if(player.id)icon.style.background=colors[player.color];
        el('span',player.name,card,'candidate-name');
      }
      if(focusedCandidate!==undefined){
        [...grid.children].find(card=>card.dataset.candidate===focusedCandidate)?.focus({preventScroll:true});
      }else if(submitFocused)confirm.focus({preventScroll:true});
    }
  }
  if(next.canGuess){const b=box('حدس جاسوس');const guess=field('کلمهٔ مخفی',b);btn('ثبت حدس نهایی',()=>act('guess',{guess:guess.value}),b);}
  if(next.result){const b=box('کلمهٔ دور');el('strong',next.result.word,b,'secret');el('p','جاسوس‌ها · '+next.players.filter(p=>next.result.spies.includes(p.id)).map(p=>p.name).join('، '),b);
    if(next.host && next.canStart)btn('دور بعد',()=>act('start'),actions,'primary');}
  const roster=box(next.result?'جدول امتیازها':'بازیکنان');const list=el('div','',roster,'roster');
  for(const p of [...next.players].sort((a,b)=>(b.score||0)-(a.score||0))){
    const row=el('div','',list,'person');el('span',icons[p.avatar],row,'avatar').style.background=colors[p.color];
    el('strong',p.name+(p.id===next.id?' (تو)':''),row);
    el('small',next.result?fa(p.score)+' امتیاز':p.eliminated?'حذف شده '+(p.role||''):next.phase==='lobby'?(p.ready?'آماده':'در انتظار'):'در بازی',row);
  }
  if(next.phase==='result' && !tv)btn('بازگشت به خانه',()=>{sessionStorage.removeItem('spy-seat');location.href='/';});
  updateClock();
}
function updateClock(){const t=document.querySelector('#timer');if(t){const s=Math.max(0,Math.ceil((Date.parse(state.until)-Date.now())/1000));
    const total=({live:state.settings.seconds,count:10,reveal:5,vote:30,meeting:30,chance:30})[state.phase]||1;
    t.parentElement.style.setProperty('--remaining',Math.min(100,100*s/total)+'%');
    t.parentElement.classList.toggle('ending',s<=10);
    t.textContent=fa(Math.floor(s/60))+'：'+String(s%60).padStart(2,'0').replace(/\d/g,d=>'۰۱۲۳۴۵۶۷۸۹'[d]);}}
async function refresh(){const version=revision;const next=await request(tv?'/'+tv+'/display':'/'+seat.code);if(version===revision && !editing)show(next);}
async function poll(){if((tv||seat) && !busy && !editing){try{await refresh();}catch(e){error.textContent=e.message;}}setTimeout(poll,700);}
if(tv)document.body.classList.add('public');
if(!tv && params.has('join') && params.get('join')!==seat?.code){seat=null;join();}
else if(!tv && !seat)home();
else if(!tv)btn('بازگشت به صفحهٔ اول',()=>{sessionStorage.removeItem('spy-seat');location.href='/';});
setInterval(updateClock,250);poll();window.addEventListener('pagehide',stopScan);

