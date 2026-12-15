const {randomInt}=require('node:crypto');
// Six rents printed on each district deed, from empty land through hotel.
const deedRents=[
  [2,12,32,68,96,138],[4,18,42,84,119,165],[6,24,64,126,184,255],
  [6,27,70,139,201,278],[8,34,81,160,226,312],[10,42,106,210,295,390],
  [10,45,112,224,310,418],[12,51,129,249,344,465],[14,62,151,284,390,525],
  [14,65,161,302,420,550],[16,71,177,328,448,593],[18,82,199,368,491,646],
  [18,87,211,389,520,678],[20,94,228,417,561,725],[22,104,252,455,608,787],
  [22,109,265,479,639,824],[24,117,280,509,675,875],[26,129,306,549,732,938],
  [26,134,321,576,765,981],[28,143,343,611,811,1039],[35,176,410,724,952,1220],
  [50,230,530,925,1205,1530]
];
function stock(room){
  let houses=32, hotels=12;
  for(const t of room.tiles){
    if(t.level===5) hotels--;
    else houses-=t.level||0;
  }
  return {houses,hotels};
}
const cities={
  تهران:['عودلاجان','سنگلج','شوش','میدان خراسان','منیریه','بهارستان','امیریه','سلسبیل','نارمک','تهرانپارس','هفت‌حوض','یوسف‌آباد','گیشا','امیرآباد','ونک','پاسداران','سعادت‌آباد','نیاوران','قیطریه','فرمانیه','تجریش','زعفرانیه'],
  شیراز:['سنگ سیاه','سردزک','لب آب','درب شاهزاده','بازار مرغ','اسحاق‌بیگ','دروازه کازرون','گود عربان','آستانه','ابیوردی','باغ تخت','زرگری','چمران','تاچارا','قصردشت','عفیف‌آباد','فرهنگ‌شهر','معالی‌آباد','قدوسی غربی','ستارخان','ارم','ستاد']
};
const groups=[[1,3],[6,8,9],[11,13,14],[16,18,19],[21,23,24],[26,27,29],[31,32,34],[37,39]];
function board(city){
  const tiles=Array(40), stations=city==='تهران'?['راه‌آهن','تجریش','صادقیه','فرهنگسرا']:['احسان','زندیه','نمازی','وکیل‌الرعایا'];
  let k=0;
  groups.forEach((g,group)=>g.forEach((i,j)=>{
    tiles[i]={type:'land',group,name:cities[city][k],tariff:deedRents[k],rent:deedRents[k++][0],price:group===7?350+j*50:60+group*40+(j===2?20:0),cost:50*(1+Math.floor(group/2)),level:0};
  }));
  function put(i,type,name,extra={}){tiles[i]={type,name,...extra}}
  put(0,'start','شروع');put(10,'jail',city==='تهران'?'زندان اوین':'زندان عادل‌آباد');put(20,'park','پارکینگ آزاد');put(30,'go','برو به زندان');
  [5,15,25,35].forEach((i,j)=>put(i,'station','ایستگاه '+stations[j],{price:200}));
  put(12,'utility','اداره برق',{price:150});put(28,'utility','آب و فاضلاب',{price:150});
  [2,17,33].forEach(i=>put(i,'quest','مأموریت محله'));[7,22,36].forEach(i=>put(i,'chance','کارت شانس'));
  put(4,'tax','مالیات درآمد',{fee:200});put(38,'tax','عوارض شهری',{fee:100});return tiles;
}
function requireMove(ok,msg='این حرکت ممکن نیست'){if(!ok)throw Error(msg)}
function setOwned(r,t){return groups[t.group].every(i=>r.tiles[i].owner===t.owner)}
function jail(r,p){p.pos=10;p.jail=0;r.extra=false;r.doubles=0;r.phase='end';r.log+=' · انتقال به '+r.tiles[10].name}
function cash(r,p,amount,reason,party=null){
  p.money+=amount;
  if(amount)r.receipts?.push({id:p.id,amount,reason,party});
}
function payment(r,from,to,amount,reason){
  if(from)cash(r,from,-amount,reason,to?.id);
  if(to)cash(r,to,amount,reason,from?.id);
}
function charge(r,p,amount,to,reason){
  payment(r,p,r.players[to],amount,reason);
  if(p.money<0)r.creditor=to??null;
}
function rent(r,t){
  const count=r.tiles.filter(x=>x.type===t.type&&x.owner===t.owner).length;
  if(t.type==='station')return 25*2**(count-1);
  if(t.type==='utility')return r.dice.reduce((a,b)=>a+b,0)*(count===1?4:10);
  return t.level?t.tariff[t.level]:t.rent*(setOwned(r,t)?2:1);
}
function drawEvent(room, type) {
  room.decks ??= {};
  if (!room.decks[type]?.length) room.decks[type] = [0, 1, 2, 3];
  const deck = room.decks[type];
  return deck.splice(randomInt(deck.length), 1)[0];
}
function liquidationValue(room, player) {
  let total = 0;
  for (const tile of room.tiles) {
    if (tile.owner !== player.id) continue;
    if (!tile.mortgage) total += tile.price / 2;
    if (tile.level) total += tile.level * tile.cost / 2;
  }
  return total;
}
function land(r,p){
  const t=r.tiles[p.pos];r.phase='end';r.log=p.name+' به '+t.name+' رسید';
  if(t.price){
    if(t.owner==null){r.phase='buy';return}
    if(t.owner!==p.id&&!t.mortgage){const n=rent(r,t);charge(r,p,n,t.owner,'اجارهٔ '+t.name);r.log+=' · اجاره '+n+' سکه'}
  }else if(t.type==='go')jail(r,p);
  else if(t.type==='tax'){charge(r,p,t.fee,null,t.name);r.log+=' · پرداخت '+t.fee+' سکه'}
  else if(['chance','quest'].includes(t.type)){
    const card=drawEvent(r,t.type);
    if(t.type==='chance'){
      if(card===0){p.pos=0;cash(r,p,200,'کارت شانس · بازگشت به شروع');r.log+=' · به شروع برو و ۲۰۰ سکه بگیر'}
      if(card===1){p.cards++;r.log+=' · کارت آزادی از زندان گرفتی'}
      if(card===2){cash(r,p,100,'کارت شانس · جایزهٔ قرعه‌کشی');r.log+=' · جایزه قرعه‌کشی ۱۰۰ سکه'}
      if(card===3)jail(r,p);
    }else{
      const events=[['مرمت بازار محله',-50],['پاداش فضای سبز',75],['برگزاری جشن محله',-25],['جایزه نوسازی بافت قدیم',100]];
      const [name,n]=events[card];charge(r,p,-n,null,name);r.log+=' · '+name+' · '+Math.abs(n)+' سکه '+(n>0?'دریافت':'پرداخت');
    }
  }
}
function openingRoll(r,p,round){
  const opening=r.opening;
  requireMove(r.phase==='opening'&&p&&!p.out&&round===opening.round&&opening.pending.includes(p.id),'تاس این مرحله قبلاً ثبت شده است');
  const dice=[randomInt(1,7),randomInt(1,7)];
  opening.rolls[p.id].push(dice);
  opening.pending=opening.pending.filter(id=>id!==p.id);
  if(opening.pending.length)return;
  const scores=opening.rolls.map(rolls=>rolls.map(([a,b])=>a+b));
  function compare(a,b){
    for(let i=0;i<Math.min(scores[a].length,scores[b].length);i++){
      if(scores[a][i]!==scores[b][i])return scores[b][i]-scores[a][i];
    }
    return 0;
  }
  const order=r.players.map(x=>x.id).sort(compare);
  opening.pending=order.filter((id,i)=>i>0&&compare(id,order[i-1])===0||i+1<order.length&&compare(id,order[i+1])===0);
  if(opening.pending.length){opening.round++;return}
  r.order=order;r.turn=order[0];r.phase='roll';
  r.log='نوبت اول با '+r.players[r.turn].name+' است';
}
function next(r){
  const alive=r.players.filter(p=>!p.out);
  if(alive.length===1){r.phase='done';r.turn=alive[0].id;return}
  if(!r.extra||r.players[r.turn].out){
    const order=r.order||r.players.map(p=>p.id);
    let i=order.indexOf(r.turn);
    do{i=(i+1)%order.length;if(!i)r.round++;r.turn=order[i]}while(r.players[r.turn].out);
    r.doubles=0;
  }
  r.extra=false;r.phase='roll';r.creditor=null;
}
function tradeSide(room,player,data) {
  requireMove(data && Array.isArray(data.tiles));
  const {tiles,cash,cards}=data;
  requireMove(Number.isSafeInteger(cash)&&cash>=0&&cash<=Math.max(0,player.money));
  requireMove(Number.isSafeInteger(cards)&&cards>=0&&cards<=player.cards);
  requireMove(new Set(tiles).size===tiles.length);
  let fee=0;
  for(const i of tiles){
    const t=room.tiles[i];
    requireMove(Number.isInteger(i)&&t&&t.owner===player.id);
    requireMove(t.type!=='land'||groups[t.group].every(j=>!room.tiles[j].level),'ابتدا ساختمان‌های گروه را بفروش');
    if(t.mortgage)fee+=Math.ceil(t.price/20);
  }
  return {tiles,cash,cards,fee};
}
function settlement(room,seller,buyer,give,take) {
  const left=tradeSide(room,seller,give),right=tradeSide(room,buyer,take);
  requireMove(left.tiles.length+right.tiles.length+left.cards+right.cards+left.cash+right.cash>0);
  const delta=right.cash-left.cash;
  requireMove(seller.money+delta-right.fee>=Math.min(0,seller.money)&&buyer.money-delta-left.fee>=Math.min(0,buyer.money),'موجودی برای معامله و هزینهٔ انتقال رهن کافی نیست');
  return {left,right,delta};
}
function startSale(room,tile,actor){
  room.auction={tile,bid:0,winner:null,active:room.players.filter(p=>!p.out).map(p=>p.id),actor};
  room.phase='auction';
}
function play(r,p,a,d){
  requireMove(p&&!p.out);
  if(r.offer){
    const o=r.offer;
    if(a==='cancel'){requireMove(p.id===r.turn);delete r.offer;return}
    requireMove(p.id===o.buyer&&['accept','decline'].includes(a));
    if(a==='accept'&&o.item==='swap'){
      const seller=r.players[r.turn];
      const {left,right,delta}=settlement(r,seller,p,o.give,o.take);
      payment(r,seller,p,left.cash,'معاوضهٔ دارایی‌ها');
      payment(r,p,seller,right.cash,'معاوضهٔ دارایی‌ها');
      cash(r,seller,-right.fee,'کارمزد انتقال سند در رهن');
      cash(r,p,-left.fee,'کارمزد انتقال سند در رهن');
      seller.cards+=right.cards-left.cards; p.cards+=left.cards-right.cards;
      for(const i of left.tiles) r.tiles[i].owner=p.id;
      for(const i of right.tiles) r.tiles[i].owner=seller.id;
      r.log='معاملهٔ '+seller.name+' و '+p.name+' ثبت شد';
    }else if(a==='accept'){
      requireMove(p.money>=o.price);
      payment(r,p,r.players[r.turn],o.price,o.item==='release'?'خرید کارت آزادی':'خرید سند '+r.tiles[o.tile].name);
      if(o.item==='release'){r.players[r.turn].cards--;p.cards++}else r.tiles[o.tile].owner=p.id;
      r.log=p.name+' پیشنهاد خرید را پذیرفت';
    }
    delete r.offer;return;
  }
  if(a==='swap'){
    requireMove(r.turn===p.id&&['roll','buy','end'].includes(r.phase));
    const buyer=r.players[d.buyer];requireMove(buyer&&!buyer.out&&buyer!==p);
    const {left,right}=settlement(r,p,buyer,d.give,d.take);
    r.offer={item:'swap',buyer:buyer.id,give:left,take:right};return;
  }
  if(a==='offer'){
    requireMove(r.turn===p.id&&['roll','end','buy'].includes(r.phase));
    const buyer=r.players[d.buyer];
    requireMove(buyer&&!buyer.out&&buyer!==p);
    requireMove(Number.isSafeInteger(d.price)&&d.price>0&&buyer.money>=d.price,'قیمت باید در توان خریدار باشد');
    if(d.item==='release'){
      requireMove(p.cards>0,'کارت آزادی آزاد لازم است');
      r.offer={item:'release',buyer:buyer.id,price:d.price};return;
    }
    const t=r.tiles[d.tile];
    requireMove(t&&t.owner===p.id&&!t.mortgage);
    requireMove(t.type!=='land'||groups[t.group].every(i=>!r.tiles[i].level));
    r.offer={tile:d.tile,buyer:buyer.id,price:d.price};return;
  }
  if(r.phase==='auction'){
    const v=r.auction;
    requireMove(v.actor===p.id&&['bid','pass'].includes(a));
    if(a==='bid'){
      const step=d?.step===undefined?10:d.step;
      requireMove([10,50,100].includes(step),'افزایش پیشنهاد نامعتبر است');
      const amount=v.bid+step;
      requireMove(p.money>=amount,'موجودی کافی نیست');
      v.bid=amount;
      v.winner=p.id;
    }
    else v.active=v.active.filter(id=>id!==p.id);
    const others=v.active.filter(id=>id!==v.winner);
    if(others.length){v.actor=others.find(id=>id>p.id)??others[0];return}
    if(v.winner!=null){const w=r.players[v.winner];cash(r,w,-v.bid,'برندهٔ مزایدهٔ '+r.tiles[v.tile].name);r.tiles[v.tile].owner=w.id;r.log=w.name+' برندهٔ مزایده شد'}
    delete r.auction;
    if(r.bankSales?.length){startSale(r,r.bankSales.shift(),r.turn);return}
    r.phase=r.bankSales?'roll':'end';delete r.bankSales;return;
  }
  requireMove(p.id===r.turn&&r.phase!=='done','نوبت شما نیست');
  if(a==='redeemCard'){requireMove(p.pledged>0&&p.money>=28);p.pledged--;p.cards++;cash(r,p,-28,'فک رهن کارت آزادی');return}
  if(a==='sellGroup'){
    const t=r.tiles[d.tile];requireMove(t?.type==='land'&&t.owner===p.id&&setOwned(r,t));
    for(const i of groups[t.group]){const unit=r.tiles[i];cash(r,p,unit.level*unit.cost/2,'فروش ساختمان‌های '+unit.name);unit.level=0}
    return;
  }
  if(['build','sell','mortgage','redeem'].includes(a)){
    const t=r.tiles[d.tile];requireMove(t&&t.owner===p.id);
    const set=t.type==='land'?groups[t.group].map(i=>r.tiles[i]):[t];
    if(a==='build'){const supply=stock(r);requireMove(t.level===4?supply.hotels>0:supply.houses>0,'موجودی ساختمان بانک کافی نیست');requireMove(t.type==='land'&&setOwned(r,t)&&set.every(x=>!x.mortgage&&x.level>=t.level)&&t.level<5&&p.money>=t.cost,'گروه کامل، ساخت یکنواخت و موجودی کافی لازم است');cash(r,p,-t.cost,(t.level===4?'ساخت هتل در ':'ساخت خانه در ')+t.name);t.level++}
    if(a==='sell'){requireMove(t.level!==5||stock(r).houses>=4,'برای تبدیل هتل چهار خانه لازم است؛ می‌توانی کل ساختمان‌های گروه را بفروشی');requireMove(t.level>0&&set.every(x=>x.level<=t.level),'اول از ملک پُرساختمان‌تر بفروش');cash(r,p,t.cost/2,'فروش ساختمان در '+t.name);t.level--}
    if(a==='mortgage'){requireMove(!t.mortgage&&set.every(x=>!x.level),'ابتدا ساختمان‌های گروه را بفروش');t.mortgage=true;cash(r,p,t.price/2,'رهن سند '+t.name)}
    if(a==='redeem'){const cost=Math.ceil(t.price*55/100);requireMove(t.mortgage&&p.money>=cost);cash(r,p,-cost,'فک رهن '+t.name);t.mortgage=false}
    return;
  }
  if(a==='bankrupt'){
    requireMove(p.money<0);
    requireMove(p.money+liquidationValue(r,p)<0,'با نقد کردن دارایی‌ها هنوز می‌توانی بدهی را بپردازی');
    const to=r.creditor;
    for(const tile of r.tiles.filter(x=>x.owner===p.id&&x.level)){
      cash(r,p,tile.level*tile.cost/2,'فروش ساختمان در ورشکستگی · '+tile.name);
      tile.level=0;
    }
    if(to!=null){cash(r,r.players[to],p.money,'اصلاح طلب پس از ورشکستگی',p.id);r.players[to].cards+=p.cards;r.players[to].pledged=(r.players[to].pledged||0)+(p.pledged||0)}
    const returned=r.tiles.flatMap((t,i)=>t.owner===p.id?[i]:[]);
    for(const i of returned){const t=r.tiles[i];if(to==null){delete t.owner;t.mortgage=false;if(t.type==='land')t.level=0}else {t.owner=to;if(t.mortgage)cash(r,r.players[to],-Math.ceil(t.price/20),'کارمزد انتقال '+t.name)}}
    cash(r,p,-p.money,'بستن حساب ورشکسته',to);p.cards=0;p.pledged=0;p.out=true;r.log=p.name+' ورشکست شد';next(r);
    if(to==null&&returned.length&&r.phase!=='done'){
      r.bankSales=returned;startSale(r,r.bankSales.shift(),r.turn);
    }
    return;
  }
  requireMove(p.money>=0,'برای تسویه بدهی، ملک را رهن بده یا ساختمان بفروش');
  if(a==='bail'||a==='card'){requireMove(r.phase==='roll'&&p.jail!=null);
    if(a==='card'){requireMove(p.cards>0);p.cards--}else{requireMove(p.money>=50);cash(r,p,-50,'وثیقهٔ آزادی از زندان')}
    p.jail=null;return;
  }
  if(a==='roll'){
    requireMove(r.phase==='roll');r.dice=[randomInt(1,7),randomInt(1,7)];
    const double=r.dice[0]===r.dice[1];r.extra=false;
    if(p.jail!=null){
      if(!double&&++p.jail<3){r.phase='end';r.log=p.name+' در زندان ماند';return}
      if(!double)charge(r,p,50,null,'وثیقه پس از تلاش سوم');p.jail=null;
    }else{r.extra=double;r.doubles=double?(r.doubles||0)+1:0;if(r.doubles===3){r.log='سه جفت پیاپی';jail(r,p);return}}
    const dest=p.pos+r.dice[0]+r.dice[1];if(dest>=40)cash(r,p,200,'عبور از شروع');p.pos=dest%40;const landed=p.pos;land(r,p);
    const tile=r.tiles[landed];
    const card=['chance','quest'].includes(tile.type)?{type:tile.type,text:r.log.slice((p.name+' به '+tile.name+' رسید · ').length)}:null;
    return {landed,card};
  }
  const t=r.tiles[p.pos];
  if(a==='auction'){requireMove(r.phase==='buy');startSale(r,p.pos,p.id);return}
  if(a==='buy'){requireMove(r.phase==='buy'&&p.money>=t.price);cash(r,p,-t.price,'خرید سند '+t.name);t.owner=p.id;r.log=p.name+' سند '+t.name+' را خرید';r.phase='end';return}
  requireMove(a==='next'&&r.phase==='end');next(r);
}
module.exports={openingRoll,board,cities,play,stock,liquidationValue};
