'use strict';
const http = require('node:http');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { networkInterfaces } = require('node:os');
const { randomInt, randomUUID } = require('node:crypto');
const { performance } = require('node:perf_hooks');

const topics = [
  'اسم میوه', 'چیزی که توی کیف پیدا می‌شه', 'شهرهای ایران', 'غذای ایرانی',
  'اسم دختر', 'اسم پسر', 'حیوانات جنگل', 'چیزهای گرد', 'ورزش‌ها',
  'کشورهای جهان', 'شغل‌ها', 'توی آشپزخونه', 'چیزهای قرمز', 'جانوران دریایی',
  'چیزهایی که پرواز می‌کنن', 'اسم گل و گیاه', 'وسایل سفر', 'اسم فیلم یا سریال',
  'خوراکی‌های شیرین', 'چیزهایی که صدا دارن', 'توپ‌بازی‌ها', 'لباس و پوشیدنی',
  'اسم پرنده', 'چیزهایی که با «س» شروع می‌شن', 'وسایل برقی', 'چیزهای سرد',
  'نوشیدنی‌ها', 'توی کلاس درس', 'وسایل نقلیه', 'چیزهای سبز', 'اسم ساز',
  'چیزهایی که چرخ دارن', 'توی یخچال', 'شخصیت کارتونی', 'چیزهای نرم',
  'چیزهایی که با «م» شروع می‌شن', 'توی پارک', 'خوراکی‌های صبحانه',
  'چیزهایی که با «ب» شروع می‌شن', 'اسم رنگ', 'چیزهایی که می‌پوشیم', 'توی طبیعت'
];
const assets = new Map([
  ['/', ['text/html; charset=utf-8', 'index.html']],
  ['/game.css', ['text/css', 'game.css']],
  ['/game.js', ['text/javascript', 'game.js']],
  ['/clock.svg', ['image/svg+xml', 'clock.svg']],
  ['/qrcode.js', ['text/javascript', '../spy/wwwroot/vendor/qrcode.js']],
  ['/vazirmatn.woff2', ['font/woff2', '../spy/wwwroot/fonts/vazirmatn/files/vazirmatn-arabic-wght-normal.woff2']]
].map(([route, [type, file]]) => [route, [type, readFileSync(join(__dirname, file))]]));

function localIP() {
  const candidates = Object.entries(networkInterfaces()).flatMap(([name, list]) =>
    list.filter(i => !i.internal && i.family === 'IPv4' && !i.address.startsWith('169.254.'))
      .map(i => ({ ip: i.address, rank: /virtual|vmware|docker|vEthernet|vpn|tun|wsl/i.test(name) ? 2 :
        /wi-?fi|wlan|wireless/i.test(name) ? 0 : 1 })));
  return candidates.sort((a,b) => a.rank-b.rank)[0]?.ip || 'localhost';
}
function link(req, code) {
  const url = new URL('http://' + req.headers.host);
  if (['localhost','127.0.0.1','0.0.0.0','[::1]'].includes(url.hostname)) {
    url.hostname = process.env.LAN_IP || localIP();
  } else if (req.headers.origin?.startsWith('https://') || req.headers['x-forwarded-proto']?.split(',')[0] === 'https') {
    url.protocol = 'https:';
  }
  return url.origin + '/?room=' + code;
}

