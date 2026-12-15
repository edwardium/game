'use strict';
const {randomInt, randomUUID} = require('node:crypto');

const catalogue = [
  ['چمدان ساعت‌ساز', 'تیک‌تاک آرامی از زیر آستر می‌آید.', 'ساعت جیبی میناکاری'],
  ['صندوقچهٔ ناخدا', 'روی قفل برنجی، نمک خشک شده است.', 'قطب‌نمای دریایی'],
  ['چمدان عکاس', 'بوی داروی ظهور می‌دهد. شیشه‌ای هم توی آن لق می‌زند.', 'دوربین فانوسی'],
  ['بقچهٔ درباری', 'مهر مومی روی پارچه هنوز سالم است.', 'گردنبند مروارید'],
  ['چمدان نوازنده', 'از لای در، گوشهٔ یک صفحهٔ قدیمی پیداست.', 'گرامافون سفری'],
  ['صندوق تاجر تبریز', 'چند رشته نخ ابریشم به لولا گیر کرده است.', 'قالیچهٔ دست‌باف'],
  ['جعبهٔ خوشنویس', 'نام صاحب جعبه زیر لکه‌ای از مرکب گم شده است.', 'قلمدان لاکی'],
  ['چمدان سفالگر', 'بدنه با چند لایه پوشال پر شده است.', 'گلدان فیروزه‌ای'],
  ['کیف فرستاده', 'روی دسته، نشانی از یک سفارت قدیمی هست.', 'تمبرهای یادبود'],
  ['صندوق رصدخانه', 'صورت‌های فلکی روی در حک شده‌اند.', 'اسطرلاب برنجی'],
  ['کیف جهانگرد', 'روی هر دو طرفش برچسب هتل چسبانده‌اند.', 'نقشهٔ دست‌کشیدهٔ جهان'],
  ['جعبهٔ چای‌فروش', 'با هر تکان صدای برخورد فلز می‌آید.', 'سرویس چای نقره']
];
const claims = ['بدل است!', 'نهایتاً ۲۰ سکه', 'حداقل ۵۰ سکه', 'هر طور شده می‌خرم!'];
const coins = n => n.toLocaleString('fa-IR');
function check(ok, message) {
  if (!ok) throw new Error(message);
}
function room(code) {
  return {code, host: randomUUID(), players: [], phase: 'lobby', round: 0,
    rounds: 5, stage: 0, lastSeen: Date.now()};
}
function reset(p) {
  p.cash = 100;
  p.collection = 0;
  p.items = 0;
  p.bid = p.clue = p.claim = null;
}
function nextLot(r) {
  r.round++;
  r.phase = 'talk';
  r.stage++;
  const entry = r.deck.splice(randomInt(r.deck.length), 1)[0];
  const [title, detail, item] = entry;
  const value = randomInt(6, 81);
  r.lot = {title, detail, item, value, art:catalogue.indexOf(entry)};
  r.result = null;
  // Each appraisal contains the true price, with different uncertainty on each side.
  const upperOffsets = Array.from({length: 21}, (_, i) => i + 5);
  for (const p of r.players) {
    const low = Math.max(1, value - randomInt(5, 26));
    const high = value + upperOffsets.splice(randomInt(upperOffsets.length), 1)[0];
    p.clue = 'بین ' + coins(low) + ' تا ' + coins(high) + ' سکه';
    p.bid = p.claim = null;
  }
}
function settle(r) {
  const price = Math.max(...r.players.map(p => p.bid ?? 0));
  const top = r.players.filter(p => price && p.bid === price);
  const winner = top.length ? top[randomInt(top.length)] : null;
  if (winner) {
    winner.cash -= price;
    winner.collection += r.lot.value;
    winner.items++;
  }
  r.result = {price, winner: winner?.id ?? null, tied: top.length > 1,
    item: r.lot.item, value: r.lot.value, art: r.lot.art};
  r.phase = 'reveal';
  r.stage++;
}
function tick(r, now = Date.now()) {
  if (r.phase === 'bid' && now >= r.end) settle(r);
}
function action(r, token, d) {
  tick(r);
  const p = r.players.find(x => x.token === token);
  const host = token === r.host;
  if (d.action === 'join') {
    check(r.phase === 'lobby', 'بازی شروع شده است. تا میز بعدی صبر کن.');
    check(r.players.length < 12, 'میز پر است.');
    const name = typeof d.name === 'string' ? d.name.trim().replace(/\s+/gu, ' ').normalize() : '';
    check(/^[\p{L}\p{M}\p{N} ‌_-]{1,18}$/u.test(name) && /[\p{L}\p{N}]/u.test(name),
      'نام را با حروف یا عدد، حداکثر ۱۸ نویسه بنویس.');
    check(!r.players.some(x => x.name === name), 'این نام را بازیکن دیگری گرفته است.');
    const player = {name, token: randomUUID(), id: randomUUID(), seen: Date.now()};
    reset(player);
    r.players.push(player);
    return player.token;
  }
  check(host || p, 'دوباره وارد میز شو.');
  if (p) p.seen = Date.now();
  if (d.action === 'state') return token;
  check(d.stage === r.stage, 'مرحله عوض شده است.');
  if (host) {
    if (r.phase === 'lobby' && d.action === 'remove') {
      r.players = r.players.filter(x => x.id !== d.id);
    } else if (r.phase === 'lobby' && d.action === 'start') {
      check(r.players.length >= 3, 'حداقل ۳ بازیکن لازم است.');
      check([5,7,9].includes(d.rounds), 'تعداد دور معتبر نیست.');
      r.rounds = d.rounds;
      r.deck = [...catalogue];
      nextLot(r);
    } else if (r.phase === 'talk' && d.action === 'open') {
      r.phase = 'bid';
      r.stage++;
      r.end = Date.now() + 45000;
      for (const x of r.players) if (!x.cash) x.bid = 0;
      if (r.players.every(x => x.bid !== null)) settle(r);
    } else if (r.phase === 'reveal' && d.action === 'next') {
      if (r.round < r.rounds) nextLot(r);
      else {
        r.phase = 'final';
        r.stage++;
      }
    } else if (r.phase === 'final' && d.action === 'again') {
      r.phase = 'lobby';
      r.round = 0;
      r.result = r.lot = null;
      r.players.forEach(reset);
      r.stage++;
    } else check(false, 'این کار در این مرحله ممکن نیست.');
  } else if (d.action === 'claim' && r.phase === 'talk') {
    check(Number.isInteger(d.index) && claims[d.index], 'ادعا معتبر نیست.');
    p.claim = claims[d.index];
  } else if (d.action === 'bid' && r.phase === 'bid') {
    check(p.bid === null, 'قبلاً پیشنهاد دادی.');
    check(Number.isInteger(d.amount) && d.amount >= 0 && d.amount <= p.cash,
      'مبلغ باید عدد صحیحی از صفر تا موجودی تو باشد.');
    p.bid = d.amount;
    if (r.players.every(x => x.bid !== null)) settle(r);
  } else check(false, 'این کار برای تو مجاز نیست.');
  return token;
}
function view(r, token) {
  tick(r);
  const me = r.players.find(p => p.token === token);
  const active = ['talk','bid'].includes(r.phase);
  return {
    code:r.code, phase:r.phase, stage:r.stage, round:r.round, rounds:r.rounds,
    host:token === r.host, me:me?.id, clue:active ? me?.clue : undefined,
    bid:r.phase === 'bid' ? me?.bid : undefined,
    claims:r.phase === 'talk' && me ? claims : undefined,
    remaining:r.phase === 'bid' ? r.end - Date.now() : undefined,
    title:r.lot?.title, detail:r.lot?.detail, result:r.result,
    players:r.players.map(({id,name,cash,collection,items,bid,claim,seen}) => ({
      id,name,cash,collection,items,wealth:cash+collection,online:Date.now()-seen<10000,
      ready:bid !== null, claim:active ? claim : undefined, bid:r.result ? bid : undefined
    }))
  };
}
module.exports = {room, action, view, tick};
