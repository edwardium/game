let soundContext;
let tableAudio=false;
let soundEnabled=true;
try {soundEnabled=localStorage.getItem('malak-effects')!=='muted'} catch {}
function soundReady(){
  return tableAudio&&soundEnabled&&soundContext?.state==='running';
}
async function unlockGameSound(){
  if(!tableAudio||!soundEnabled||soundReady())return;
  if(!soundContext){
    const Context=window.AudioContext||window.webkitAudioContext;
    if(!Context)throw Error('Web Audio unavailable');
    soundContext=new Context();
    soundContext.addEventListener('statechange',updateSoundButton);
  }
  if(navigator.audioSession){
    try {navigator.audioSession.type='playback'} catch {}
  }
  if(soundContext.state!=='running')await soundContext.resume();
  updateSoundButton();
}
function preferSound(enabled){
  soundEnabled=enabled;
  try {localStorage.setItem('malak-effects',enabled?'on':'muted')} catch {}
  updateSoundButton();
}
function gameSound(kind){
  if(!soundReady()||document.hidden)return;
  const patterns={
    dice:[[0,780,.045],[.065,520,.045],[.13,930,.055],[.21,610,.075]],
    step:[[0,460,.10],[.024,620,.055]],
    jail:[[0,330,.18],[.16,247,.22],[.36,165,.36]]
  };
  for(const [delay,hz,duration] of patterns[kind]){
    const oscillator=soundContext.createOscillator(),gain=soundContext.createGain();
    const start=soundContext.currentTime+delay;
    oscillator.type=kind==='jail'?'sine':'triangle';
    oscillator.frequency.setValueAtTime(hz,start);
    oscillator.frequency.exponentialRampToValueAtTime(hz*.56,start+duration);
    gain.gain.setValueAtTime(.001,start);gain.gain.exponentialRampToValueAtTime(kind==='step'?.22:.28,start+.006);
    gain.gain.exponentialRampToValueAtTime(.001,start+duration);
    oscillator.connect(gain);gain.connect(soundContext.destination);
    oscillator.onended=()=>{oscillator.disconnect();gain.disconnect()};
    oscillator.start(start);oscillator.stop(start+duration);
  }
}
let effectChain=Promise.resolve();
function showEvents(before,after){
  if(!before||document.hidden)return;
  for(const event of after.events||[]){
    if(event.id<=before.eventId)continue;
    effectChain=effectChain.then(()=>animateEvent(event,after)).catch(()=>{});
  }
}
async function effect(kind,html,anchor,frames,duration){
  if(document.hidden||!anchor)return;
  const box=anchor.getBoundingClientRect(), el=document.createElement('div');
  el.className='fx '+kind;el.innerHTML=html;el.setAttribute('role','status');
  el.style.visibility='hidden';document.body.append(el);
  const x=Math.max(2,Math.min(innerWidth-el.offsetWidth-2,box.left+(box.width-el.offsetWidth)/2));
  const y=Math.max(2,Math.min(innerHeight-el.offsetHeight-2,box.top+(box.height-el.offsetHeight)/2));
  el.style.left=x+'px';el.style.top=y+'px';el.style.visibility='';
  try{
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    const steps=reduced?[{opacity:1},{opacity:1}]:frames(el);
    if(el.animate)await el.animate(steps,{duration,easing:'ease-in-out',fill:'both'}).finished;
    else await new Promise(resolve=>setTimeout(resolve,650));
  }finally{el.remove()}
}
async function walkPiece(e,p){
  if(e.landed==null||e.from==null||document.hidden)return;
  const square=n=>document.querySelector('[data-square="'+n+'"]');
  const first=square(e.from);
  if(!first)return;
  const ghost=document.createElement('div');ghost.className='walking-piece';
  ghost.innerHTML=characters[p.avatar];document.body.append(ghost);
  const hidden=document.createElement('style');hidden.textContent='[data-piece="'+p.id+'"]{visibility:hidden}';document.head.append(hidden);
  const coords=n=>{const box=square(n)?.getBoundingClientRect();return box?'translate('+ (box.left+box.width/2-22)+'px,'+(box.top+box.height/2-22)+'px)':null};
  let pos=e.from,previous=coords(pos);
  try{
    while(pos!==e.landed){
      pos=(pos+1)%40;const target=coords(pos);if(!target||document.hidden)break;
      if(pos===e.landed||!matchMedia('(prefers-reduced-motion: reduce)').matches)gameSound('step');
      ghost.style.transform=target;
      if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
        square(pos)?.animate([{boxShadow:'inset 0 0 0 4px #ffcf52'},{boxShadow:'inset 0 0 0 0 transparent'}],650);
        await ghost.animate([{transform:previous},{transform:target}],{duration:190,easing:'ease-out'}).finished;
      }
      previous=target;
    }
  }finally{ghost.remove();hidden.remove()}
}
async function revealCard(e,s,center){
  const type=e.card?.type||s.tiles[e.landed]?.type;
  if(!['chance','quest'].includes(type))return;
  const title=type==='chance'?'شانس':'مأموریت محله';
  const face=cardArt(type)+'<small>'+title+' · '+escape(s.players[e.actor].name)+'</small><strong>'+escape(e.card?.text||e.log)+'</strong>';
  const stack=document.querySelector('[data-deck="'+type+'"]');
  await effect('draw-card '+type,face,center,el=>{
    const from=stack?.getBoundingClientRect(),to=el.getBoundingClientRect();
    const dx=from?from.left+from.width/2-to.left-to.width/2:0;
    const dy=from?from.top+from.height/2-to.top-to.height/2:35;
    return [
      {opacity:0,transform:'perspective(850px) translate('+dx+'px,'+dy+'px) rotateY(-100deg) scale(.3)'},
      {opacity:1,transform:'perspective(850px) rotateY(8deg) scale(1.035)',offset:.18},
      {opacity:1,transform:'none',offset:.27},{opacity:1,transform:'none',offset:.94},
      {opacity:0,transform:'translateY(-8px)'}
    ];
  },3700);
}
async function animateEvent(e,s){
  const phone=s.me!=null,center=document.querySelector(phone?'.console':'.felt'),p=s.players[e.actor];
  const fade=()=>[{opacity:0,transform:'translateY(8px)'},{opacity:1,offset:.12},{opacity:1,offset:.86},{opacity:0,transform:'translateY(-8px)'}];
  if(e.dice.length)gameSound('dice');
  if(e.dice.length)await effect('roll','<small>تاس '+escape(p.name)+'</small>'+dice({dice:e.dice}),center,fade,1550);
  if(!phone)await walkPiece(e,p);
  else if(e.landed!=null)gameSound('step');
  if(e.jailed)gameSound('jail');
  if(e.landed!=null&&(!phone||s.me===p.id))await revealCard(e,s,center);
  const items=(e.amounts||[]).filter(item=>!phone||item.id===s.me);
  await Promise.all([...new Set(items.map(item=>item.id))].map(id=>{
    const history=items.filter(item=>item.id===id);
    const anchor=phone?center:document.querySelector('[data-seat="'+id+'"]');
    const net=history.reduce((sum,item)=>sum+item.amount,0);
    const detail=history.map(item=>'<span>'+escape(receiptText(s,item))+'</span>').join('');
    return effect('money receipt '+(net>=0?'gain':'loss'),detail,anchor,fade,Math.min(8000,3000+history.length*650));
  }));
  if(phone)return;
  if(e.jailed)await effect('jailed',characters[p.avatar]+'<strong>'+escape(p.name)+'</strong><small>انتقال به '+escape(s.tiles[10].name)+'</small>',center,el=>{
    const jail=document.querySelector('[data-square="10"]').getBoundingClientRect(),origin=el.getBoundingClientRect();
    const dx=jail.left+jail.width/2-origin.left-origin.width/2,dy=jail.top+jail.height/2-origin.top-origin.height/2;
    return [{opacity:0,transform:'scale(.7)'},{opacity:1,transform:'scale(1)',offset:.18},{transform:'scale(1)',offset:.63},{transform:'translate('+dx+'px,'+dy+'px) scale(.13)',opacity:.85}];
  },2700);
}
