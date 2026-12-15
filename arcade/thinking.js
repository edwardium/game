const tau=Math.PI*2,ink='#10182d',snow='#fbfaff',gold='#ffd564',mint='#66efd0',rose='#ff748f',azure='#64bcff'
const fa=v=>String(v).replace(/\d/g,d=>'۰۱۲۳۴۵۶۷۸۹'[d])
const themes={
 mind:['#66237b','#271743'],midnight:['#0e4967','#10162f'],trust:['#56334d','#172658'],
 isles:['#078996','#094270'],bluff:['#9e3160','#321a54'],vault:['#1b5772','#071929'],
 court:['#812f41','#2f1537'],mosaic:['#115863','#101c38'],market:['#215846','#081d2b'],architect:['#325a9b','#132748']
}
export function paintThinking(c,r,colors,faces){
 const {game,players:P,s,t}=r
 const [top,bottom]=themes[game]
 const sin=Math.sin
 function box(x,y,w,h,fill,radius=0){
  c.fillStyle=fill;c.beginPath()
  if(radius&&c.roundRect)c.roundRect(x,y,w,h,radius)
  else c.rect(x,y,w,h)
  c.fill()
 }
 function disk(x,y,a,fill,b=a){
  c.beginPath();c.ellipse(x,y,a,b,0,0,tau);c.fillStyle=fill;c.fill()
 }
 function stroke(pts,color,w=2,fill=false){
  c.beginPath()
  pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y))
  if(fill){c.fillStyle=color;c.fill()}
  else{c.strokeStyle=color;c.lineWidth=w;c.stroke()}
 }
 function txt(value,x,y,size=26,color=snow,max=945){
  c.fillStyle=color;c.font='850 '+size+'px V,Tahoma,sans-serif'
  c.textAlign='center';c.textBaseline='middle';c.fillText(fa(value),x,y,max)
 }
 function pill(text,x,y,w,color=gold,size=24){
  box(x-w/2,y-23,w,46,'#081326db',20);txt(text,x,y,size,color,w-22)
 }
 function avatar(i,x,y){
  disk(x,y+5,51,ink);disk(x,y,51,colors[i]);disk(x,y,44,'#1d2241')
  txt(faces[P[i].avatar],x,y,60);pill(P[i].name,x,y+80,185,snow)
 }
 function led(msg){pill(msg,500,516,Math.min(959,Math.max(340,String(msg).length*16)))}
 function cubes(x,y,w,h,col){
  const poly=(points,color)=>stroke(points,color,1,true)
  const d=w*.47
  poly([[x-w,y],[x,y+d],[x,y+d+h],[x-w,y+h]],col)
  poly([[x,y+d],[x+w,y],[x+w,y+h],[x,y+d+h]],col)
  poly([[x,y+d],[x+w,y],[x+w,y+h],[x,y+d+h]],'#0004')
  poly([[x-w,y],[x,y-d],[x+w,y],[x,y+d]],col)
  poly([[x-w,y],[x,y-d],[x+w,y],[x,y+d]],'#fff4')
 }
 c.save();c.lineJoin='round';c.lineCap='round';c.direction='rtl'
 const bg=c.createLinearGradient(0,0,1000,560)
 bg.addColorStop(0,top);bg.addColorStop(1,bottom);box(0,0,1000,560,bg)
 for(let j=0;j<90;j++)disk((j*153+8*t)%1000,16+(j*87)%540+8*sin(t+j),1+j%3,'#ffffff18')
 const mode=s.mode
 let status='دور '+s.round
 switch(game){
 case 'mind':{
  status='نوبت '+P[s.focus].name
  for(let i=0;i<5;i++)disk(500,120,125-i*17,'#f688cd0f')
  avatar(s.focus,500,87+4*sin(3*t))
  txt(s.title,500,225,38)
  s.items.forEach((v,i)=>{
   const x=740-i%2*480,y=307+Math.floor(i/2)*94
   const correct=i===s.correct
   box(x-222,y-36,444,78,correct?mint:ink,19)
   txt(v,x+22,y+3,28,correct?ink:snow,335)
   disk(x-179,y+3,23,correct?ink:top);txt(mode==='reveal'?s.counts[i]:i+1,x-179,y+3,23,gold)
  })
  led(mode==='reveal'?'تعداد حدس‌های هر گزینه':s.received+' پاسخ از '+P.length)
  break
 }
 case 'midnight':{
  status=s.hotel
  box(84,46,832,401,'#071625',32)
  for(let i=0;i<10;i++)box(100+i*84,60,78,374,i%2?'#ffffff08':'#ffffff03',9)
  txt('💎',500,99+sin(t*3)*6,64)
  txt(s.title,500,176,38,gold)
  const cols=Math.min(4,P.length),rows=Math.ceil(P.length/cols)
  P.forEach((p,i)=>{
   const x=500+(cols/2-.5-i%cols)*185,y=220+Math.floor(i/cols)*70+(3-rows)*35
   box(x-86,y-24,172,54,'#2c4660',10);txt(s.rooms[i]+' • '+p.name,x,y+3,22,snow,159)
  })
  if(mode==='talk'){
   const x=500+333*Math.cos(t*1.6),y=298+72*sin(t*2.7)
   stroke([[x+25,y+25],[x+56,y+56]],gold,12)
   disk(x,y,41,gold);disk(x,y,36,'#226287');disk(x,y,29,'#57d1ff')
   txt('?',x,y,32,ink)
  }
  txt(s.report,500,472,25,mint)
  led(s.vote?'انتخاب جمع • '+s.vote:s.received+' رأی ثبت شده')
  break
 }
 case 'trust':{
  status='دوئل '+s.round+' از '+P.length
  txt(s.title,500,60,41,gold)
  s.pair.forEach((id,j)=>{
   const x=745-j*490
   box(x-155,113,310,340,j?'#133c76':'#842e48',28)
   avatar(id,x,188+5*sin(2*t+j))
   const reveal=mode==='reveal'
   txt(reveal?['اعتماد','خیانت','بی‌پاسخ'][s.moves[j]]:s.deals.includes(id)?'پیمان پذیرفته شد':'انتخاب مخفی',x,336,27)
   pill(reveal?s.gain[j]+' سکه':P[id].score+' سکه',x,406,212)
  })
  disk(500,277,68+5*sin(t*4),ink);txt(s.deals.length===2?'🤝':'⚖️',500,280,69)
  led(mode==='deal'?'۳۰ ثانیه برای مذاکره':'اعتماد دوطرفه • نفری ۳۰۰ سکه')
  break
 }
 case 'isles':{
  status='فصل '+s.round
  for(let i=0;i<18;i++)stroke(Array.from({length:31},(_,j)=>[j*35,34*i+5*sin(j*.8+t)]),'#ffffff16',3)
  pill(s.title,500,39,480)
  const cols=Math.min(P.length,4)
  s.ports.forEach((q,i)=>{
   const x=500+(cols/2-.5-i%cols)*238,y=(P.length>4?210+219*Math.floor(i/4):310)+4*sin(t*2+i)
   disk(x,y+9,109,'#ffffff40',59);disk(x,y,102,'#c68b4d',51);disk(x,y-8,103,'#ffde8a',50);disk(x,y-13,91,'#77c57c',43)
   txt('🌴',x-57,y-50,57)
   for(let j=0;j<Math.min(4,q.huts+q.cities);j++){
    const a=x-24+32*(j%3),b=y-30+(j>2?23:0)
    cubes(a,b,18,j<q.cities?42:25,'#ffd3a0')
    txt(j<q.cities?'🏰':'🛖',a,b-16,38)
   }
   if(!q.huts&&!q.cities)txt('⛵',x+26,y-28,59)
   pill(P[i].name+' • '+P[i].score,x,y+58,207,colors[i],23)
   txt(q.left?'●'.repeat(q.left):'✓',x+55,y-84,22,mint)
  })
  break
 }
 case 'bluff':{
  status=s.kind
  txt(s.title,500,67,35,gold)
  if(mode==='write'){
   txt('🎭',500,250+8*sin(2*t),156)
   txt('یک جواب باورکردنی بساز',500,390,34)
  }else{
   const cols=s.items.length>12?3:s.items.length>5?2:1,rows=Math.ceil(s.items.length/cols)
   const w=930/cols,h=Math.min(65,362/rows)
   s.items.forEach((v,i)=>{
    const x=500+(cols/2-.5-i%cols)*w,y=294+(Math.floor(i/cols)-rows/2+.5)*h
    box(x-w/2+5,y-h/2+3,w-10,h-6,s.correct===i?mint:ink,12)
    txt(v+(mode==='reveal'?' • '+s.counts[i]:''),x,y,24,i===s.correct?ink:snow,w-32)
   })
  }
  led(mode==='reveal'?'هر فریب موفق • ۵۰ امتیاز':s.received+' پاسخ از '+P.length)
  break
 }
 case 'vault':{
  status='قفل '+s.round+' از ۵'
  txt(s.title,500,55,36,gold)
  for(let k=0;k<2;k++){
   let x=220+560*k
   disk(x,276,179,'#081421');disk(x,276,168,'#4e8494');disk(x,276,158,'#112b42')
   for(let j=0;j<24;j++){
    const a=j*tau/24+(k?1:-1)*t*(mode==='open'?2:.17)
    disk(x+135*Math.cos(a),276+135*sin(a),j%3?4:9,j%3?azure:gold)
   }
  }
  box(152,175,696,199,'#081827',25)
  s.display.forEach((v,i)=>{
   let x=293+i*138
   box(x-57,207,114,135,'#234258',14)
   txt(mode==='open'?'✓':v,x,277,57,mode==='open'?mint:gold)
  })
  txt(s.retry>t?'رمز نادرست • ۱۵ ثانیه جریمه':'کلید با '+P[s.lock].name,500,427,28)
  led('خطاها • '+s.errors+'     |     '+(s.round-1)+' قفل باز شده')
  break
 }
 case 'court':{
  status='شورای '+s.round+' از ۶'
  for(let i=0;i<7;i++){
   const h=140+30*i
   box(25+17*i,0,16,h,'#e9815035',8);box(959-17*i,0,16,h,'#e9815035',8)
  }
  txt(s.title,500,53,37,gold)
  disk(500,251,146,'#d8923835')
  txt('👑',500,218+6*sin(2*t),115)
  pill('خزانه • '+s.bank,500,325,216)
  avatar(s.king,782,229);avatar(s.minister,218,229)
  txt('پادشاه',782,134,31,gold);txt('وزیر',218,134,31,mint)
  txt(s.news,500,420,32)
  led(s.roles?P.map((p,i)=>p.name+' • '+s.roles[i]).join(' | '):s.received+' رأی ثبت شده')
  break
 }
 case 'mosaic':{
  status='قرمز '+s.stars[0]+'   •   آبی '+s.stars[1]
  s.tiles.forEach((v,i)=>{
   const x=557-i%5*116,y=73+102*Math.floor(i/5)
   const a=s.found[i]
   box(x-52,y-44,104,89,a==null?'#fff5dc':[rose,azure,'#597281',ink][a],16)
   txt(a==null?v:a===2?'—':'★',x,y+(a==null?3*sin(t*2+i):0),53)
  })
  const col=s.side?azure:rose
  disk(804,126,60,col);txt('✦',804,126,65,ink)
  txt(s.title,804,231,28,snow,332)
  pill(s.clue?s.clue+' • '+s.left:'سرنخ بده',804,305,309,col,31)
  txt('راهنما • '+P[s.side].name,804,395,25,gold,300)
  txt('هفت ستاره برای برد',804,477,22)
  break
 }
 case 'market':{
  status=s.title
  txt(s.news,500,49,32,gold)
  const n=s.assets.length,rows=Math.ceil(n/2),h=420/rows
  s.assets.forEach((a,i)=>{
   let x=i%2?34:515,y=82+Math.floor(i/2)*h
   box(x,y,451,h-7,'#08172cbd',12)
   txt(a.name,x+349,y+h*.45,22,snow,173)
   let col=a.price>=a.prev?mint:rose
   txt((a.price>=a.prev?'▲ ':'▼ ')+a.price,x+194,y+h*.45,23,col,105)
   const points=a.history.slice(-12),low=Math.min(...points),diff=Math.max(...points)-low||1
   const graph=points.map((v,j)=>[x+20+115*j/Math.max(1,points.length-1),y+h*(.68-.45*(v-low)/diff)])
   if(graph.length===1)graph.push([x+135,y+h*.68])
   stroke(graph,col,3);disk(...graph.at(-1),4+sin(t*4),col)
  })
  txt('پایان معاملات • '+s.ready+' نفر از '+P.length,500,528,23)
  break
 }
 case 'architect':{
  status='طرح '+s.round+' از ۵'
  for(let i=0;i<32;i++)stroke([[i*34,0],[i*34,560]],'#e0f3ff12',1)
  for(let i=0;i<18;i++)stroke([[0,i*34],[1000,i*34]],'#e0f3ff12',1)
  txt(s.title,500,47,37,gold)
  const boards=s.solution?[s.solution]:s.boards
  boards.forEach((b,j)=>{
   const x=boards.length===1?500:j?252:748,w=boards.length===1?86:69
   for(let i=0;i<9;i++){
    const q=b[i],a=x+(1-i%3)*w*2,bottom=222+Math.floor(i/3)*w*.99
    const px=x+(a-x)*.91
    cubes(px,bottom,w*.88,12,'#637fa5')
    for(let k=0;k<q.h;k++)cubes(px,bottom-34*(k+1),w*.88,34,[rose,gold,azure][q.c])
    txt(i+1,px,bottom-34*q.h,23,ink)
   }
   pill(s.solution?'نمای پاسخ':s.complete[j]?'کامل شد':'معمار • '+P[s.builders[j]].name,x,510,360,mint)
  })
  break
 }
 }
 c.restore()
 return status
}
