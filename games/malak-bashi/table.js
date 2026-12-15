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
function districtArt(tile){
  if(tile.type!=='land')return '';
  const column=tile.group%2*100;
  const row=Math.floor(tile.group/2)*100/3;
  return '<span class="district-art" aria-hidden="true" style="background-position:'+column+'% '+row+'%"></span>';
}
function square(t,i,s){
  let x,y;
  if(i<=10){x=11-i;y=11}else if(i<=20){x=1;y=21-i}else if(i<=30){x=i-19;y=1}else{x=11;y=i-29}
  const classes=['square','kind-'+t.type];
  if(i%10===0)classes.push('corner');
  if(i===s.players[s.turn].pos)classes.push('turn-square');
  if(i===s.auction?.tile)classes.push('auction-square');
  const pieces=s.players.filter(p=>!p.out&&p.pos===i).map(p=>
    '<span data-piece="'+p.id+'" title="'+escape(p.name)+'">'+characters[p.avatar]+'</span>').join('');
  let face='<div class="sqname">'+escape(t.name)+'</div>';
  if(t.type==='land'&&t.owner!=null){
    const owner=s.players[t.owner];
    face='<span class="land-owner" title="مالک: '+escape(owner.name)+'" aria-label="مالک: '+escape(owner.name)+'">'+characters[owner.avatar]+'</span>'+face;
  }
  if(t.type!=='land'){
    const art=tileArt(t),owner=s.players[t.owner];
    const icon=!art&&symbols[t.type]?'<em>'+symbols[t.type]+'</em>':'';
    const value=owner?'<span class="owner-seal" title="'+escape(owner.name)+'">'+characters[owner.avatar]+'<span>'+escape(owner.name)+'</span></span>'+(t.mortgage?' رهن':''):t.price?fa(t.price):'';
    face='<span class="route-index" aria-hidden="true">'+fa(i+1)+'</span>'+(art?cardArt(art):'')+
      '<div class="strip"></div><div class="sqname">'+icon+escape(t.name)+'</div><small>'+value+'</small>';
  }
  return '<div data-square="'+i+'" class="'+classes.join(' ')+'" style="grid-area:'+y+'/'+x+
    ';--band:'+(bands[t.group]||'#e4d9b8')+'">'+face+'<div class="pieces">'+pieces+'</div></div>';
}
function auctionPanel(s, interactive) {
  const auction=s.auction;
  const leader=s.players[auction.winner];
  const actor=s.players[auction.actor];
  const bids=[10,50,100].filter(step=>actor.money>=auction.bid+step);
  const buttons=interactive?'<div class="bid-options">'+bids.map(step=>
    '<button data-action="bid" data-step="'+step+'">پیشنهاد '+fa(auction.bid+step)+'</button>'
  ).join('')+btn('pass','خروج از مزایده')+'</div>':'';
  return '<section class="auction-slip"><small>مزایدهٔ ملک</small><h3>'+escape(s.tiles[auction.tile].name)+'</h3>'+
    '<strong>'+fa(auction.bid)+' سکه</strong><p>'+(leader?'بالاترین پیشنهاد از '+escape(leader.name):'در انتظار اولین پیشنهاد')+
    '</p><p>نوبت پیشنهاد '+escape(actor.name)+'</p>'+buttons+'</section>';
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
    row('بهای خرید',fa(t.price));row('رهن دولتی / فک رهن',fa(t.price/2)+' / '+fa(Math.ceil(t.price*55/100)));
    if(t.owner!=null)row('مالک',escape(s.players[t.owner].name)+(t.mortgage?' · در رهن':''));
  }
  if(t.type==='land'){
    row('اجاره زمین / گروه کامل',fa(t.rent)+' / '+fa(t.rent*2));
    row('اجاره با ۱ تا ۴ خانه',t.tariff.slice(1,5).map(fa).join('، '));
    row('اجاره هتل',fa(t.tariff[5]));row('هزینه هر ارتقا',fa(t.cost));
  }else if(t.type==='station')row('اجاره با ۱ تا ۴ ایستگاه','۲۵، ۵۰، ۱۰۰، ۲۰۰');
  else if(t.type==='utility')row('اجاره با یک / دو شرکت','۴ / ۱۰ برابر تاس');
  else if(t.fee)row('پرداخت به دولت',fa(t.fee));
  else row('اثر خانه',({chance:'برداشتن کارت شانس',quest:'رویداد محله',start:'۲۰۰ سکه برای عبور',go:'انتقال مستقیم به زندان',jail:'ملاقات یا حبس',park:'توقف آزاد'})[t.type]||'');
  return '<section class="tile-details"><small>خانهٔ فرود</small><h3>'+escape(t.name)+'</h3><dl>'+rows.join('')+'</dl></section>';
}
function lastDraw(s,type){
  return s.lastCards?.[type]||[...(s.events||[])].reverse().find(e=>e.landed!=null&&s.tiles[e.landed]?.type===type);
}
function deckPair(s){
  return '<div class="deck-pair">'+['chance','quest'].map(type=>
    '<button class="deck-stack '+type+'" data-deck="'+type+'" '+(lastDraw(s,type)?'title="نمایش آخرین کارت"':'disabled')+'>'+cardArt(type)+'<b>'+(type==='chance'?'شانس':'مأموریت محله')+'</b></button>').join('')+'</div>';
}
function receiptText(s,item){
  const who=s.players[item.id].name, other=s.players[item.party]?.name||'بانک';
  const amount=fa(Math.abs(item.amount))+' سکه';
  const reason=item.reason||'تغییر موجودی';
  if(reason==='بستن حساب ورشکسته'||reason==='اصلاح طلب پس از ورشکستگی')
    return who+' · '+reason+' · '+amount+' · طرف حساب: '+other;
  return who+' '+amount+(item.amount>0?' از '+other+' گرفت':' به '+other+' پرداخت')+' · '+reason;
}
function receiptsPanel(s){
  const lines=(s.events||[]).flatMap(e=>(e.amounts||[]).map(item=>receiptText(s,item))).reverse().slice(0,12);
  return lines.length?'<details class="rail-receipts"><summary>گردش سکه‌ها</summary><ul>'+lines.map(x=>'<li>'+escape(x)+'</li>').join('')+'</ul></details>':'';
}
function turnOrder(s){
  if(!s.order)return '';
  return '<details class="turn-order"><summary>ترتیب نوبت‌ها</summary><ol>'+s.order.map(id=>
    '<li>'+escape(s.players[id].name)+' · '+s.opening.rolls[id].map(([a,b])=>fa(a+b)).join(' / ')+'</li>').join('')+'</ol></details>';
}
function table(s){
  const active=s.players[decisionPlayer(s)];
  const roll=(s.events||[]).filter(e=>e.dice.length).at(-1);
  const position=s.auction?.tile??s.players[s.turn].pos;
  const phase=s.auction?'مزایدهٔ ملک':s.offer?'بررسی پیشنهاد':active.money<0?'تسویهٔ بدهی':
    s.phase==='buy'?'تصمیم خرید':s.phase==='roll'?'در انتظار تاس':'پایان حرکت';
  const fullscreen=document.fullscreenEnabled?'<button class="screen-toggle" data-screen>تمام‌صفحه</button>':'';
  const city=s.city==='شیراز'?'shiraz':'tehran';
  const property=s.tiles[position];
  const purchase=s.phase==='buy'&&property.type==='land'&&!s.offer;
  const headline=s.auction?auctionPanel(s,false):purchase?
    '<article class="district-print">'+districtArt(property)+'<div class="print-caption"><div><small>'+escape(s.city)+' · سند محله</small><h2>'+escape(property.name)+'</h2></div><b>'+fa(property.price)+' سکه</b></div></article>':
    '<div class="city-caption"><small>ملاک‌باشی</small><h1>'+escape(s.city)+'</h1></div>';
  const last=roll?.landed??roll?.to??position;
  return '<div class="salon broadcast"><aside class="roster"><div class="rail-heading"><h2>بازیکنان میز</h2><span>'+fa(s.players.filter(p=>!p.out).length)+' نفر در بازی</span></div>'+
    (s.order||s.players.map(p=>p.id)).map(id=>playerCard(s,s.players[id])).join('')+turnOrder(s)+receiptsPanel(s)+'<details class="rail-deed"><summary>سند خانهٔ فرود</summary>'+tileDetails(s,last)+'</details></aside>'+
    '<div class="table-wrap"><div class="board">'+s.tiles.map((t,i)=>square(t,i,s)).join('')+
    '<section class="felt stage '+city+'"><div class="stage-top"><span>دور '+fa(s.round)+'</span>'+fullscreen+'</div>'+
    '<div class="city-scene">'+deckPair(s)+headline+'</div><div class="live-desk"><div class="desk-player">'+characters[active.avatar]+
    '<div><small>'+phase+'</small><strong>'+escape(active.name)+'</strong></div></div><div class="desk-location"><small>خانهٔ '+fa(position+1)+'</small><strong>'+
    escape(s.tiles[position].name)+'</strong></div>'+dice(s)+'</div><div class="desk-event">'+eventNote(s)+'</div></section></div></div></div>';
}
function controls(s,me){
  if(me.out)return '<p>ورشکسته شدی؛ می‌توانی ادامهٔ بازی را دنبال کنی.</p>';
  if(s.offer?.item==='swap'){
    const o=s.offer;
    const describe=x=>[...x.tiles.map(i=>escape(s.tiles[i].name)+(s.tiles[i].mortgage?' (رهن)':'')),fa(x.cash)+' سکه',fa(x.cards)+' کارت آزادی'].join('، ');
    return '<h3>پیشنهاد معاوضه</h3><p>'+escape(s.players[s.turn].name)+' می‌دهد: '+describe(o.give)+'</p><p>'+escape(s.players[o.buyer].name)+' می‌دهد: '+describe(o.take)+'</p><p>هزینهٔ انتقال برای دریافت‌کنندهٔ اول / دوم: '+fa(o.take.fee)+' / '+fa(o.give.fee)+' سکه</p>'+
      (me.id===o.buyer?btn('accept','تأیید معامله')+btn('decline','رد پیشنهاد'):me.id===s.turn?btn('cancel','لغو پیشنهاد'):'در انتظار پاسخ خریدار');
  }
  if(s.offer){const o=s.offer;return '<h3>پیشنهاد فروش '+(o.item==='release'?'کارت آزادی':escape(s.tiles[o.tile].name))+'</h3><p>'+fa(o.price)+' سکه به '+escape(s.players[o.buyer].name)+'</p>'+(me.id===o.buyer?btn('accept','قبول معامله')+btn('decline','رد پیشنهاد'):me.id===s.turn?btn('cancel','لغو پیشنهاد'):'در انتظار پاسخ خریدار')}
  if(s.auction)return auctionPanel(s,s.auction.actor===me.id);
  if(me.id!==s.turn)return 'نوبت '+escape(s.players[s.turn].name);
  if(me.money<0)return '<p>بدهی '+fa(-me.money)+' سکه · ارزش قابل نقد '+fa(s.liquidation)+' سکه</p><button data-page="deeds">دفتر املاک</button>'+(s.cards?'<button data-page="cards">کارت‌های من</button>':'')+(me.money+s.liquidation<0?btn('bankrupt','اعلام ورشکستگی'):'');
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
  let plan='';
  if(t.type==='land'){
    const missing=group.filter(x=>x.owner!==me.id).map(x=>escape(x.name));
    const level=Math.min(...group.map(x=>x.level));
    const advice=missing.length?'برای تکمیل گروه: '+missing.join('، '):
      group.some(x=>x.mortgage)?'ابتدا رهن سندهای گروه را آزاد کن.':
      t.level===5?'هتل ساخته شده است.':t.level>level?'اول روی ملک کم‌ساختمان‌تر این گروه بساز.':
      'ارتقای بعدی: '+(level===4?'هتل':'خانه')+' · هزینه '+fa(t.cost)+' · اجاره پس از ساخت '+fa(t.tariff[t.level+1])+' سکه';
    plan='<p class="build-plan">'+advice+'</p>';
  }
  if(s.turn===me.id&&!s.auction&&!s.offer){
    if(t.mortgage)buttons+=action('redeem','فک رهن · '+fa(Math.ceil(t.price*55/100)));
    else{
      if(!group.some(x=>x.level))buttons+=action('mortgage','رهن · '+fa(t.price/2));
      if(t.type==='land'&&group.every(x=>x.owner===me.id&&!x.mortgage&&x.level>=t.level)&&t.level<5&&(t.level===4?s.stock.hotels:s.stock.houses)>0&&me.money>=t.cost)buttons+=action('build',(t.level===4?'ساخت هتل':'ساخت خانه')+' · '+fa(t.cost));
      if(t.level===5&&s.stock.houses<4)buttons+=action('sellGroup','فروش همهٔ ساختمان‌های گروه');
      if(t.level&&(t.level!==5||s.stock.houses>=4)&&group.every(x=>x.level<=t.level))buttons+=action('sell','فروش ساختمان · '+fa(t.cost/2));
    }
  }
  if(s.turn===me.id&&!s.auction&&!s.offer&&!t.mortgage&&!group.some(x=>x.level)){
    buttons+=saleForm(s,me,t.price,'data-tile="'+i+'"');
  }
  return '<article class="property" style="--band:'+(bands[t.group]||'#c6b689')+'">'+districtArt(t)+'<strong>'+escape(t.name)+'</strong><small>'+fa(t.price)+' سکه'+(t.mortgage?' · در رهن':t.level===5?' · هتل':t.level?' · '+fa(t.level)+' خانه':'')+'</small>'+plan+buttons+'</article>';
}
function swapForm(s,me) {
  function bundle(owner,side){
    const assets=s.tiles.map((t,i)=>{
      if(t.owner!==owner.id||t.type==='land'&&s.tiles.some(x=>x.group===t.group&&x.level))return '';
      return '<label><input type="checkbox" value="'+i+'">'+escape(t.name)+(t.mortgage?' · رهن، هزینهٔ انتقال '+fa(Math.ceil(t.price/20)):'')+'</label>';
    }).join('');
    return '<fieldset data-side="'+side+'"><legend>دارایی پیشنهادی '+escape(owner.name)+'</legend>'+assets+
      '<label>سکه<input type="number" class="cash" min="0" value="0"></label><label>کارت آزادی<input type="number" class="cards" min="0" value="0"></label></fieldset>';
  }
  return '<details class="swap"><summary>معاوضه با بازیکنان</summary>'+s.players.filter(p=>p.id!==me.id&&!p.out).map(p=>
    '<details><summary>'+escape(p.name)+'</summary>'+bundle(me,'give')+bundle(p,'take')+
    '<button data-action="swap" data-buyer="'+p.id+'">ارسال پیشنهاد به '+escape(p.name)+'</button></details>').join('')+'</details>';
}
let controllerPage='turn';
function controller(s,me){
  const count=s.tiles.filter(t=>t.owner===me.id).length;
  const tabs=[['turn','⚄','نوبت بازی'],['deeds','▤','سندها · '+fa(count)],['cards','✧','کارت‌ها · '+fa(s.cards)]];
  const nav=tabs.map(([key,icon,title])=>'<button data-page="'+key+'" aria-pressed="'+(controllerPage===key)+'"><i>'+icon+'</i>'+title+'</button>').join('');
  let content='';
  if(controllerPage==='deeds'){
    content='<h2>دفتر املاک</h2><p>بانک · '+fa(s.stock.houses)+' خانه و '+fa(s.stock.hotels)+' هتل</p>'+(s.turn===me.id&&!s.offer&&!s.auction?swapForm(s,me):'')+ (s.tiles.map((t,i)=>t.owner===me.id?deed(t,i,s,me):'').join('')||'<p>هنوز سندی نداری. وقتی روی ملک آزاد ایستادی، می‌توانی آن را بخری.</p>');
  }else if(controllerPage==='cards'){
    content='<h2>کارت‌های من</h2><div class="ticket"><i>✧</i><div><strong>آزادی از زندان</strong><small>'+fa(s.cards)+' کارت در دست</small></div></div>'+(s.cards&&me.jail!=null&&s.turn===me.id&&s.phase==='roll'&&!s.offer?btn('card','استفاده از کارت آزادی'):'');
    content+='<article><small>در رهن دولت · '+fa(s.pledged||0)+'</small>';
    if(s.turn===me.id&&!s.offer&&!s.auction&&!me.out){
      if(s.cards)content+=saleForm(s,me,50,'data-item="release"');
      if(s.pledged)content+=btn('redeemCard','فک رهن یک کارت · ۲۸ سکه');
    }
    content+='</article>';
  }else{
    content='<div class="turn-head">'+districtArt(s.tiles[me.pos])+'<div><small>خانهٔ '+fa(me.pos+1)+' از '+fa(s.tiles.length)+'</small><h2>'+escape(s.tiles[me.pos].name)+'</h2></div>'+dice(s)+'</div>'+eventNote(s)+'<div class="action-tray">'+controls(s,me)+'</div><details class="phone-deed"><summary>جزئیات خانه و تعرفه‌ها</summary>'+tileDetails(s,me.pos)+'</details>';
  }
  return '<div class="handset '+(s.city==='شیراز'?'city-shiraz':'city-tehran')+'"><aside class="identity">'+characters[me.avatar]+'<div><strong>'+escape(me.name)+'</strong><small>'+escape(s.city)+' · دور '+fa(s.round)+'</small></div><div class="balance"><small>موجودی کیف پول</small><b>'+fa(me.money)+'</b> سکه</div></aside><section class="console"><nav>'+nav+'</nav><div class="console-pane">'+content+turnOrder(s)+'</div></section></div>';
}
