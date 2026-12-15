'use strict';
const { randomInt, randomUUID } = require('node:crypto');

const order = ['reaction', 'song', 'blur', 'memory', 'quiz', 'lie', 'tap'];
const durations = [4000, 17000, 14000, 12000, 15000, 18000, 7000];
const images = ['🍉','🍒','🍓','🍄','🌵','🦋','🐠','🦜','🐳','🐢','🚀','🚁','🚲','🎸','🎺','🎻','⏰','🎂','🍕','🏀'];
const symbols = ['🍎','⭐','🐸','🚗','🌙','🎈','💎','🐬','🌻'];
// Short, single-voice arrangements of traditional or public-domain melodies.
// Entries are MIDI pitches. A zero extends the previous note.
const songs = [
  ['چشمک بزن ستاره', 310, [60,60,67,67,69,69,67,0,65,65,64,64,62,62,60,0]],
  ['سرود شادی', 285, [64,64,65,67,67,65,64,62,60,60,62,64,64,0,62,0,64,64,65,67,67,65,64,62,60,60,62,64,62,0,60,0]],
  ['زنگوله‌ها (جینگل بلز)', 270, [64,64,64,0,64,64,64,0,64,67,60,62,64,0,0,0,65,65,65,65,65,64,64,64,64,62,62,64,62,0,67,0]],
  ['برادر ژاک', 325, [60,62,64,60,60,62,64,60,64,65,67,0,64,65,67,0]],
  ['برای الیزه', 205, [76,75,76,75,76,71,74,72,69,0,0,60,64,69,71,0,0,64,68,71,72,0,0]],
  ['تولدت مبارک (انگلیسی)', 170, [60,0,60,62,0,0,60,0,0,65,0,0,64,0,0,0,0,0,60,0,60,62,0,0,60,0,0,67,0,0,65,0,0,0,0,0]]
];
const quizzes = [
  ['کدام شهر به نصف جهان معروف است؟','اصفهان','شیراز','یزد','تبریز'],
  ['نویسندهٔ «شازده کوچولو» کیست؟','اگزوپری','ویکتور هوگو','ژول ورن','مارک تواین'],
  ['کدام سیاره به خورشید نزدیک‌تر است؟','عطارد','زهره','زمین','مریخ'],
  ['کدام ساز کلیدهای سیاه و سفید دارد؟','پیانو','نی','تار','دف'],
  ['کدام دریاچه بین ایران و چهار کشور دیگر است؟','خزر','ارومیه','وان','هامون'],
  ['یک هشت‌ضلعی چند قطر دارد؟','۲۰','۱۶','۲۴','۸'],
  ['کدام عنصر با Fe نشان داده می‌شود؟','آهن','طلا','نقره','سرب'],
  ['داستان زال و سیمرغ در کدام اثر آمده؟','شاهنامه','گلستان','بوستان','منطق‌الطیر'],
  ['پایتخت استرالیا کجاست؟','کانبرا','ملبورن','سیدنی','پرت'],
  ['کدام یک پستاندار است؟','دلفین','کوسه','پنگوئن','تمساح'],
  ['در یک شبانه‌روز چند دقیقه داریم؟','۱۴۴۰','۱۳۴۰','۱۲۴۰','۱۵۰۰'],
  ['کدام قاره از همه بزرگ‌تر است؟','آسیا','آفریقا','اروپا','آمریکای شمالی']
];
// The first statement in each row is false.
const lies = [
  ['خفاش پرنده است','نهنگ پستاندار است','شترمرغ پرنده است'],
  ['زهره دو قمر دارد','زمین یک قمر دارد','مریخ دو قمر دارد'],
  ['عدد ۱ اول است','عدد ۲ اول است','عدد ۳ اول است'],
  ['تهران غرب تبریز است','شیراز جنوب تهران است','مشهد شرق تهران است'],
  ['آفتاب از غرب طلوع می‌کند','ماه نور خورشید را بازمی‌تاباند','زمین دور خورشید می‌چرخد'],
  ['عنکبوت شش پا دارد','مورچه شش پا دارد','اختاپوس هشت بازو دارد'],
  ['هر مستطیل مربع است','هر مربع لوزی است','هر مربع مستطیل است'],
  ['رود نیل در آسیاست','آمازون در آمریکای جنوبی است','دانوب در اروپاست'],
  ['هر ساعت ۶۰۰ ثانیه است','هر هفته ۱۶۸ ساعت است','هر دقیقه ۶۰ ثانیه است'],
  ['یخ از آب مایع سنگین‌تر است (حجم یکسان)','آب خالص بی‌بو است','بخار آب گاز است']
];

