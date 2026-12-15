'use strict';
const http = require('node:http');
const os = require('node:os');
const {randomInt} = require('node:crypto');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const {createRoom,action,view,GameError,check} = require('./game.cjs');

const shared = '../spy/wwwroot/';
const assets = new Map([
  ['/', 'text/html; charset=utf-8','index.html'],
  ['/game.css','text/css; charset=utf-8','game.css'],
  ['/app.js','text/javascript; charset=utf-8','app.js'],
  ['/agent.svg','image/svg+xml','agent.svg'],
  ['/qrcode.js','text/javascript; charset=utf-8',shared+'vendor/qrcode.js'],
  ['/vazir.woff2','font/woff2',shared+'fonts/vazirmatn/files/vazirmatn-arabic-wght-normal.woff2']
].map(([route,type,file]) => [route,{type,body:readFileSync(join(__dirname,file))}]));
function addresses() {
  const priority = name => /virtual|vpn|vmware|docker|vethernet|loopback/i.test(name) ? 2 :
    /wi-fi|wlan|wireless/i.test(name) ? 0 : 1;
  return Object.entries(os.networkInterfaces()).sort(([a],[b]) => priority(a)-priority(b))
    .flatMap(([,list]) => list.filter(x => x.family === 'IPv4' && !x.internal &&
      !x.address.startsWith('169.254.')).map(x => x.address));
}
const ips = addresses();
const rooms = new Map();
setInterval(() => {
  for (const [code,r] of rooms) if (Date.now()-r.touched > 6*3600000) rooms.delete(code);
},60000).unref();

const server = http.createServer(async(req,res) => {
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Content-Security-Policy',"default-src 'self'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'");
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('Content-Type','application/json; charset=utf-8');
  try {
    const route = req.url.split('?')[0];
    const asset = assets.get(route);
    if (asset && ['GET','HEAD'].includes(req.method)) {
      res.setHeader('Content-Type',asset.type);
      return res.end(asset.body);
    }
    if (route !== '/api' || req.method !== 'POST') {
      res.writeHead(404);
      return res.end('{}');
    }
    check(req.headers['content-type']?.split(';')[0] === 'application/json','نوع درخواست معتبر نیست.');
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      check(size <= 4096,'درخواست بیش از حد بزرگ است.');
      chunks.push(chunk);
    }
    const d = JSON.parse(Buffer.concat(chunks).toString());
    check(d && typeof d.action === 'string','درخواست نامعتبر است.');
    let r, token;
    if (d.action === 'create') {
      check(rooms.size < 2000, 'ظرفیت میزها تکمیل است.');
      let code;
      do {code=String(randomInt(100000000,1000000000));} while (rooms.has(code));
      r = createRoom(code);
      rooms.set(code,r);
      token = r.host;
    } else {
      r = rooms.get(d.code);
      if (!r) {
        res.statusCode = 404;
        return res.end(JSON.stringify({error:'میز پیدا نشد. کد را بررسی کن.'}));
      }
      token = action(r,req.headers.authorization,d);
    }
    r.touched = Date.now();
    const state = token ? view(r,token) : {};
    if (state.host && state.phase === 'lobby' && /^(localhost|127\.[\d.]+|0\.0\.0\.0|\[::1\])(:|$)/i.test(req.headers.host)) {
      state.ips = ips;
    }
    if (['create','join'].includes(d.action)) state.token = token;
    res.end(JSON.stringify({...state,now:Date.now()}));
  } catch (e) {
    if (req.destroyed && !req.complete) return;
    res.statusCode = e instanceof GameError || e instanceof SyntaxError ? 400 : 500;
    if (res.statusCode === 500) console.error(e);
    res.end(JSON.stringify({error:e instanceof GameError ? e.message : 'درخواست قابل پردازش نیست.'}));
  }
});
if (require.main === module) server.listen(Number(process.env.PORT || 4194),'0.0.0.0',() => {
  console.log('Mission http://'+(ips[0] || 'localhost')+':'+server.address().port);
});
module.exports = server;
