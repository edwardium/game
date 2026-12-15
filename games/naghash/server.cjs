'use strict';
const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const {randomInt, randomUUID} = require('node:crypto');

const rooms = new Map();
const assets = new Map();
for (const [url, type, path = url] of [
  ['/', 'text/html', '/index.html'],
  ['/game.js', 'text/javascript'], ['/game.css', 'text/css'], ['/cat.svg', 'image/svg+xml'],
  ['/qrcode.js', 'text/javascript', '/../spy/wwwroot/vendor/qrcode.js'],
  ['/vazirmatn.woff2', 'font/woff2', '/../spy/wwwroot/fonts/vazirmatn/files/vazirmatn-arabic-wght-normal.woff2']
]) assets.set(url, {type, body: fs.readFileSync(__dirname + path)});

function networkIP() {
  const score = name => /wi-?fi|wlan|wireless/i.test(name) ? 2 :
    /virtual|docker|vpn|vmware|vEthernet|tailscale|tun|hyper-v/i.test(name) ? 0 : 1;
  return Object.entries(os.networkInterfaces()).sort(([a],[b]) => score(b)-score(a))
    .flatMap(([,list]) => list).find(x => x.family === 'IPv4' && !x.internal &&
      !x.address.startsWith('169.254.'))?.address || 'localhost';
}
function joinUrl(req, code) {
  let host = req.headers.host;
  if (/^(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])(:|$)/i.test(host))
    host = networkIP() + ':' + req.socket.localPort;
  const scheme = req.headers['x-forwarded-proto']?.split(',')[0] === 'https' ? 'https' : 'http';
  return scheme + '://' + host + '/?room=' + code;
}
class GameError extends Error {}
function check(ok, msg) { if (!ok) throw new GameError(msg); }

