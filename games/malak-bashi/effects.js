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
    if(el.animate)await el.animate(steps,{duration:reduced?650:duration,easing:'ease-in-out',fill:'both'}).finished;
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
      ghost.style.transform=target;
      if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
        square(pos)?.animate([{boxShadow:'inset 0 0 0 4px #ffcf52'},{boxShadow:'inset 0 0 0 0 transparent'}],650);
        await ghost.animate([{transform:previous},{transform:target}],{duration:190,easing:'ease-out'}).finished;
      }
      previous=target;
    }
  }finally{ghost.remove();hidden.remove()}
}
async function animateEvent(e,s){
  const phone=s.me!=null,center=document.querySelector(phone?'.console':'.felt'),p=s.players[e.actor];
  const fade=()=>[{opacity:0,transform:'translateY(8px)'},{opacity:1,offset:.12},{opacity:1,offset:.86},{opacity:0,transform:'translateY(-8px)'}];
  if(e.dice.length)await effect('roll','<small>تاس '+escape(p.name)+'</small>'+dice({dice:e.dice}),center,fade,1550);
  if(!phone)await walkPiece(e,p);
  if(e.landed!=null&&s.tiles[e.landed].type==='quest'&&(!phone||s.me===p.id)){
    await effect('mission',cardArt('quest')+'<strong>مأموریت محله</strong><span>'+escape(e.log)+'</span>',document.querySelector(phone?'.console':'.felt'),fade,3400);
  }
  if(phone)return;
  await Promise.all(e.amounts.map(({id,amount})=>effect('money '+(amount>0?'gain':'loss'),'<small>'+escape(s.players[id].name)+'</small><b dir="ltr">'+(amount>0?'+':'−')+fa(Math.abs(amount))+' ◉</b>',document.querySelector('[data-seat="'+id+'"]'),fade,1700)));
  if(e.jailed)await effect('jailed',characters[p.avatar]+'<strong>'+escape(p.name)+'</strong><small>انتقال به '+escape(s.tiles[10].name)+'</small>',center,el=>{
    const jail=document.querySelector('[data-square="10"]').getBoundingClientRect(),origin=el.getBoundingClientRect();
    const dx=jail.left+jail.width/2-origin.left-origin.width/2,dy=jail.top+jail.height/2-origin.top-origin.height/2;
    return [{opacity:0,transform:'scale(.7)'},{opacity:1,transform:'scale(1)',offset:.18},{transform:'scale(1)',offset:.63},{transform:'translate('+dx+'px,'+dy+'px) scale(.13)',opacity:.85}];
  },2700);
}