class GameError extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}
function check(test, message, status) {
  if (!test) throw new GameError(message, status);
}
function normalize(name) {
  return name.normalize('NFKC').replace(/ي/g,'ی').replace(/ك/g,'ک')
    .replace(/[\p{M}\s‌ـ]/gu,'').toLowerCase();
}
function newTopic(room) {
  if (!room.deck.length) room.deck = topics.filter(t => t !== room.topic);
  room.topic = room.deck.splice(randomInt(room.deck.length), 1)[0];
}
function publish(room) {
  room.version++;
  for (const wake of room.waiting) wake();
}
function reset(room) {
  clearTimeout(room.timer);
  Object.assign(room, { phase:'lobby', round:0, turn:null, topic:'', deck:[], direction:1, last:'', passes:0 });
  for (const p of room.players) { p.score = 0; p.powers = {}; }
  room.history = [];
}
function expire(room) {
  if (room.phase !== 'playing') return;
  const left = room.due - performance.now();
  if (left > 0) return;
  clearTimeout(room.timer);
  room.phase = room.round === room.rounds ? 'final' : 'break';
  const loser = room.players[room.turn];
  room.history.push({ loser:loser.id, topic:room.topic, passes:room.passes });
  for (const p of room.players) if (p !== loser) p.score++;
  publish(room);
}
function startRound(room) {
  room.turn ??= randomInt(room.players.length);
  room.round++;
  room.direction = 1;
  room.passes = 0;
  room.last = '';
  room.phase = 'playing';
  newTopic(room);
  for (const p of room.players) p.powers = { reverse:true, swap:true, send:true };
  // Only the server knows the deadline. Check again on every incoming action.
  room.due = performance.now() + randomInt(25000, 60001);
  function alarm() {
    expire(room);
    if (room.phase === 'playing') room.timer = setTimeout(alarm, Math.ceil(room.due - performance.now()));
  }
  alarm();
}
function act(room, player, data, host) {
  const { action, target } = data;
  const { phase, players } = room;
  check(data.version === room.version, 'وضعیت بازی عوض شد. دوباره امتحان کن.', 409);
  if (host) {
    if (action === 'closeRoom' && phase === 'lobby') return;
    if (action === 'reset' && phase !== 'lobby') return reset(room);
    if (action === 'remove' && phase === 'lobby') {
      const index = players.findIndex(p => p.id === target);
      check(index >= 0, 'بازیکن پیدا نشد.');
      players.splice(index, 1);
      return;
    }
    if (action === 'start' && phase === 'lobby') {
      check(players.length >= 3, 'حداقل سه بازیکن لازم است.');
      check([3,5,7].includes(data.rounds), 'تعداد دور درست نیست.');
      room.rounds = data.rounds;
      return startRound(room);
    }
    if (action === 'next' && phase === 'break') return startRound(room);
    throw new GameError('این گزینه الان فعال نیست.');
  }
  if (action === 'leave' && phase === 'lobby') {
    players.splice(players.indexOf(player),1);
    return;
  }
  check(phase === 'playing' && players[room.turn] === player, 'الان نوبت تو نیست.', 403);
  check(action === 'pass' || player.powers[action] === true, 'این حرکت در دسترس نیست.');
  const next = players.findIndex(p => p.id === target);
  if (action === 'send') check(next >= 0 && next !== room.turn, 'یک نفر دیگر را انتخاب کن.');
  if (action !== 'pass') player.powers[action] = false;
  const name = player.name;
  if (action === 'swap') {
    newTopic(room);
    room.last = name + ' موضوع را عوض کرد';
    return;
  }
  if (action === 'reverse') room.direction *= -1;
  room.turn = action === 'send' ? next : (room.turn + room.direction + players.length) % players.length;
  room.passes++;
  room.last = name + ({pass:' پاس داد', reverse:' جهت را برگرداند', send:' انتقال ویژه داد'})[action];
}
function view(room, token) {
  const { code, version, phase, players, round, rounds, direction, passes, topic, last, history } = room;
  const me = players.find(p => p.key === token);
  const host = token === room.host;
  check(host || me, 'دیگر عضو این میز نیستی.', 403);
  return { code, version, phase, host, me:me?.id, powers:me?.powers, url:host ? room.url : undefined,
    round, rounds, direction, passes, topic, last, history, current:players[room.turn]?.id,
    players:players.map(({id,name,score}) => ({id,name,score})) };
}
function reply(res, body, status = 200) {
  res.writeHead(status, {'Content-Type':'application/json; charset=utf-8'});
  res.end(JSON.stringify(body));
}
function createServer() {
  const rooms = new Map();
  const server = http.createServer(async (req,res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
    try {
      const path = req.url.split('?')[0];
      if (assets.has(path) && ['GET','HEAD'].includes(req.method)) {
        const [type, contents] = assets.get(path);
        res.writeHead(200, {'Content-Type':type});
        return res.end(contents);
      }
      check(path === '/api' && req.method === 'POST','مسیر پیدا نشد.',404);
      check(req.headers['content-type']?.split(';')[0] === 'application/json','نوع درخواست اشتباه است.');
      const chunks = [];
      let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        check(size <= 2048,'درخواست خیلی بزرگ است.',413);
        chunks.push(chunk);
      }
      const data = JSON.parse(Buffer.concat(chunks).toString());
      check(typeof data?.action === 'string','درخواست نامعتبر است.');
      const { action } = data;
      if (action === 'create') {
        check(rooms.size < 2000, 'میزها پر هستند. کمی بعد دوباره امتحان کن.');
        let code;
        do { code = String(randomInt(10000000, 100000000)); } while (rooms.has(code));
        const room = { code, url:link(req,code), host:randomUUID(), players:[], rounds:5,
          version:1, waiting:new Set(), touched:Date.now(), serial:0 };
        reset(room);
        rooms.set(code,room);
        return reply(res,{token:room.host, state:view(room,room.host)});
      }
      const room = rooms.get(data.code);
      check(room,'میز پیدا نشد. کد را بررسی کن.',404);
      expire(room);
      if (action === 'join') {
        check(room.phase === 'lobby','بازی شروع شده. تا بازگشت به میز صبر کن.');
        check(room.players.length < 12,'ظرفیت این میز تکمیل است.');
        const name = typeof data.name === 'string' ? data.name.trim().replace(/\s+/g,' ') : '';
        check(/^[\p{L}\p{N}\p{M} ‌_-]{1,16}$/u.test(name) && /[\p{L}\p{N}]/u.test(normalize(name)),
          'نام باید یک تا ۱۶ حرف یا عدد داشته باشد.');
        check(!room.players.some(p => normalize(p.name) === normalize(name)), 'این نام را قبلاً انتخاب کرده‌اند.');
        const key = randomUUID();
        room.players.push({ id:++room.serial, key, name, score:0, powers:{} });
        room.touched = Date.now();
        publish(room);
        return reply(res, {token:key, state:view(room,key)});
      }
      const token = req.headers.authorization;
      const player = room.players.find(p => p.key === token);
      const host = token === room.host;
      check(host || player, 'دیگر عضو این میز نیستی.', 403);
      room.touched = Date.now();
      if (action === 'state' && data.version === room.version) {
        check(room.waiting.size < 60, 'درخواست‌های زیادی به این میز رسیده.',429);
        // Long polling works behind proxies without streaming configuration.
        await new Promise(resolve => {
          function wake() {
            clearTimeout(timer);
            room.waiting.delete(wake);
            res.off('close',wake);
            resolve();
          }
          const timer = setTimeout(wake, 12000);
          room.waiting.add(wake);
          res.once('close',wake);
          if (res.destroyed) wake();
        });
        if (res.destroyed) return;
        check(rooms.get(room.code) === room, 'میز بسته شد.',404);
        expire(room);
      } else if (action !== 'state') {
        act(room,player,data,host);
        if (action === 'closeRoom') rooms.delete(room.code);
        publish(room);
        if (action === 'leave' || action === 'closeRoom') return reply(res,{});
      }
      reply(res,{state:view(room,token)});
    } catch (e) {
      if (!res.destroyed) reply(res,{error:e instanceof GameError ? e.message : 'درخواست نامعتبر است.'},e.status || 400);
    }
  });
  const clean = setInterval(() => {
    for (const [code,r] of rooms) {
      if (Date.now() - r.touched > 2*60*60*1000) rooms.delete(code);
    }
  }, 60000).unref();
  server.on('close', () => {
    clearInterval(clean);
    for (const room of rooms.values()) clearTimeout(room.timer);
  });
  return server;
}
module.exports = { createServer };
if (require.main === module) {
  const server = createServer();
  server.listen(Number(process.env.PORT || 4193), '0.0.0.0', () =>
    console.log('Bomb http://' + localIP() + ':' + server.address().port));
}