function shuffle(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function prepare(r, now) {
  r.index++;
  r.round = randomUUID();
  r.kind = order[r.index];
  r.phase = 'intro';
  r.until = now + 5000;
  r.duration = durations[r.index];
  for (const p of r.players) Object.assign(p, {gain:0, answer:null, taps:0, elapsed:null});
  const q = r.q = {};
  // Keep a shuffled deck per table across rematches.
  const draw = pool => {
    if (!r.decks[r.kind]?.length) r.decks[r.kind] = shuffle(pool);
    return r.decks[r.kind].pop();
  };
  function choice(prompt, correct, pool) {
    q.prompt = prompt;
    q.options = shuffle([correct, ...shuffle(pool.filter(x => x !== correct)).slice(0,3)]);
    q.key = q.options.indexOf(correct);
  }
  switch (r.kind) {
    case 'song': {
      const [title, beat, notes] = draw(songs);
      q.music = { beat, notes };
      choice('کدام آهنگ را می‌شنوی؟', title, songs.map(s => s[0]));
      break;
    }
    case 'blur':
      choice('پشت مه چه چیزی پنهان شده؟', draw(images), images);
      break;
    case 'memory':
      q.options = shuffle(symbols);
      q.key = shuffle([0,1,2,3,4,5,6,7,8]).slice(0,5);
      q.prompt = 'از راست به چپ، به همان ترتیب بزن';
      break;
    case 'quiz': {
      const [prompt, correct, ...rest] = draw(quizzes);
      choice(prompt, correct, rest);
      break;
    }
    case 'lie': {
      const [wrong,...rest] = draw(lies);
      choice('کدام جمله دروغ است؟', wrong, rest);
    }
  }
}

function finish(r) {
  r.phase = r.index === order.length - 1 ? 'final' : 'result';
  r.until = null;
  for (const p of r.players) {
    if (r.kind === 'tap') p.gain = Math.min(1000, p.taps * 10);
    p.score += p.gain;
  }
}

// Only server time controls transitions. In particular the random signal
// deadline is never included in the waiting players' snapshots.
function advance(r, now) {
  if (!r.until || now < r.until) return false;
  if (r.phase === 'play') finish(r);
  else if (r.phase === 'intro' && ['reaction','memory'].includes(r.kind)) {
    r.phase = 'watch';
    r.until = now + (r.kind === 'memory' ? 5000 : randomInt(1600,4801));
  } else {
    r.phase = 'play';
    r.started = now;
    r.until = now + r.duration;
  }
  return true;
}

function check(ok, message='این حرکت در این مرحله مجاز نیست') {
  if (!ok) throw new Error(message);
}

function act(r, token, data, now) {
  const { action, value } = data;
  if (action === 'join') {
    check(r.phase === 'lobby','مسابقه شروع شده، تا بازی بعدی صبر کن');
    check(r.players.length < 20,'میز پر است');
    const name = String(value ?? '').normalize('NFKC').replace(/[\p{Cc}\p{Cf}]/gu,'').trim().replace(/\s+/gu,' ');
    check(name.length <= 20 && /[\p{L}\p{N}]/u.test(name),'یک نام تا ۲۰ نویسه وارد کن');
    check(!r.players.some(p=>p.name.toLowerCase() === name.toLowerCase()),'این نام قبلاً انتخاب شده');
    const key = randomUUID();
    r.players.push({key, id:++r.serial, name, score:0, gain:0});
    return key;
  }
  if (token === r.host) {
    if (action === 'reset') {
      r.phase = 'lobby';
      r.until = r.kind = r.round = r.q = null;
      r.index = -1;
      for (const p of r.players) Object.assign(p,{score:0, gain:0, answer:null, taps:0, elapsed:null});
    } else if (action === 'teams' && r.phase === 'lobby') r.teams = !!value;
    else if (action === 'remove' && r.phase === 'lobby') r.players = r.players.filter(p=>p.id !== value);
    else if ((action === 'start' && r.phase === 'lobby') ||
             (action === 'next' && r.phase === 'result' && data.round === r.round)) {
      check(r.players.length >= 2,'حداقل دو بازیکن لازم است');
      prepare(r, now);
    } else check(false);
    return;
  }
  const p = r.players.find(p=>p.key === token);
  check(p,'از میز خارج شده‌ای');
  if (action === 'leave' && r.phase === 'lobby') {
    r.players.splice(r.players.indexOf(p),1);
    return;
  }
  check(data.round === r.round && action === 'answer' && p.answer == null);
  const early = r.phase === 'watch' && r.kind === 'reaction';
  check(early || r.phase === 'play','زمان پاسخ تمام شده');
  if (r.kind === 'tap') {
    if (p.taps >= 100) return false;
    p.taps++;
    return;
  }
  const elapsed = now - r.started;
  if (r.kind === 'reaction') {
    p.answer = !early;
    if (!early) p.gain = Math.max(100, 1000 - Math.round(elapsed * .65));
  } else {
    const valid = i => Number.isInteger(i) && i >= 0 && i < r.q.options.length;
    const memory = r.kind === 'memory';
    check(memory ? Array.isArray(value) && value.length === 5 && new Set(value).size === 5 && value.every(valid) : valid(value));
    p.answer = value;
    const fraction = memory ? value.filter((v,i)=>v === r.q.key[i]).length / 5 : Number(value === r.q.key);
    p.gain = Math.round(fraction * (600 + 400 * (1 - elapsed / r.duration)));
  }
  if (!early) p.elapsed = elapsed;
  if (r.players.every(x=>x.answer != null)) finish(r);
}

function snapshot(r, token, now) {
  const host = token === r.host;
  const me = r.players.find(p=>p.key === token);
  if (!host && !me) return null;
  const done = ['result','final'].includes(r.phase);
  const s = {
    host, me:me?.id, code:r.code, rev:r.rev, now, teams:r.teams,
    index:r.index, round:r.round, kind:r.kind, phase:r.phase,
    until:r.phase === 'watch' && r.kind === 'reaction' ? null : r.until,
    players:r.players.map(({name,id,score,gain,taps,answer,elapsed},i)=>({
      name,id,score,team:r.teams ? i%2 : null,
      ...(done && {gain,elapsed,early:answer === false}),
      ...(r.kind === 'tap' && {taps})
    }))
  };
  if (r.phase === 'lobby' || r.phase === 'intro') return s;
  s.count = r.players.filter(p=>p.answer != null).length;
  s.answer = me?.answer;
  const {key,prompt,options,music} = r.q;
  if (r.phase === 'watch' && r.kind === 'memory') {
    s.duration = 5000;
    s.sequence = key.map(i=>options[i]);
  }
  if (r.phase === 'play' || done) {
    Object.assign(s,{prompt,options,duration:r.duration});
    if (host && !done) {
      s.music = music;
      if (r.kind === 'blur') s.picture = options[key];
    }
    if (done) s.correct = r.kind === 'memory' ? key.map(i=>options[i]) : options?.[key];
  }
  return s;
}
module.exports = { act, advance, snapshot, order };
