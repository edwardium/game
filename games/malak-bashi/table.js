const characters=['🦊','🐼','🐯','🐸','🐧','🐨'];
const characterNames=['روباه','پاندا','ببر','قورباغه','پنگوئن','کوالا'];
const bands=['#a76d4b','#73c2ce','#c776aa','#e9954c','#d56557','#e8c756','#69a47a','#6288ca'];
const symbols={start:'➜',station:'🚇',utility:'⚙',quest:'✉',chance:'?',tax:'⚖',jail:'▥',park:'Ⓟ',go:'↪'};
function chooseAvatar(s){
  const available=characters.map((v,i)=>!s.players.some(p=>p.avatar===i)?i:-1).filter(i=>i>=0);
  return '<fieldset><legend>کاراکترت را انتخاب کن</legend>'+available.map((i,j)=>'<label class="avatar"><input type="radio" name="avatar" value="'+i+'" '+(!j?'checked':'')+'><span>'+characters[i]+'<small>'+characterNames[i]+'</small></span></label>').join('')+'</fieldset>';
}
function dice(s){return '<div class="dice" aria-label="تاس‌ها">'+(s.dice.length?s.dice:['','']).map(n=>'<b>'+(n?'⚀⚁⚂⚃⚄⚅'[n-1]:'·')+'</b>').join('')+'</div>'}
function square(t,i,s){
  let x,y;
  if(i<=10){x=11-i;y=11}else if(i<=20){x=1;y=21-i}else if(i<=30){x=i-19;y=1}else{x=11;y=i-29}
  const owner=s.players[t.owner];
  return '<div class="square '+(i%10===0?'corner':'')+'" style="grid-area:'+y+'/'+x+';--band:'+(bands[t.group]||'#e4d9b8')+'"><div class="strip">'+(t.level===5?'🏨':'▪'.repeat(t.level||0))+'</div><div class="sqname">'+(symbols[t.type]?'<em>'+symbols[t.type]+'</em>':'')+escape(t.name)+'</div><small>'+(owner?characters[owner.avatar]+(t.mortgage?' رهن':''):t.price?fa(t.price):'')+'</small><div class="pieces">'+s.players.filter(p=>!p.out&&p.pos===i).map(p=>'<span title="'+escape(p.name)+'">'+characters[p.avatar]+'</span>').join('')+'</div></div>';
}
function table(s){
  const active=s.players[s.turn];
  return '<div class="table-wrap"><div class="board">'+s.tiles.map((t,i)=>square(t,i,s)).join('')+'<div class="felt"><div class="seal">✦</div><small>میز '+digits(s.code)+'　/　دور '+fa(s.round)+'</small><h1>ملاک باشی</h1><h2>'+escape(s.city)+'</h2>'+dice(s)+'<b>'+characters[active.avatar]+' نوبت '+escape(active.name)+'</b><p>'+escape(s.log)+'</p>'+(s.auction?'<b>مزایده · پیشنهاد '+fa(s.auction.bid)+' سکه</b>':'')+'<div class="gamerow">'+s.players.map(p=>'<span>'+characters[p.avatar]+' '+escape(p.name)+' · '+(p.out?'ورشکسته':fa(p.money))+'</span>').join('')+'</div></div></div></div>';
}
function controls(s,me){
  if(me.out)return '<p>ورشکسته شدی؛ می‌توانی ادامهٔ بازی را دنبال کنی.</p>';
  if(s.offer){const o=s.offer;return '<h3>پیشنهاد فروش '+escape(s.tiles[o.tile].name)+'</h3><p>'+fa(o.price)+' سکه به '+escape(s.players[o.buyer].name)+'</p>'+(me.id===o.buyer?btn('accept','قبول معامله')+btn('decline','رد پیشنهاد'):me.id===s.turn?btn('cancel','لغو پیشنهاد'):'در انتظار پاسخ خریدار')}
  if(s.auction){const v=s.auction;return '<h3>مزایدهٔ '+escape(s.tiles[v.tile].name)+'</h3><p>پیشنهاد فعلی '+fa(v.bid)+' سکه</p>'+(v.actor===me.id?(me.money>=v.bid+10?btn('bid','پیشنهاد '+fa(v.bid+10)+' سکه'):'')+btn('pass','خروج از مزایده'):'نوبت پیشنهاد '+escape(s.players[v.actor].name))}
  if(me.id!==s.turn)return 'نوبت '+escape(s.players[s.turn].name);
  if(me.money<0)return '<p>بدهی را با فروش ساختمان یا رهن سند بپرداز.</p>'+btn('bankrupt','اعلام ورشکستگی');
  if(s.phase==='roll')return (me.jail!=null?'<p>در زندان هستی. جفت بیاور یا پیش از تاس آزاد شو.</p>'+(me.money>=50?btn('bail','وثیقه · ۵۰ سکه'):'')+(s.cards?btn('card','کارت آزادی'):''):'')+btn('roll','تاس بریز');
  const t=s.tiles[me.pos];
  if(s.phase==='buy')return (me.money>=t.price?btn('buy','خرید سند · '+fa(t.price)):'')+btn('auction','شروع مزایده');
  return btn('next',s.extra?'نوبت اضافه':'پایان نوبت');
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
    const options=s.players.filter(p=>!p.out&&p.id!==me.id).map(p=>'<option value="'+p.id+'">'+escape(p.name)+'</option>').join('');
    buttons+='<details><summary>پیشنهاد فروش</summary><label>خریدار<select class="buyer">'+options+'</select></label><label>قیمت پیشنهادی<input class="ask" type="number" min="1" value="'+t.price+'"></label>'+action('offer','ارسال پیشنهاد')+'</details>';
  }
  return '<article class="property" style="--band:'+(bands[t.group]||'#c6b689')+'"><strong>'+escape(t.name)+'</strong><small>'+fa(t.price)+' سکه'+(t.mortgage?' · در رهن':t.level===5?' · هتل':t.level?' · '+fa(t.level)+' خانه':'')+'</small>'+buttons+'</article>';
}
function controller(s,me){
  const owned=s.tiles.map((t,i)=>t.owner===me.id?deed(t,i,s,me):'').join('');
  return '<div class="dashboard"><div class="wallet"><span class="portrait">'+characters[me.avatar]+'</span><small>کیف پول '+escape(me.name)+'</small><strong>'+fa(me.money)+' <small>سکه</small></strong></div><div class="widget"><small>موقعیت مهره</small><h2>'+escape(s.tiles[me.pos].name)+'</h2><p>'+escape(s.log)+'</p>'+dice(s)+controls(s,me)+'</div><div class="widget"><small>کارت‌های من</small><h2>🎟　'+fa(s.cards)+' کارت آزادی</h2></div><div class="widget"><small>دفتر املاک</small><h2>سندهای من</h2>'+(owned||'با خرید اولین ملک، سندش اینجا می‌آید.')+'</div></div>';
}
