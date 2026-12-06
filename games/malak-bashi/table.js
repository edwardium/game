const characterNames=['حافظ','سعدی','برج میلاد','برج آزادی','فروهر','تخت جمشید'];
const characters=characterNames.map((name,i)=>'<i class="medal m'+i+'" role="img" aria-label="'+name+'"></i>');
const icons={coin:'◉',deed:'▤'};
const bands=['#a76d4b','#73c2ce','#c776aa','#e9954c','#d56557','#e8c756','#69a47a','#6288ca'];
const symbols={start:'➜',station:'⇄',utility:'⚙',quest:'✉',chance:'?',tax:'⚖',jail:'▥',park:'P',go:'↪'};
function chooseAvatar(s){
  const available=characters.map((v,i)=>!s.players.some(p=>p.avatar===i)?i:-1).filter(i=>i>=0);
  return '<fieldset><legend>کاراکترت را انتخاب کن</legend>'+available.map((i,j)=>'<label class="avatar"><input type="radio" name="avatar" value="'+i+'" '+(!j?'checked':'')+'><span>'+characters[i]+'<small>'+characterNames[i]+'</small></span></label>').join('')+'</fieldset>';
}
function dice(s){
  const faces=[[],[4],[0,8],[0,4,8],[0,2,6,8],[0,2,4,6,8],[0,2,3,5,6,8]];
  const values=s.dice.length?s.dice:[0,0];
  return '<div class="dice" role="img" aria-label="'+(s.dice.length?'تاس‌ها '+values.map(fa).join(' و '):'در انتظار تاس')+'">'+values.map(n=>'<b class="die-face" aria-hidden="true">'+(n?faces[n].map(i=>'<i style="grid-area:'+ (1+Math.floor(i/3))+'/'+(1+i%3)+'"></i>').join(''):'<span>✦</span>')+'</b>').join('')+'</div>';
}
function tileArt(t){
  if(t.type==='tax')return t.fee===100?'dues':'tax';
  if(t.type==='utility')return t.name==='اداره برق'?'power':'water';
  return ['chance','quest','jail','station'].includes(t.type)?t.type:null;
}
function cardArt(type){
  return '<span class="card-art '+type+'" aria-hidden="true"></span>';
}
function eventNote(s){
  const eventTile=s.tiles.find(t=>['chance','tax','quest'].includes(t.type)&&s.players.some(p=>s.log.startsWith(p.name+' به '+t.name+' رسید · ')));
  const type=eventTile&&tileArt(eventTile);
  return type?'<div class="revealed-card">'+cardArt(type)+'<span>'+escape(s.log)+'</span></div>':'<p class="ticker">'+escape(s.log)+'</p>';
}
function square(t,i,s){
  let x,y;
  if(i<=10){x=11-i;y=11}else if(i<=20){x=1;y=21-i}else if(i<=30){x=i-19;y=1}else{x=11;y=i-29}
  const owner=s.players[t.owner];
  return '<div data-square="'+i+'" class="square kind-'+t.type+' '+(i%10===0?'corner':'')+'" style="grid-area:'+y+'/'+x+';--band:'+(bands[t.group]||'#e4d9b8')+'">'+(tileArt(t)?cardArt(tileArt(t)):'')+'<div class="strip">'+(t.level===5?'🏨':'▪'.repeat(t.level||0))+'</div><div class="sqname">'+(symbols[t.type]&&!tileArt(t)?'<em>'+symbols[t.type]+'</em>':'')+escape(t.name)+'</div><small>'+(owner?characters[owner.avatar]+(t.mortgage?' رهن':''):t.price?fa(t.price):'')+'</small><div class="pieces">'+s.players.filter(p=>!p.out&&p.pos===i).map(p=>'<span data-piece="'+p.id+'" title="'+escape(p.name)+'">'+characters[p.avatar]+'</span>').join('')+'</div></div>';
}
function decisionPlayer(s){return s.auction?.actor??s.offer?.buyer??s.turn;}
function playerCard(s,p){
  const current=decisionPlayer(s)===p.id;
  const cue=s.auction?'نوبت پیشنهاد':s.offer?'پاسخ به معامله':'نوبت بازی';
  const count=s.tiles.filter(t=>t.owner===p.id).length;
  return '<article class="seat '+(current?'current':'')+'" data-seat="'+p.id+'">'+characters[p.avatar]+'<div class="seat-title"><strong>'+escape(p.name)+'</strong><small>'+(p.out?'ورشکسته':p.jail!=null?'در زندان':characterNames[p.avatar])+'</small></div>'+(current?'<b class="turn-lamp">◆ '+cue+'</b>':'')+'<div class="seat-stats"><span>◉ '+fa(p.money)+' سکه</span><span>▤ '+fa(count)+' سند</span></div></article>';
}
function tileDetails(s,i){
  const t=s.tiles[i], rows=[];
  const row=(name,value)=>rows.push('<div><dt>'+name+'</dt><dd>'+value+'</dd></div>');
  if(t.price){
    row('بهای خرید',fa(t.price));row('رهن دولتی / فک رهن',fa(t.price/2)+' / '+fa(Math.ceil(t.price*.55)));
    if(t.owner!=null)row('مالک',escape(s.players[t.owner].name)+(t.mortgage?' · در رهن':''));
  }
  if(t.type==='land'){
    row('اجاره زمین / گروه کامل',fa(t.rent)+' / '+fa(t.rent*2));
    row('اجاره با ۱ تا ۴ خانه',(s.rentFactors||[1,5,15,35,45,55]).slice(1,5).map(f=>fa(t.rent*f)).join('، '));
    row('اجاره هتل',fa(t.rent*55));row('هزینه هر ارتقا',fa(t.cost));
  }else if(t.type==='station')row('اجاره با ۱ تا ۴ ایستگاه','۲۵، ۵۰، ۱۰۰، ۲۰۰');
  else if(t.type==='utility')row('اجاره با یک / دو شرکت','۴ / ۱۰ برابر تاس');
  else if(t.fee)row('پرداخت به دولت',fa(t.fee));
  else row('اثر خانه',({chance:'برداشتن کارت شانس',quest:'رویداد محله',start:'۲۰۰ سکه برای عبور',go:'انتقال مستقیم به زندان',jail:'ملاقات یا حبس',park:'توقف آزاد'})[t.type]||'');
  return '<section class="tile-details"><small>خانهٔ فرود</small><h3>'+escape(t.name)+'</h3><dl>'+rows.join('')+'</dl></section>';
}
function table(s){
  const active=s.players[decisionPlayer(s)];
  const roll=(s.events||[]).filter(e=>e.dice.length).at(-1);
  return '<div class="salon"><aside class="roster"><h2>بازیکنان میز</h2>'+s.players.map(p=>playerCard(s,p)).join('')+tileDetails(s,roll?.landed??roll?.to??s.players[s.turn].pos)+'</aside><div class="table-wrap"><div class="board">'+s.tiles.map((t,i)=>square(t,i,s)).join('')+'<section class="felt '+(s.city==='شیراز'?'shiraz':'tehran')+'"><div class="engraving" aria-hidden="true">❖</div><small>شهر '+escape(s.city)+'　 •　 دور '+fa(s.round)+'</small><h1>ملاک باشی</h1><div class="turn-badge">'+characters[active.avatar]+'<div><small>'+(s.auction?'نوبت پیشنهاد':s.offer?'پاسخ به معامله':'نوبت بازی')+'</small><strong>'+escape(active.name)+'</strong></div></div>'+dice(s) +eventNote(s)+(s.auction?'<b>مزایده · '+fa(s.auction.bid)+' سکه</b>':'')+'</section></div></div></div>';
}
function controls(s,me){
  if(me.out)return '<p>ورشکسته شدی؛ می‌توانی ادامهٔ بازی را دنبال کنی.</p>';
  if(s.offer){const o=s.offer;return '<h3>پیشنهاد فروش '+(o.item==='release'?'کارت آزادی':escape(s.tiles[o.tile].name))+'</h3><p>'+fa(o.price)+' سکه به '+escape(s.players[o.buyer].name)+'</p>'+(me.id===o.buyer?btn('accept','قبول معامله')+btn('decline','رد پیشنهاد'):me.id===s.turn?btn('cancel','لغو پیشنهاد'):'در انتظار پاسخ خریدار')}
  if(s.auction){const v=s.auction;return '<h3>مزایدهٔ '+escape(s.tiles[v.tile].name)+'</h3><p>پیشنهاد فعلی '+fa(v.bid)+' سکه</p>'+(v.actor===me.id?(me.money>=v.bid+10?btn('bid','پیشنهاد '+fa(v.bid+10)+' سکه'):'')+btn('pass','خروج از مزایده'):'نوبت پیشنهاد '+escape(s.players[v.actor].name))}
  if(me.id!==s.turn)return 'نوبت '+escape(s.players[s.turn].name);
  if(me.money<0)return '<p>بدهی را با فروش ساختمان یا رهن سند بپرداز.</p>'+btn('bankrupt','اعلام ورشکستگی');
  if(s.phase==='roll')return (me.jail!=null?'<p>در زندان هستی. جفت بیاور یا پیش از تاس آزاد شو.</p>'+(me.money>=50?btn('bail','وثیقه · ۵۰ سکه'):'')+(s.cards?btn('card','کارت آزادی'):''):'')+btn('roll','تاس بریز');
  const t=s.tiles[me.pos];
  if(s.phase==='buy')return (me.money>=t.price?btn('buy','خرید سند · '+fa(t.price)):'')+btn('auction','شروع مزایده');
  return btn('next',s.extra?'نوبت اضافه':'پایان نوبت');
}
function saleForm(s,me,price,asset){
  const buyers=s.players.filter(p=>!p.out&&p.id!==me.id).map(p=>'<option value="'+p.id+'">'+escape(p.name)+'</option>').join('');
  return '<details><summary>پیشنهاد فروش</summary><label>خریدار<select class="buyer">'+buyers+'</select></label><label>قیمت پیشنهادی<input class="ask" type="number" min="1" value="'+price+'"></label><button data-action="offer" '+asset+'>ارسال پیشنهاد</button></details>';
}
function deed(t,i,s,me){
  const group=s.tiles.filter(x=>x.type==='land'&&x.group===t.group);
  const action=(a,label)=>'<button data-action="'+a+'" data-tile="'+i+'">'+label+'</button>';
  let buttons='';
  if(s.turn===me.id&&!s.auction&&!s.offer){
    if(t.mortgage)buttons+=action('redeem','فک رهن · '+fa(Math.ceil(t.price*.55)));
    else{
      if(!group.some(x=>x.level))buttons+=action('mortgage','رهن · '+fa(t.price/2));
      if(t.type==='land'&&group.every(x=>x.owner===me.id&&!x.mortgage&&x.level>=t.level)&&t.level<5)buttons+=action('build',(t.level===4?'ساخت هتل':'ساخت خانه')+' · '+fa(t.cost));
      if(t.level&&group.every(x=>x.level<=t.level))buttons+=action('sell','فروش ساختمان · '+fa(t.cost/2));
    }
  }
  if(s.turn===me.id&&!s.auction&&!s.offer&&!t.mortgage&&!group.some(x=>x.level)){
    buttons+=saleForm(s,me,t.price,'data-tile="'+i+'"');
  }
  return '<article class="property" style="--band:'+(bands[t.group]||'#c6b689')+'"><strong>'+escape(t.name)+'</strong><small>'+fa(t.price)+' سکه'+(t.mortgage?' · در رهن':t.level===5?' · هتل':t.level?' · '+fa(t.level)+' خانه':'')+'</small>'+buttons+'</article>';
}
let controllerPage='turn';
function controller(s,me){
  const count=s.tiles.filter(t=>t.owner===me.id).length;
  const tabs=[['turn','⚄','نوبت بازی'],['deeds','▤','سندها · '+fa(count)],['cards','✧','کارت‌ها · '+fa(s.cards)]];
  const nav=tabs.map(([key,icon,title])=>'<button data-page="'+key+'" aria-pressed="'+(controllerPage===key)+'"><i>'+icon+'</i>'+title+'</button>').join('');
  let content='';
  if(controllerPage==='deeds'){
    content='<h2>دفتر املاک</h2>'+ (s.tiles.map((t,i)=>t.owner===me.id?deed(t,i,s,me):'').join('')||'<p>هنوز سندی نداری. وقتی روی ملک آزاد ایستادی، می‌توانی آن را بخری.</p>');
  }else if(controllerPage==='cards'){
    content='<h2>کارت‌های من</h2><div class="ticket"><i>✧</i><div><strong>آزادی از زندان</strong><small>'+fa(s.cards)+' کارت در دست</small></div></div>'+(s.cards&&me.jail!=null&&s.turn===me.id&&s.phase==='roll'&&!s.offer?btn('card','استفاده از کارت آزادی'):'');
    content+='<article><small>در رهن دولت · '+fa(s.pledged||0)+'</small>';
    if(s.turn===me.id&&!s.offer&&!s.auction&&!me.out){
      if(s.cards)content+=btn('pledgeCard','رهن یک کارت · ۲۵ سکه')+saleForm(s,me,50,'data-item="release"');
      if(s.pledged)content+=btn('redeemCard','فک رهن یک کارت · ۲۸ سکه');
    }
    content+='</article>';
  }else{
    content='<div class="turn-head"><div><small>موقعیت مهره</small><h2>'+escape(s.tiles[me.pos].name)+'</h2></div>'+dice(s)+'</div>'+eventNote(s)+'<div class="action-tray">'+controls(s,me)+'</div>';
  }
  return '<div class="rotate-note">برای چیدمان افقی، گوشی را بچرخانید ↻</div><div class="handset"><aside class="identity">'+characters[me.avatar]+'<div><strong>'+escape(me.name)+'</strong><small>'+characterNames[me.avatar]+'</small></div><div class="balance"><small>موجودی کیف پول</small><b>'+fa(me.money)+'</b> سکه</div></aside><section class="console"><nav>'+nav+'</nav><div class="console-pane">'+content+'</div></section></div>';
}
