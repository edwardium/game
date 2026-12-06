const {randomInt}=require('node:crypto');
const rentFactors=[1,5,15,35,45,55];
const cities={
  تهران:['عودلاجان','سنگلج','شوش','میدان خراسان','منیریه','بهارستان','امیریه','سلسبیل','نارمک','تهرانپارس','هفت‌حوض','یوسف‌آباد','گیشا','امیرآباد','ونک','پاسداران','سعادت‌آباد','نیاوران','قیطریه','فرمانیه','تجریش','زعفرانیه'],
  شیراز:['سنگ سیاه','سردزک','لب آب','درب شاهزاده','بازار مرغ','اسحاق‌بیگ','دروازه کازرون','گود عربان','آستانه','ابیوردی','باغ تخت','زرگری','چمران','تاچارا','قصردشت','عفیف‌آباد','فرهنگ‌شهر','معالی‌آباد','قدوسی غربی','ستارخان','ارم','ستاد']
};
const groups=[[1,3],[6,8,9],[11,13,14],[16,18,19],[21,23,24],[26,27,29],[31,32,34],[37,39]];
const rents=[2,4,6,6,8,10,10,12,14,14,16,18,18,20,22,22,24,26,26,28,35,50];
function board(city){
  const tiles=Array(40), stations=city==='تهران'?['راه‌آهن','تجریش','صادقیه','فرهنگسرا']:['احسان','زندیه','نمازی','وکیل‌الرعایا'];
  let k=0;
  groups.forEach((g,group)=>g.forEach((i,j)=>{
    tiles[i]={type:'land',group,name:cities[city][k],rent:rents[k++],price:group===7?350+j*50:60+group*40+(j===2?20:0),cost:50*(1+Math.floor(group/2)),level:0};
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
function charge(r,p,amount,to){
  p.money-=amount;
  if(to!=null)r.players[to].money+=amount;
  if(p.money<0)r.creditor=to??null;
}
function rent(r,t){
  const count=r.tiles.filter(x=>x.type===t.type&&x.owner===t.owner).length;
  if(t.type==='station')return 25*2**(count-1);
  if(t.type==='utility')return r.dice.reduce((a,b)=>a+b,0)*(count===1?4:10);
  return t.rent*(t.level?rentFactors[t.level]:setOwned(r,t)?2:1);
}
function land(r,p){
  const t=r.tiles[p.pos];r.phase='end';r.log=p.name+' به '+t.name+' رسید';
  if(t.price){
    if(t.owner==null){r.phase='buy';return}
    if(t.owner!==p.id&&!t.mortgage){const n=rent(r,t);charge(r,p,n,t.owner);r.log+=' · اجاره '+n+' سکه'}
  }else if(t.type==='go')jail(r,p);
  else if(t.type==='tax'){charge(r,p,t.fee);r.log+=' · پرداخت '+t.fee+' سکه'}
  else if(['chance','quest'].includes(t.type)){
    const card=randomInt(4);
    if(t.type==='chance'){
      if(card===0){p.pos=0;p.money+=200;r.log+=' · به شروع برو و ۲۰۰ سکه بگیر'}
      if(card===1){p.cards++;r.log+=' · کارت آزادی از زندان گرفتی'}
      if(card===2){p.money+=100;r.log+=' · جایزه قرعه‌کشی ۱۰۰ سکه'}
      if(card===3)jail(r,p);
    }else{
      const events=[['مرمت بازار محله',-50],['پاداش فضای سبز',75],['برگزاری جشن محله',-25],['جایزه نوسازی بافت قدیم',100]];
      const [name,n]=events[card];charge(r,p,-n);r.log+=' · '+name+' · '+Math.abs(n)+' سکه '+(n>0?'دریافت':'پرداخت');
    }
  }
}
function next(r){
  const alive=r.players.filter(p=>!p.out);
  if(alive.length===1){r.phase='done';r.turn=alive[0].id;return}
  if(!r.extra||r.players[r.turn].out){
    do{r.turn=(r.turn+1)%r.players.length;if(!r.turn)r.round++}while(r.players[r.turn].out);
    r.doubles=0;
  }
  r.extra=false;r.phase='roll';r.creditor=null;
}
function play(r,p,a,d){
  requireMove(p&&!p.out);
  if(r.offer){
    const o=r.offer;
    if(a==='cancel'){requireMove(p.id===r.turn);delete r.offer;return}
    requireMove(p.id===o.buyer&&['accept','decline'].includes(a));
    if(a==='accept'){
      requireMove(p.money>=o.price);p.money-=o.price;r.players[r.turn].money+=o.price;
      if(o.item==='release'){r.players[r.turn].cards--;p.cards++}else r.tiles[o.tile].owner=p.id;
      r.log=p.name+' پیشنهاد خرید را پذیرفت';
    }
    delete r.offer;return;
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
    if(a==='bid'){const n=v.bid+10;requireMove(p.money>=n,'موجودی کافی نیست');v.bid=n;v.winner=p.id}
    else v.active=v.active.filter(id=>id!==p.id);
    const others=v.active.filter(id=>id!==v.winner);
    if(others.length){v.actor=others.find(id=>id>p.id)??others[0];return}
    if(v.winner!=null){const w=r.players[v.winner];w.money-=v.bid;r.tiles[v.tile].owner=w.id;r.log=w.name+' برندهٔ مزایده شد'}
    delete r.auction;r.phase='end';return;
  }
  requireMove(p.id===r.turn&&r.phase!=='done','نوبت شما نیست');
  if(a==='pledgeCard'){requireMove(p.cards>0);p.cards--;p.pledged=(p.pledged||0)+1;p.money+=25;return}
  if(a==='redeemCard'){requireMove(p.pledged>0&&p.money>=28);p.pledged--;p.cards++;p.money-=28;return}
  if(['build','sell','mortgage','redeem'].includes(a)){
    const t=r.tiles[d.tile];requireMove(t&&t.owner===p.id);
    const set=t.type==='land'?groups[t.group].map(i=>r.tiles[i]):[t];
    if(a==='build'){requireMove(t.type==='land'&&setOwned(r,t)&&set.every(x=>!x.mortgage&&x.level>=t.level)&&t.level<5&&p.money>=t.cost,'گروه کامل، ساخت یکنواخت و موجودی کافی لازم است');p.money-=t.cost;t.level++}
    if(a==='sell'){requireMove(t.level>0&&set.every(x=>x.level<=t.level),'اول از ملک پُرساختمان‌تر بفروش');p.money+=t.cost/2;t.level--}
    if(a==='mortgage'){requireMove(!t.mortgage&&set.every(x=>!x.level),'ابتدا ساختمان‌های گروه را بفروش');t.mortgage=true;p.money+=t.price/2}
    if(a==='redeem'){const cost=Math.ceil(t.price*.55);requireMove(t.mortgage&&p.money>=cost);p.money-=cost;t.mortgage=false}
    return;
  }
  if(a==='bankrupt'){
    requireMove(p.money<0);const to=r.creditor;
    if(to!=null){r.players[to].money+=p.money;r.players[to].cards+=p.cards;r.players[to].pledged=(r.players[to].pledged||0)+(p.pledged||0)}
    for(const t of r.tiles.filter(x=>x.owner===p.id)){if(to==null){delete t.owner;t.mortgage=false;if(t.type==='land')t.level=0}else t.owner=to}
    p.money=0;p.cards=0;p.pledged=0;p.out=true;r.log=p.name+' ورشکست شد';next(r);return;
  }
  requireMove(p.money>=0,'برای تسویه بدهی، ملک را رهن بده یا ساختمان بفروش');
  if(a==='bail'||a==='card'){requireMove(r.phase==='roll'&&p.jail!=null);
    if(a==='card'){requireMove(p.cards>0);p.cards--}else{requireMove(p.money>=50);p.money-=50}
    p.jail=null;return;
  }
  if(a==='roll'){
    requireMove(r.phase==='roll');r.dice=[randomInt(1,7),randomInt(1,7)];
    const double=r.dice[0]===r.dice[1];r.extra=false;
    if(p.jail!=null){
      if(!double&&++p.jail<3){r.phase='end';r.log=p.name+' در زندان ماند';return}
      if(!double)charge(r,p,50);p.jail=null;
    }else{r.extra=double;r.doubles=double?(r.doubles||0)+1:0;if(r.doubles===3){r.log='سه جفت پیاپی';jail(r,p);return}}
    const dest=p.pos+r.dice[0]+r.dice[1];if(dest>=40)p.money+=200;p.pos=dest%40;const landed=p.pos;land(r,p);return {landed};
  }
  const t=r.tiles[p.pos];
  if(a==='auction'){requireMove(r.phase==='buy');const active=r.players.filter(x=>!x.out).map(x=>x.id);r.auction={tile:p.pos,bid:0,winner:null,active,actor:p.id};r.phase='auction';return}
  if(a==='buy'){requireMove(r.phase==='buy'&&p.money>=t.price);p.money-=t.price;t.owner=p.id;r.log=p.name+' سند '+t.name+' را خرید';r.phase='end';return}
  requireMove(a==='next'&&r.phase==='end');next(r);
}
module.exports={board,cities,play,rentFactors};