function clean(value, limit, msg) {
  const s = typeof value === 'string' ? value.normalize('NFC')
    .replace(/[\u0000-\u001f\u007f\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g,'')
    .trim().replace(/\s+/g,' ') : '';
  check(s.length <= limit && /[\p{L}\p{N}\p{S}]/u.test(s), msg);
  return s;
}
function drawing(strokes) {
  const valid = Array.isArray(strokes) && strokes.length > 0 && strokes.length <= 500 &&
    strokes.every(s => Array.isArray(s) && s.length >= 4 && !(s.length % 2) &&
      Number.isInteger(s[0]) && s[0] >= 0 && s[0] <= 8 && [4,10,22,36].includes(s[1]) &&
      s.slice(2).every((v,i) => Number.isInteger(v) && v >= 0 && v <= (i%2 ? 600 : 900)));
  check(valid && strokes.some(s => s[0] !== 8), 'یک نقاشی روی کاغذ بکش.');
  return strokes;
}
// Each step moves every notebook one seat clockwise.
function notebook(room, seat) {
  const n = room.players.length;
  return room.chains[(seat + n - room.step) % n];
}
function state(r, token, req, rev) {
  const host = r.host === token;
  const me = r.players.findIndex(p => p.token === token);
  if (!host && me === -1) return {phase:r.phase, count:r.players.length, guest:true};
  r.active = Date.now();
  if (rev === r.rev) return {unchanged:true};
  const {code, phase, rev:revision, game, step} = r;
  const view = {code, phase, rev:revision, game, step, host, me,
    players:r.players.map(({name,id},i) => ({name,id,
      done:phase === 'play' && notebook(r,i).length > step}))};
  if (host && phase === 'lobby') view.url = joinUrl(req, code);
  if (!host && phase === 'play' && step && !view.players[me].done)
    view.prompt = notebook(r,me)[step-1].value;
  if (host && phase === 'show') view.chains = r.chains;
  return view;
}
function action(r, token, data) {
  const a = data.action;
  if (a === 'join') {
    check(r.phase === 'lobby','بازی شروع شده، تا دست بعد صبر کن.');
    check(r.players.length < 16,'ظرفیت میز پر شده است.');
    const name = clean(data.name, 18,'نامی تا ۱۸ نویسه بنویس.');
    const key = s => s.replace(/[\s‌‍]/g,'').replace(/ي/g,'ی').replace(/ك/g,'ک').toLowerCase();
    check(!r.players.some(p => key(name) === key(p.name)),'این نام را قبلاً انتخاب کرده‌اند.');
    const player = {name, token:randomUUID(), id:randomUUID()};
    r.players.push(player);
    return {token:player.token};
  }
  const seat = r.players.findIndex(p => p.token === token);
  if (a === 'submit') {
    check(seat >= 0 && r.phase === 'play' && r.step === data.step && r.game === data.game,
      'این نوبت تمام شده است.');
    const chain = notebook(r,seat);
    check(chain.length === r.step,'پاسخ این مرحله را فرستادی.');
    const value = r.step % 2 ? drawing(data.value) : clean(data.value,100,'جمله‌ای تا ۱۰۰ نویسه بنویس.');
    chain.push({seat, value});
    if (r.chains.every(c => c.length > r.step)) {
      if (++r.step === r.players.length) r.phase = 'show';
    }
    return {};
  }
  if (a === 'leave' && seat >= 0 && r.phase === 'lobby') {
    r.players.splice(seat,1);
    return {};
  }
  check(token === r.host,'فقط میزبان می‌تواند بازی را کنترل کند.');
  check(data.rev === r.rev, 'وضعیت میز تغییر کرد. دوباره امتحان کن.');
  if (a === 'start' && r.phase === 'lobby') {
    check(r.players.length >= 4,'برای شروع دست‌کم ۴ نفر لازم است.');
    r.chains = r.players.map(() => []);
    r.game++;
    r.phase = 'play';
  } else if (a === 'remove' && r.phase === 'lobby') {
    r.players = r.players.filter(p => p.id !== data.id);
  } else if (a === 'reset' && r.phase !== 'lobby') {
    r.chains = [];
    r.phase = 'lobby';
    r.step = 0;
  } else throw new GameError('این کار در این مرحله ممکن نیست.');
  return {};
}
function api(req, url, data) {
  check(data && typeof data === 'object','درخواست نامعتبر است.');
  if (data.action === 'create') {
    check(rooms.size < 500,'تعداد میزها زیاد است. بعداً امتحان کن.');
    let code;
    do { code = String(randomInt(1000000,10000000)); } while (rooms.has(code));
    const host = randomUUID();
    rooms.set(code,{code,host,active:Date.now(),players:[],phase:'lobby',step:0,game:0,rev:1});
    return {code,token:host};
  }
  const r = rooms.get(url.searchParams.get('room'));
  check(r,'میز پیدا نشد. کد هفت‌رقمی را بررسی کن.');
  const token = req.headers.authorization;
  if (!data.action) return state(r,token,req,data.rev);
  const result = action(r,token,data);
  r.active = Date.now();
  r.rev++;
  return result;
}
setInterval(() => {
  for (const [code,r] of rooms) if (Date.now()-r.active > 6*3600000) rooms.delete(code);
},600000).unref();

const server = http.createServer(async (req,res) => {
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'");
  res.setHeader('Cache-Control','no-store');
  try {
    const url = new URL(req.url,'http://localhost');
    if (assets.has(url.pathname)) {
      const file = assets.get(url.pathname);
      res.setHeader('Content-Type',file.type + (file.type.startsWith('text/') ? '; charset=utf-8' : ''));
      return res.end(req.method === 'HEAD' ? undefined : file.body);
    }
    if (url.pathname !== '/api') { res.statusCode = 404; return res.end(); }
    res.setHeader('Content-Type','application/json; charset=utf-8');
    check(req.method === 'POST' && req.headers['content-type']?.split(';')[0] === 'application/json',
      'درخواست نامعتبر است.');
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      check(size <= 128*1024,'حجم نقاشی زیاد است. چند حرکت را برگردان.');
      chunks.push(chunk);
    }
    const result = api(req,url,JSON.parse(Buffer.concat(chunks).toString()));
    res.end(JSON.stringify(result));
  } catch(e) {
    res.statusCode = 400;
    res.end(JSON.stringify({error:e instanceof GameError ? e.message : 'درخواست نامعتبر است.'}));
  }
});
if (require.main === module) server.listen(Number(process.env.PORT || 4192),'0.0.0.0',() => {
  console.log('Naghash Bashi http://' + networkIP() + ':' + server.address().port);
});
module.exports = server;
