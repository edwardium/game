import {paintThinking} from './thinking.js'
export const colors=['#ff5757','#409dff','#ffe05b','#1ddab1','#d694ff','#ff8a37','#ff7ece','#b5ed58','#74eeff','#ffb18e','#b2baff','#e9f4ff','#fac564','#42ef78','#f77884','#69d9d5','#ff9bd0','#a0abee','#fec6fd','#ecdfa4']
export const faces=['🐱','🐻','🦊','🐼','🐰','🦁','🐭','🐶','🐸','🐯','🦉','🐵']
let ac,clip,last='',musicKey='',renderer,loading=false
export function unlock(){
 if(!window.AudioContext)return
 ac??=new AudioContext();ac.resume()
}
export function silence(){clip?.pause();ac?.suspend();window.speechSynthesis?.cancel()}
export function playClip(url){
 clip?.pause();if(!url)return;clip=new Audio(url)
 clip.play().catch(()=>{const b=document.querySelector('[data-k=sound]');if(b)b.textContent='فعال کردن صدا'})
}
function note(freq,dur=.15,delay=0,type='sine',amp=.09){
 if(!ac)return
 const osc=ac.createOscillator(),gain=ac.createGain(),start=ac.currentTime+delay
 osc.type=type;osc.frequency.value=freq;gain.gain.setValueAtTime(.0001,start);gain.gain.exponentialRampToValueAtTime(amp,start+.012);gain.gain.exponentialRampToValueAtTime(.0001,start+dur)
 osc.connect(gain);gain.connect(ac.destination);osc.start(start);osc.stop(start+dur+.02)
}
export function music({game,s,t,round,players}){
 if(game==='prize'){
  ;[392,494,587,784,988,1175].forEach((v,i)=>note(v,.45,i*.12,'triangle',.13))
  return
 }
 if(game==='kooche'&&s.replay&&last!==s.call&&s.replay>1.92&&window.speechSynthesis){
  const voice=speechSynthesis.getVoices().find(v=>v.lang.startsWith('fa')&&v.localService)
  if(voice&&!speechSynthesis.speaking){const msg=new SpeechSynthesisUtterance(s.call);msg.voice=voice;speechSynthesis.speak(msg)}
 }
 if(game==='beat'&&s.notes){
  const n=Math.floor((t%8)/s.interval),key=round+'/'+s.round+'/'+n
  if(musicKey!==key){
   musicKey=key
   if(s.round===11)note(n%4?320:640,.2)
   else if(s.round!==10&&n<16)note(261.6*2**(s.notes[n%8]/12),s.interval*1.35,0,'triangle',.2)
  }
  return
 }
 const id=round+'/'+[s.turn,s.served,s.replay>0,s.flash,s.stage,s.i,s.owner,s.loser,players.map(p=>p.gate??p.trip?.who??p.stack?.length??p.out??'').join('.')].join('/')
 if(last!==id){note(440);note(660,.24,.1);last=id}
 if(game==='neon'&&musicKey!==Math.floor(t*2)){musicKey=Math.floor(t*2);note([110,165,220,147][musicKey%4],.35,0,'triangle',.06)}
}
let c
const tau=Math.PI*2,ink='#10182d',white='#fff',gold='#ffda65',mint='#66efd0'
const fa=x=>String(x).replace(/\d/g,d=>'۰۱۲۳۴۵۶۷۸۹'[d])
function box(x,y,w,h,fill,r=0){
 c.fillStyle=fill;c.beginPath();if(r&&c.roundRect)c.roundRect(x,y,w,h,r);else c.rect(x,y,w,h);c.fill()
}
function oval(x,y,a,b,fill){c.beginPath();c.ellipse(x,y,a,b,0,0,tau);c.fillStyle=fill;c.fill()}
function dot(x,y,a,fill){oval(x,y,a,a,fill)}
function line(x,y,X,Y,col,w=2){c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke()}
function arc(x,y,a,f,l,col,w){c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.arc(x,y,a,f,l);c.stroke()}
function text(v,x,y,size=22,col=white,max=960){
 c.font='850 '+size+'px V,Tahoma,sans-serif';c.fillStyle=col;c.textAlign='center';c.textBaseline='middle';c.fillText(fa(v),x,y,max)
}
function sky(a,b){
 let g=c.createLinearGradient(0,0,0,560);g.addColorStop(0,a);g.addColorStop(1,b);box(0,0,1000,560,g)
}
function city(night,offset=0){
 sky(night?'#132041':'#43bfe7',night?'#5361a1':'#ffe6b4')
 dot(155,113,60,night?'#fff5ce':'#ffdf84')
 for(let i=0;i<32;i++){
  const h=65+i*173%275,x=(i*45-offset%1440+1440)%1440-70
  box(x,560-h,43,h,night?'#283563':'#6294b3')
  for(let j=0;j<h-30;j+=24)for(let k=0;k<3;k++)box(x+6+k*12,574-h+j,6,9,(i+j+k)%3?'#ffc974':'#367297')
 }
}
function token(p,x=p.x,y=p.y,car=false,col=colors[p.id],model=false){
 const a=p.a||0
 oval(x+2,y+7,22,17,'#08132f65')
 if(!model){
  c.save();c.translate(x,y)
  if(car&&p.skin)oval(0,0,27,17,col+'66')
  if(car){
   c.rotate(a);box(-21,-14,42,28,ink,8);box(-21,-16,42,26,col,7);box(-12,-14,23,22,ink,6);box(-9,-12,13,18,col,4)
   for(let j of [-11,3])box(17,j,4,5,white,2)
  }else{
   dot(0,-2,20,ink);dot(0,-4,18,col);text(faces[p.avatar],0,-6,25)
  }
  c.restore()
 }
 if(!p.name)return
 const y1=y<48||(car&&y<130&&p.id%2===1)?y+40:y-40
 const cx=Math.max(36,Math.min(964,x));box(cx-36,y1-11,72,22,ink,10);text(p.name,cx,y1,14,col,66)
}
function drift({players,s,t},model){
 const desert=s.map==='کویر',night=s.map==='شب نئونی'
 sky(desert?'#b46c3a':night?'#24104f':'#094c54',desert?'#ffcd85':night?'#102043':'#21835c')
 for(let i=0;i<160;i++)dot(i*67%1000,i*197%560,5+i%13,'#fff1')
 for(let k of [1.32,.68]){
  oval(500,280,404*k,201*k,night?'#62fafa':'#e9ecdf')
  oval(500,280,404*k-6,201*k-6,k>1?'#343e54':desert?'#d79853':night?'#140e34':'#175851')
 }
 for(let i=0;i<88;i++){
  const a=i/88*tau
  line(500+404*Math.cos(a),280+201*Math.sin(a),500+404*Math.cos(a+.037),280+201*Math.sin(a+.037),'#ffffff65',3)
 }
 for(let a of [.74,2.4,3.88,5.54]){
  const x=500+294*Math.cos(a),y=280+147*Math.sin(a)
  c.save();c.translate(x,y);c.rotate(Math.atan2(.5*Math.cos(a),-Math.sin(a)));text('❯❯',0,0,30,mint);c.restore()
 }
 for(let [i,[x,y]] of s.gates.entries()){
  dot(x,y,21,'#10182dcd');text(i===3?'🏁':i+1,x,y,24,gold)
 }
 text(s.map,500,236,38);text('↻    سه دور • '+s.weather,500,289,23,gold)
 for(const p of players){
  if(p.boost>t)line(p.x,p.y,p.x-52*Math.cos(p.a),p.y-52*Math.sin(p.a),'#73ebff',10)
  token(p,p.x,p.y,true,colors[p.paint??p.id],model)
 }
 if(s.finish){
  const k=1-(s.finish-t)/2,champ=players[s.champ]
  box(230,176,540,200,ink,16);text(s.call,500,219,28,gold)
  for(let n=0;n<10;n++)box(512+10*(n%2),256+n*10,10,10,white)
  c.save();c.translate(320+360*k,307);c.scale(2.2,2.2)
  token({...champ,a:0,name:''},0,0,true,colors[champ.paint??champ.id]);c.restore()
 }
 if(s.weather==='باران')rain(t)
 return 'دور '+Math.min(3,1+Math.floor(Math.max(...players.map(p=>p.gate))/4))+' از ۳'
}
function kooche({players,s}){
 const field={'ساحل':'#b77f44','کوچه':'#327c68','پشت‌بام':'#425781'}
 box(0,0,1000,560,field[s.field])
 for(let i=0;i<10;i+=2)box(i*100,0,100,560,'#fff1')
 c.strokeStyle='#ffffffaf';c.lineWidth=4;c.strokeRect(12,12,976,536)
 line(500,12,500,548,white,3);arc(500,280,92,0,tau,white,3)
 for(let i=0;i<2;i++){
  box(i*982,194,18,172,colors[1-i]);c.strokeRect(i?855:12,120,133,320)
 }
 let e=s.echo
 for(let p of players){
  let x=e?e[2+p.id*2]:p.x,y=e?e[3+p.id*2]:p.y
  token(p,x,y,false,colors[p.team]);line(x+19*Math.cos(p.a),y+19*Math.sin(p.a),x+27*Math.cos(p.a),y+27*Math.sin(p.a),white,4)
 }
 text('⚽',e?e[0]:s.ball.x,e?e[1]:s.ball.y,28)
 if(s.penalty){
  let q=s.penalty;box(190,74,620,144,ink,20)
  text('پنالتی '+(q.index+1)+' از ۶ • '+players[q.striker].name+' مقابل '+players[q.keeper].name,500,118,25,gold)
  text(q.call||'جهت را روی گوشی انتخاب کن',500,176,25)
 }
 if(s.replay){box(270,32,460,62,ink,20);text(s.call+' • بازپخش',500,63,26,gold)}
 return 'قرمز  '+s.goals[0]+'  |  '+s.goals[1]+'  آبی • '+s.field
}
function lastStand({s,t,players},model){
 sky('#391452','#ed5b25')
 for(let j=0;j<40;j++){
  const x=j%8*125,y=Math.floor(j/8)*112,h=s.haz.find(q=>q.n===j)
  if(h&&h.at<t)continue
  box(x+3,y+5,119,108,'#131d36',11)
  box(x+3,y,119,104,h?'#ef705f':s.i===2?colors[s.tiles[j]]:j%2?'#5376b5':'#4c69a1',11)
  if(s.i===2)text(['●','▲','★','◆'][s.tiles[j]],x+62,y+48,25,ink)
  if(h)text('!',x+62,y+50,40)
 }
 if(s.i===1){box(0,0,1000,s.water,'#23bbffe1');box(0,560-s.water,1000,s.water,'#23bbffe1')}
 if(s.i===3)for(let q of s.haz){dot(q.x,q.y,29,'#c8dff8');dot(q.x-4,q.y-5,23,white)}
 if(s.i===4){
  box(0,0,1000,560,'#0c1538c9')
  const h=124-(t%18)*3
  for(let x=0;x<1000;x+=20)box(x,s.bridge+44*Math.sin(x/140+t%18)-h,19,h*2,'#d7a268',3)
 }
 for(let p of players)if(!p.out)token(p,p.x,p.y-(p.jump>t?24:0),false,colors[p.id],model)
 if(s.i===5)text('👑',s.crown.x,s.crown.y-60,41)
 return s.title+' • '+(s.i===2?['قرمز ●','آبی ▲','زرد ★','سبز ◆'][s.safe]+' • '+Math.ceil(4-s.wave):Math.ceil(18-t%18)+' ثانیه')
}
function neon({s,t,players}){
 sky('#271354','#080b22')
 c.save();c.translate(500,280)
 for(let i=0;i<12;i++)arc(0,0,i*21,0,tau,'#787cff2a',2)
 for(let p of players){
  let w=s.span,mid=p.id*w,col=colors[p.id],pad=p.shield>t?w*.49:Math.min(.4,w*.24)
  c.shadowBlur=14;c.shadowColor=col
  arc(0,0,s.radius+15,mid-w*.49,mid+w*.49,col,4)
  arc(0,0,s.radius,p.a-pad,p.a+pad,col,14)
  text(p.name,170*Math.cos(mid),170*Math.sin(mid),19,col,100)
  if(p.magnet>t)text('🧲',115*Math.cos(mid),115*Math.sin(mid),21)
 }
 for(let q of s.balls){c.shadowColor='#69ffff';dot(q.x,q.y,11,'#64ffff');dot(q.x,q.y,7,white)}
 c.restore()
 if(s.flash>t)box(0,0,1000,560,'#fb456338')
 return s.balls.length+' توپ'
}
function kebab({s,t}){
 sky('#452036','#983f29')
 for(let i=0;i<20;i++)box(i*50,0,50,45,i%2?'#fbdfa7':'#db5040',8)
 text('🍢   چلوکبابی دورهمی   🍚',500,89,35,gold)
 for(let q of s.tables){
  let x=25+q.id%2*480,y=130+Math.floor(q.id/2)*206
  box(x,y,465,190,'#231727',19);box(x+2,y+2,461,52,'#593246',18)
  text('میز '+(q.id+1)+'   •   '+q.food+'   •   '+Math.ceil(q.due-t)+' ثانیه',x+230,y+28,23)
  if(q.dirty||!q.book)text(q.dirty?'🧽  جمع کردن ظرف‌ها':'🛎️  منتظر سفارش',x+230,y+115,26,gold)
  else{
   text('🍚  '+(!q.rice?'منتظر برنج':q.rice>t?'دم‌کشی '+Math.ceil(q.rice-t):'برنج آماده'),x+230,y+90,22,mint)
   text('🍢  '+(!q.grill?q.burn?'سوخت! دوباره بپز':'منتظر کباب':q.grill>t?'روی آتش '+Math.ceil(q.grill-t):'آماده • تا سوختن '+Math.ceil(q.grill+10-t)),x+230,y+146,22,gold)
  }
 }
 if(s.blackout){box(0,0,1000,560,'#000d');text('💡 برق رفت! روی گوشی برق را وصل کنید',500,280,34)}
 return 'تحویل '+s.served+' از ۸ • از دست رفته '+s.lost
}
function train({s,t,players}){
 city(true,t*90)
 for(let x=0;x<=1000;x+=200)box(x-10,0,20,560,'#321f30')
 box(0,0,1000,80,'#3b2732');box(0,398,1000,162,'#231d30')
 box(182,86,636,300,'#b38852',25);box(188,92,624,288,'#102d34',22)
 text('قطار شب   •   ایستگاه '+s.station,500,153,36,gold)
 text('مسئول قفل  •  '+players[s.lock].name,500,214,25)
 text(s.wait>t?'رمز درست نبود':'سرنخ گوشی‌ها را با هم بخوانید',500,271,24,mint)
 text('خطاها   '+s.errors,500,331,21)
 for(let i=0;i<5;i++){box(127+i*152,440,135,81,i<s.stage?'#177e77':i===s.stage?'#d09235':'#414458',14);text(i<s.stage?'✓':'واگن '+(i+1),194+i*152,482,24)}
 return 'واگن '+(s.stage+1)+' از ۵'
}
function beat({s,t}){
 sky('#471264','#131128')
 for(let i=0;i<46;i++){
  const v=90+70*Math.sin(t*8+i*12.23)
  box(i*22,560-v,16,v,colors[i%6]+'8a',6)
 }
 const pulse=1-t*2%1
 arc(500,260,155+pulse*67,0,tau,'#76f1fd',5)
 dot(500,260,150,'#111122')
 for(let j=0;j<12;j++)arc(500,260,145-j*6,0,tau,'#414057',2)
 dot(500,260,70,'#e9458e')
 text(s.kind==='ضرب'?'👏':'♫',500,260,70)
 text(s.round<0?'آماده باش':s.show||('کدام '+s.kind+'؟'),500,468,32,gold)
 return s.round<0?'آماده':s.kind+' • '+(s.round+1)+' از ۱۲'
}
function tower({players,s,t},model){
 city(false)
 const w=1000/players.length,h=Math.min(34,395/Math.max(1,...players.map(p=>p.stack.length)))
 for(let p of players){
  let x=w*(p.id+.5)
  function block(q,y){let a=x+q.x-q.w/2;box(a,y,q.w,h-1,colors[(q.m+2)%6],3);box(a,y,q.w,5,'#fff5');text(q.m,x+q.x,y+h/2,Math.min(16,h),ink)}
  if(!model)p.stack.forEach((q,i)=>block(q,498-h*i))
  line(x,36,x+p.x,79,ink,3);box(x-w*.4,33,w*.8,7,gold,3)
  if(!model){
   if(p.fall)block(p.fall,80+(1-(p.fall.at-t)/.55)*(418-h*p.stack.length))
   else if(p.left)block({...p.next,x:p.x},80)
  }
  box(x-w*.44,524,w*.88,33,ink,10);text(p.name,x,540,19,colors[p.id],w*.82)
 }
 return s.quake?'زلزله!':'باد '+(s.wind>0?'→':'←')+' '+Math.round(Math.abs(s.wind)*10)
}
function rain(t){
 for(let i=0;i<160;i++){let x=i*149%1000,y=(i*47+t*440)%560;line(x,y,x-5,y+14,'#dcf7ff85')}
}
function taxi({players,s,t},model){
 box(0,0,1000,560,s.night?'#1a2a3d':'#62a980')
 for(let x of s.roads)for(let y of s.rows)if(x<920&&y<496){
  box(x+45,y+46,92,71,'#163d4f70',5);box(x+38,y+35,92,71,s.night?'#514c71':'#fac690',5)
  for(let j=0;j<4;j++)box(x+46+j*21,y+55,12,16,s.night?'#ffdd80':'#53719a')
 }
 for(let x of s.roads)box(x-30,0,60,560,'#343c51')
 for(let y of s.rows)box(0,y-30,1000,60,'#343c51')
 c.setLineDash([12,14]);for(let x of s.roads)line(x,0,x,560,'#fff8');for(let y of s.rows)line(0,y,1000,y,'#fff8');c.setLineDash([])
 for(let q of s.riders)text('🙋',q.x,q.y,34)
 for(let q of s.traffic)box(q.x-13,q.y-9,26,18,'#cbd0d9',5)
 dot(396,188,12,s.red?'#ff4444':'#48fc9b')
 for(let p of players){
  if(p.trip){let d=p.trip.dest;arc(d.x,d.y,26,0,tau,colors[p.paint??p.id],7);text('⚑',d.x,d.y,23,colors[p.paint??p.id])}
  token(p,p.x,p.y,true,colors[p.paint??p.id],model)
  if(p.ready>t)text(p.note,p.x,p.y+27,15,gold)
 }
 if(s.rain)rain(t)
 return (s.night?'شب':'روز')+' • '+(s.rain?'بارانی':'صاف')
}
function dub({s,t,players}){
 sky('#573153','#161831')
 for(let j=0;j<10;j++){oval(j*23,200,40,370,j%2?'#87304a':'#692544');oval(1000-j*23,200,40,370,j%2?'#87304a':'#692544')}
 oval(500,430,480,63,'#955536')
 text(s.scene,500,70,39,gold)
 const actor=players[s.line]||players[Math.floor(t/3)%players.length]
 const line=s.stage==='play'
 const i=actor.id
 for(let j=-1;j<2;j++){
  let index=(i+j+players.length)%players.length,x=500+235*j,y=310+Math.sin(t*4+j)*12
  oval(x,422,76,15,'#0005');oval(x,y+47,62,66,colors[index]);text(faces[index],x,y-31,j?109:154)
  if(!j&&line)oval(x,y+2,12,4+10*Math.abs(Math.sin(t*16)),ink)
  text(players[index].name,x,443,18)
 }
 box(75,478,850,63,ink,18)
 text(line?actor.caption||(actor.sent?'🎙 '+actor.role:'…'):s.stage==='vote'?'به صدای مورد علاقه‌ات رأی بده':'روی گوشی برای نقش خودت دیالوگ بساز',500,510,25,white,810)
 return line?'صحنه '+(i+1):s.stage==='vote'?'رأی‌گیری':'ضبط • '+Math.ceil(70-t)
}
const draw={drift,kooche,last:lastStand,kebab,neon,express:train,beat,build:tower,taxi,dub}
export function paint(canvas,r,lite){
 c=canvas.getContext('2d');c.setTransform(1.4,0,0,1.4,0,0)
 if(r.s.turn)return fa(paintThinking(c,r,colors,faces))
 let model=false
 if(!lite&&['last','taxi','drift','build'].includes(r.game)){
  if(!loading){loading=true;import('./models.js').then(m=>renderer=m.render).catch(()=>{})}
  if(renderer)try{model=renderer(canvas,r,colors)}catch{renderer=null}
 }
 return fa(draw[r.game](r,model))
}
