import {paint,colors,faces,music,unlock,playClip,silence} from './stage.js'
const $=q=>document.querySelector(q),root=$('#root'),params=new URLSearchParams(location.search)
const config=await fetch('/config').then(r=>r.json()),get=id=>config.catalog.find(g=>g.id===id)
const game=get(config.game),lite=params.has('lite'),code=params.get('room')
const home=location.port?location.protocol+'//'+location.hostname+':'+config.hub+'/':'/all'
const esc=x=>String(x??'').replace(/[<>&"']/g,ch=>'&#'+ch.charCodeAt(0)+';')
const fa=x=>String(x).replace(/\d/g,d=>'۰۱۲۳۴۵۶۷۸۹'[d])
const clock=n=>fa(Math.floor(Math.max(n,0)/60)+':'+String(Math.ceil(Math.max(0,n))%60).padStart(2,'0'))
const key='table-'+(code||'host'),profile=JSON.parse(localStorage.arcadeProfile||'{"wins":0,"played":0,"coins":0,"items":[0,1,2,3],"avatar":0}')
const save=()=>localStorage.arcadeProfile=JSON.stringify(profile)
let ws,seat,state,screen='',notice,qr='',muted=false,rec,recordTimer,tilt=false,clipStream
function toast(m){const t=$('#toast');t.hidden=false;t.textContent=m;clearTimeout(notice);notice=setTimeout(()=>t.hidden=true,3200)}
function send(k,v){if(ws?.readyState===1)ws.send(JSON.stringify({k,v}))}
const button=(k,title,v='',cls='')=>`<button type="button" class="${cls}" data-k="${k}" data-v="${esc(v)}">${esc(title)}</button>`
const art=g=>`<div class="art${g.prefix?' thinking-art':''}" style="background-position:${g.slot%2*100}% ${Math.floor(g.slot%10/2)*25}%"></div>`
const head=`<header><a href="${home}">⚄ دورهمی</a><a href="${home}">همهٔ بازی‌ها ←</a></header>`
const info=g=>fa(g.min+' تا '+g.max+' نفر  •  '+g.genre+'  •  '+Math.ceil(g.time/60)+' دقیقه')
const color=p=>colors[['drift','taxi'].includes(state.game)?p.paint??p.id:state.game==='kooche'&&p.team!=null?p.team:p.id]
const tag=(p,tail='')=>`<span class="tag" style="--c:${color(p)}">${faces[p.avatar]} ${esc(p.name)} ${p.offline?' • قطع':''} ${tail}</span>`
const soundBtn=()=>button('sound',muted?'فعال کردن صدا':'قطع صدا')
function preview(){
 document.title=game.name+' | دورهمی';root.className=''
 if(!code){
  root.innerHTML=head+`<section class="hero"><div class="copy"><strong class="gold">${info(game)}</strong><h1>${game.name}</h1><p>${game.goal}</p><small>${game.tip}</small><div class="actions">${button('create',params.has('party')?'ساخت لیگ روی تلویزیون':'ساخت میز روی تلویزیون','','primary')}${button('manual','ورود با کد')}</div></div>${art(game)}</section>`
 }else{
  root.innerHTML=`<form class="join" id="join">${art(game)}<h2>${game.name} • <b dir="ltr">${esc(code)}</b></h2>
  <input id="name" autocomplete="nickname" aria-label="نام بازیکن" placeholder="نام تو" maxlength="16" required value="${esc(profile.name)}">
  <label>آواتار <select id="avatar">${faces.map((a,i)=>`<option value="${i}" ${profile.avatar===i?'selected':''}>${a} ${profile.items.includes(i)?'':' • ۵ سکه'}</option>`).join('')}</select></label>
  <details><summary>گاراژ و فروشگاه</summary><label>رنگ ماشین <select id="paint"><option value="-1">خودکار</option>${['قرمز','آبی','زرد','سبز','بنفش','نارنجی','صورتی','لیمویی','فیروزه‌ای','هلویی','یاسی','سفید'].map((a,i)=>`<option value="${i}" ${profile.paint===i?'selected':''}>${a}</option>`).join('')}</select></label>
  <label>طرح بدنه <select id="skin">${['کلاسیک','خط سفید','طلایی'].map((a,i)=>`<option value="${i}" ${profile.skin===i?'selected':''}>${a} ${!i||profile.items.includes(20+i)?'':' • ۵ سکه'}</option>`).join('')}</select></label><small>اگر رنگ تکراری باشد رنگ آزاد می‌گیری.</small></details>
  <small>سطح ${fa(1+Math.floor(profile.played/5))} • 🏅 ${fa(profile.wins)} برد • ${fa(profile.coins)} سکه</small>
  <button class="primary">پیوستن به میز</button><a href="${home}">بازگشت به فهرست</a></form>`
  $('#join').onsubmit=e=>{
   e.preventDefault();profile.name=$('#name').value.trim();const a=Number($('#avatar').value)
   const skin=Number($('#skin').value)
   profile.paint=Number($('#paint').value)
   const purchases=[a,...(skin?[20+skin]:[])].filter(i=>!profile.items.includes(i))
   if(purchases.length){
    const price=5*purchases.length
    if(profile.coins<price)return toast('برای خرید '+fa(price)+' سکه لازم داری')
    if(!confirm(fa(price)+' سکهٔ بازی برای خرید خرج می‌کنی؟'))return
    profile.coins-=price;profile.items.push(...purchases)
   }
   profile.skin=skin;profile.avatar=a;save();ws.send(JSON.stringify({k:'join',name:profile.name,avatar:a,code,skin,paint:profile.paint}))
  }
 }
}
function connect(){
 ws=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/play')
 ws.onopen=()=>{
  const saved=JSON.parse(sessionStorage.getItem(key)||'null')
  if(saved)ws.send(JSON.stringify({...saved,k:'resume'}))
  else preview()
 }
 ws.onmessage=e=>{
  const d=JSON.parse(e.data)
  if(d.error)return toast(d.error)
  if(d.reset){
   sessionStorage.removeItem(key);seat=state=null;screen='';qr='';preview();toast(d.reset);return
  }
  if(d.seat){seat=d.seat;sessionStorage.setItem(key,JSON.stringify(seat));screen=''}
  if(d.change!=null)seat.id=d.change
  if(d.audio&&!muted)playClip(d.audio)
  if(d.state&&seat){state=d.state;render()}
 }
 ws.onclose=()=>{toast('در حال اتصال دوباره…');setTimeout(connect,1400)}
}
function admin(g){
 const r=state
 return `<div class="toolbar"><select id="select" aria-label="تغییر بازی">${config.catalog.map(q=>`<option value="${q.id}" ${q===g?'selected':''} ${r.players.length>q.max?'disabled':''}>${q.name} · ${fa(q.min+'–'+q.max)}</option>`).join('')}</select>
 <button data-k="party" aria-pressed="${r.party}">🏆 لیگ خودکار</button>
 <button class="primary" data-k="start" ${r.players.length<g.min?'disabled':''}>${r.party?'شروع لیگ':'شروع بازی'}</button></div>
 ${r.party?'<small>تا ۵ بازی متناسب با تعداد شما، پشت سر هم با جدول امتیاز مشترک.</small>':''}`
}
function lobby(g,tv,boss){
 const r=state,q=qrcode(0,'M')
 if(tv&&!qr){q.addData(seat.url);q.make();qr=q.createDataURL(7,28)}
 root.innerHTML=(tv?head:'')+`<section class="lobby"><div class="board"><div class="row spread"><h1>${g.name}</h1><strong class="gold">${info(g)}</strong></div>
 <p>${g.goal}</p><small>${g.tip}</small><h3>بازیکن‌ها • ${fa(r.players.length)} نفر</h3>
 <div class="roster">${r.players.map(p=>tag(p,(p.id===r.captain?' 👑':'')+(boss&&p.offline?button('remove','حذف',p.id):''))).join('')||'منتظر اولین بازیکن…'}</div>
 ${boss?admin(g):'<p>منتظر شروع بازی…</p>'}
 ${tv?'<div>'+soundBtn()+'</div>':boss?'<small>ریموت میز دست توست. بازی را انتخاب و شروع کن.</small>':''}</div>
 ${tv?`<aside class="invite"><img src="${qr}" alt="کد ورود با گوشی"><strong dir="ltr">${seat.code}</strong><p>با گوشی اسکن کنید</p><small>${esc(seat.url)}</small></aside>`:''}</section>`
}
function result(g,tv,boss,p){
 const r=state,ps=r.players.slice().sort((a,b)=>b.score-a.score)
 const winners=ps.filter(q=>q.score===ps[0].score)
 const team=r.s.coop??(g.genre==='همکاری'),title=team?(r.won?'برد گروهی':'دوباره تلاش کنید'):winners.length===ps.length?'مساوی':winners.map(q=>q.name).join(' و ')
 if(p&&profile.last!==seat.code+'-'+r.round){
  profile.last=seat.code+'-'+r.round;profile.played++;profile.coins+=p.points
  if(p.points===5)profile.wins++
  save()
 }
 const top=Math.max(...ps.map(q=>q.total))
 root.innerHTML=`<section class="result"><div class="cup">${team&&!r.won?'⏱️':'🏆'}</div><h2>${g.name} • ${esc(r.done)}</h2><h1 class="champ">${esc(title)}</h1>
 ${r.party&&!r.queue.length?'<h2>قهرمان لیگ • '+esc(ps.filter(q=>q.total===top).map(q=>q.name).join(' و '))+'</h2>':''}</section>
 <div class="score">${ps.sort((a,b)=>b.total-a.total).map(q=>tag(q,`<b>${fa(q.score)}</b> • لیگ ${fa(q.total)}`)).join('')}</div>
 ${p?'<p>این دور '+fa(p.points)+' سکه گرفتی.</p>':''}
 <div class="actions">${boss?button('lobby','بازگشت به لابی')+(!r.queue.length?button('start','دوباره','','primary'):button('next','مرحله بعد','','primary')):''}<b id="next"></b><a href="${home}">فهرست سایت</a></div>`
}
function render(){
 const r=state,g=get(r.game),p=r.players[seat.id],tv=seat.id==null,boss=tv||r.captain===seat.id
 const id=[r.s.penalty?.index,r.phase==='ready'?'play':r.phase,g.id,r.round,boss,r.paused,muted,p?.out,r.s.stage,r.s.round].join('/')
 if(!tv&&!p)return
 if(tv&&r.phase==='result'&&screen!==id&&!muted)music({game:'prize',round:r.round,s:{},players:[]})
 if(!tv&&r.phase==='lobby')root.className='phone'
 if(id!==screen||r.phase==='lobby'){
  if(tv&&r.game==='dub'&&(r.phase!=='play'||r.paused))playClip(null)
  touching=false;vec=[0,0];if(r.game!=='drift')tilt=false
  if(rec&&rec.state==='recording'&&(r.phase!=='play'||r.s.stage!=='record'))stopRecord(false)
  screen=id;document.title=g.name+' | دورهمی'
  root.className=tv?'':'phone'
  if(r.phase==='lobby')lobby(g,tv,boss)
  else if(r.phase==='result')result(g,tv,boss,p)
  else if(tv){
   root.className='tv'
   root.innerHTML=`<header><h2>${g.name}</h2><b id="status"></b><b id="time"></b><div class="row">${soundBtn()}${button('pause',r.paused?'ادامه':'مکث')}${button('lobby','لابی')}</div></header>
   <div class="stage"><canvas id="board" width="1400" height="784"></canvas><div class="veil"></div></div><div class="roster" id="scores"></div>`
  }else controls(g,p,boss)
 }
 if(r.phase==='result'){
  if(r.queue.length)$('#next').textContent=r.players.some(q=>q.offline)?'منتظر اتصال دوباره':'بعدی • '+get(r.queue[0]).name+' • '+fa(Math.ceil(r.delay))
  return
 }
 if(r.phase==='lobby')return
 const remaining=g.prefix?Math.min(g.time-r.t-(r.s.penalty||0),r.s.until-r.t):g.id==='dub'?(r.s.stage==='record'?70-r.t:r.s.stage==='vote'?r.s.until-r.t:r.s.start+r.players.length*6-r.t):g.time-r.t
 $('#time').textContent=r.paused?'مکث':r.phase==='ready'?fa(Math.ceil(r.delay)):clock(Math.ceil(remaining))
 if(tv){
  const veil=$('.veil');veil.hidden=r.phase!=='ready'&&!r.paused
  if(!veil.hidden)veil.innerHTML=`<strong>${r.paused?'مکث':fa(Math.ceil(r.delay))}</strong><h2>${g.goal}</h2><p>${g.tip}</p>`
  const txt=r.players.map(q=>tag(q,`<b>${fa(Math.floor(q.score))}</b>`)).join('')
  if($('#scores').dataset.last!==txt){$('#scores').innerHTML=txt;$('#scores').dataset.last=txt}
  $('#status').textContent=paint($('#board'),r,lite)
  if(!muted&&r.phase==='play'&&!r.paused)music(r)
 }else update(g,p)
}
const moves=['drift','kooche','last','neon','taxi']
function controls(g,p,boss){
 if(g.prefix){
  root.classList.add('thinking-phone')
  root.innerHTML=`<header>${tag(p)}<b id="time"></b>${boss?button('pause',state.paused?'ادامه':'مکث'):''}</header>
    <div class="row spread"><h2>${g.name}</h2><small id="phase"></small></div>
    <section id="decision"></section><details class="rules"><summary>راهنمای بازی</summary><p>${g.goal}</p><p>${g.tip}</p></details>
    ${boss&&state.paused?button('lobby','بازگشت به لابی'):''}`
  return
 }
 const s=state.s
 let html=''
 if(g.id==='kooche'&&s.penalty){
  if([s.penalty.striker,s.penalty.keeper].includes(p.id))html='<div class="actions">'+['بالا','وسط','پایین'].map((a,i)=>button('penalty',a,i,'big')).join('')+'</div>'
 }else if(moves.includes(g.id)&&!p.out){
  const keys={
   drift:[['turbo','توربو'],['slide','دریفت'],['tilt','فرمان حرکتی']],
   kooche:[['shoot','شوت'],['pass','پاس'],['tackle','تکل']],
   last:[['jump','پرش']],neon:[['shield','سپر'],['magnet','آهنربا']],
   taxi:[['upgrade','ارتقا • ۶۰'],['fix','تعمیر • ۱۵']]
  }
  html=`<div class="pad"><div id="stick" style="--c:${color(p)}"><div id="knob"></div></div><div class="keys">${keys[g.id].map(([k,t],i)=>button(k,t,'',i?'':'primary')).join('')}</div></div>`
 }else if(p.out)html=button('vote','باد چپ',-1)+button('vote','باد راست',1)
 else if(g.id==='build')html=button('drop','رها کن','','primary big')+button('swap','تعویض با هزینهٔ یک قطعه')+button('trade','پیشنهاد معاوضه')
 else if(g.id==='kebab')html=button('power','وصل برق')+'<div id="choices">'+s.tables.map(q=>`<div class="order"><b id="q${q.id}"></b>${p.jobs.map(j=>button(j,j,q.id)).join('')}</div>`).join('')+'</div>'
 else if(g.id==='express')html=`<div>${state.private.map(c=>'<p>'+esc(c)+'</p>').join('')}</div>`+(s.lock===p.id?'<input id="pin" maxlength="4" placeholder="رمز چهار رقمی" inputmode="numeric" dir="ltr">'+button('code','باز کردن قفل','','primary'):'')
 else if(g.id==='beat'&&s.round>=4)html=s.kind==='ضرب'?button('tap','ضرب','','primary big'):'<div class="answers">'+s.options.map((a,i)=>button('choose',a,i,'big')).join('')+'</div>'
 else if(g.id==='dub'){
  if(s.stage==='record')html=`<small>تا ۵ ثانیه ضبط می‌شود و روی تلویزیون پخش خواهد شد.</small>${window.isSecureContext&&navigator.mediaDevices&&window.MediaRecorder?button('record','ضبط صدا','','primary big'):'<small>برای ضبط، ورود با HTTPS لازم است. اینجا زیرنویس بنویس.</small>'}<input id="caption" placeholder="متن دیالوگ" maxlength="90">${button('caption','ارسال زیرنویس')}`
  if(s.stage==='vote')html=state.players.filter(q=>q!==p).map(q=>button('vote',q.name,q.id)).join('')
 }
 root.innerHTML=`<header>${tag(p)}<b id="time"></b>${boss?button('pause',state.paused?'ادامه':'مکث'):''}</header><div class="panel ${moves.includes(g.id)?'drive':''}"><h2>${g.name}</h2><b id="private"></b>${html}<small>${g.tip}</small></div>${boss&&state.paused?button('lobby','بازگشت به لابی'):''}`
 if($('#stick'))stick()
}
function blueprint(plan){
 if(!plan?.colors&&!plan?.heights)return ''
 const cells=Array.from({length:9},(_,i)=>{
  const color=plan.colors?.[i],height=plan.heights?.[i]
  const label=[color,height&&fa(height)+' طبقه'].filter(Boolean).join(' • ')
  const fill=({'قرمز':'#ff868f','زرد':'#ffdb6a','آبی':'#83c8ff'})[color]||'#e3edff'
  return '<div style="background:'+fill+'"><b>'+fa(i+1)+'</b><span>'+esc(label)+'</span></div>'
 })
 return '<div class="blueprint" aria-label="نقشهٔ گروه">'+cells.join('')+'</div>'
}
function updateDecision(){
 const ui=state.private,el=$('#decision')
 if(!ui||!el)return
 const locked=state.paused||state.phase!=='play'
 const stamp=JSON.stringify([state.s.turn,ui,locked])
 if(el.dataset.stamp===stamp)return
 el.dataset.stamp=stamp
 $('#phase').textContent=state.paused?'توقف':state.phase==='ready'?'آماده باش':fa(state.s.title)
 const rows=ui.lines.filter(Boolean).map(l=>'<p>'+esc(fa(l))+'</p>').join('')
 const input=ui.input?`<input id="thought" aria-label="${ui.input.label}" placeholder="${ui.input.label}" maxlength="${ui.input.max}" autocomplete="off" ${ui.input.numeric?'dir="ltr" inputmode="numeric"':''}>`:''
 const options=ui.buttons.map(([id,name])=>button('think',fa(name),id,ui.buttons.length===1||id==='send'?'primary':'')).join('')
 el.innerHTML=`<article><h2>${esc(fa(ui.title))}</h2>${rows}${blueprint(ui.plan)}</article>${input}<div class="think-buttons" style="--cols:${ui.grid}">${options}</div>`
 if(locked)el.querySelectorAll('button,input').forEach(b=>b.disabled=true)
}
function update(g,p){
 if(g.prefix)return updateDecision()
 const {s,t,players}=state
 const cd=p.ready>t?' • '+fa(Math.ceil(p.ready-t))+' ثانیه':''
 let m=''
 switch(g.id){
 case 'drift':m='دور '+fa(Math.min(3,1+Math.floor(p.gate/4)))+' • ایست بعدی '+fa(1+p.gate%4)+cd;break
 case 'last':m=p.out?'حذف شدی • رأی بده تا مرحله بعد':s.title+cd;break
 case 'taxi':m=(p.trip?p.trip.who+' • مقصد هم‌رنگ تو':'کنار مسافر توقف کن')+' • '+fa(p.score)+' سکه • سلامت '+fa(p.health);break
 case 'neon':m='امتیاز '+fa(p.score)+cd;break
 case 'kooche':if(s.penalty){
  const q=s.penalty;m=p.id===q.striker?'شوت • کجا می‌زنی؟':p.id===q.keeper?'دروازه‌بان • کجا می‌پری؟':'نوبت '+players[q.striker].name
  if(p.locked)m='انتخاب ثبت شد'
  break
 }m=(p.team?'آبی • حمله به چپ':'قرمز • حمله به راست')+cd;break
 case 'express':m='واگن '+fa(s.stage+1)+' • مسئول قفل '+players[s.lock].name+(s.wait>t?' • رمز اشتباه':'');break
 case 'beat':m=s.round<0?'برای شنیدن چهار قطعه آماده شو':s.show||('حدس '+s.kind);if(p.answered)m='پاسخ ثبت شد';break
 case 'build':m='باقی‌مانده '+fa(p.left)+' • وزن '+fa(p.next.m)+(p.offer?' • منتظر معامله':'');break
 case 'dub':m=s.scene+' • '+p.role+(s.stage==='record'?(p.sent?' • ارسال شد':' • '+fa(Math.ceil(70-t))):s.stage==='play'?' • تلویزیون را ببین':p.voted?' • ثبت شد':' • رأی بده');break
 case 'kebab':
  m='نقش تو • '+p.jobs.join(' و ')
  $('[data-k="power"]').hidden=!s.blackout
  for(const q of s.tables){
   const el=$('#q'+q.id)
   el.textContent='میز '+fa(q.id+1)+' • '+(q.dirty?'کثیف':!q.book?'سفارش بگیر':[(q.rice?q.rice>t?'دم‌کشی':'برنج ✓':'برنج'),(q.grill?q.grill>t?'روی آتش':'کباب ✓':'کباب')].join(' • '))
   for(const b of el.parentNode.querySelectorAll('button'))b.disabled=s.blackout||![!q.dirty&&!q.book?'سفارش':'',q.dirty?'ظرف‌ها':'',q.book&&!q.dirty&&!q.rice?'برنج':'',q.book&&!q.dirty&&!q.grill?'کباب':'',!q.dirty&&q.rice&&q.grill&&Math.max(q.rice,q.grill)<=t?'تحویل':''].includes(b.dataset.k)
  }
 }
 $('#private').textContent=m
}
let vec=[0,0],touching=false
function stick(){
 const el=$('#stick'),knob=$('#knob')
 function motion(e){
  if(!el.hasPointerCapture(e.pointerId))return
  const b=el.getBoundingClientRect(),x=(e.clientX-b.left)/b.width-.5,y=(e.clientY-b.top)/b.height-.5,k=Math.max(.29,Math.hypot(x,y))
  vec=[x/k,y/k];knob.style.transform='translate('+vec[0]*73+'%,'+vec[1]*73+'%)'
 }
 el.onpointerdown=e=>{touching=true;el.setPointerCapture(e.pointerId);motion(e);send('move',vec)}
 el.onpointermove=motion
 el.onlostpointercapture=el.onpointercancel=el.onpointerup=()=>{touching=false;vec=[0,0];knob.style.transform='';send('move',vec)}
}
setInterval(()=>{if($('#stick')&&(touching||tilt)&&state?.phase==='play')send('move',vec)},50)
window.addEventListener('deviceorientation',e=>{
 if(tilt&&!touching&&e.gamma!=null&&state?.game==='drift')vec=[e.gamma/24,(e.beta-35)/24]
})
async function record(){
 if(rec?.state==='recording')return stopRecord(true)
 try{
  clipStream=await navigator.mediaDevices.getUserMedia({audio:true})
  if(state.s.stage!=='record'||state.phase!=='play'){clipStream.getTracks().forEach(q=>q.stop());return}
  rec=new MediaRecorder(clipStream,{audioBitsPerSecond:64000})
  const chunks=[],current=rec
  current.ondataavailable=e=>chunks.push(e.data)
  current.onstop=()=>{
   if(!current.submit)return
   const blob=new Blob(chunks,{type:current.mimeType.split(';')[0]})
   if(blob.size>260000)return toast('صدا طولانی است، کوتاه‌تر ضبط کن')
   const reader=new FileReader()
   reader.onload=()=>send('clip',reader.result)
   reader.readAsDataURL(blob)
  }
  current.start();$('[data-k="record"]').textContent='پایان و ارسال'
  recordTimer=setTimeout(()=>stopRecord(true),5000)
 }catch{clipStream?.getTracks().forEach(q=>q.stop());toast('ضبط ممکن نشد. زیرنویس بنویس.')}
}
function stopRecord(submit){
 clearTimeout(recordTimer)
 if(rec?.state==='recording'){rec.submit=submit;rec.stop()}
 clipStream?.getTracks().forEach(q=>q.stop())
 const b=$('[data-k="record"]');if(b)b.textContent='ضبط صدا'
}
root.onchange=e=>{if(e.target.id==='select')send('select',e.target.value)}
root.onclick=async e=>{
 const b=e.target.closest('button[data-k]');if(!b)return
 const {k,v}=b.dataset
 if(seat?.id==null&&!muted)unlock()
 if(k==='think'){
  const text=$('#thought')?.value.trim()||''
  if(v==='send'){
   if(!text)return toast('اول پاسخ رو بنویس')
   if(state.game==='vault'&&!/^[۰-۹٠-٩0-9]{4}$/.test(text))return toast('چهار رقم وارد کن')
   if(state.game==='mosaic'&&!/^[\p{L}‌]+$/u.test(text))return toast('فقط یک کلمه بدون فاصله')
  }
  return send('think',{key:v,text,round:state.round,turn:state.s.turn})
 }
 if(k==='manual')return location.assign(home)
 if(k==='create')return send(k,params.has('party'))
 if(k==='sound'){muted=!muted;if(muted)silence();else unlock();screen='';return render()}
 if(k==='tilt'){
  try{
   if(!window.DeviceOrientationEvent||!window.isSecureContext)throw Error()
   if(DeviceOrientationEvent.requestPermission&&await DeviceOrientationEvent.requestPermission()!=='granted')throw Error()
   tilt=!tilt;vec=[0,0];b.setAttribute('aria-pressed',String(tilt))
  }catch{toast('حسگر در این مرورگر در دسترس نیست. از دسته استفاده کن.')}
  return
 }
 if(k==='record')return record()
 if(k==='caption')return send(k,$('#caption').value)
 if(k==='code'){
  const pin=$('#pin').value.replace(/[۰-۹]/g,c=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(c))
  if(!/^\d{4}$/.test(pin))return toast('چهار رقم وارد کن')
  return send(k,pin)
 }
 if(k==='lobby'&&state.phase!=='result'&&!confirm('این دور متوقف شود؟'))return
 send(k,v===''?null:Number(v))
}
if(params.has('demo')){
 document.body.className='demo'
 root.innerHTML='<canvas width="1400" height="784"></canvas>'
 const frames=await fetch('/demo').then(r=>r.json())
 let i=0
 const frame=()=>paint($('canvas'),frames[i++%frames.length],true)
 frame();setInterval(frame,100)
}else connect()
