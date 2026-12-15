'use strict';
const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const {randomInt} = require('node:crypto');
const {room, action, view} = require('./auction.cjs');
const spy = __dirname + '/../spy/wwwroot';
const assets = new Map([
  ['/', ['text/html; charset=utf-8', __dirname+'/index.html']],
  ['/style.css', ['text/css', __dirname+'/style.css']],
  ['/app.js', ['text/javascript', __dirname+'/app.js']],
  ['/case.svg', ['image/svg+xml', __dirname+'/case.svg']],
  ['/qrcode.js', ['text/javascript', spy+'/vendor/qrcode.js']],
  ['/vazir.woff2', ['font/woff2', spy+'/fonts/vazirmatn/files/vazirmatn-arabic-wght-normal.woff2']]
]);
function score(name) {
  if (/vpn|tun|docker|virtual|vethernet|vmware/i.test(name)) return -1;
  return /wi-?fi|wlan|wireless/i.test(name) ? 2 : 1;
}
const ip = Object.entries(os.networkInterfaces())
  .sort(([a],[b]) => score(b)-score(a)).flatMap(([,addrs]) => addrs)
  .find(x => x.family === 'IPv4' && !x.internal && !x.address.startsWith('169.254.'))?.address;
function joinUrl(req, code) {
  let address = req.headers.host;
  if (!address || /^(localhost|127\.[\d.]+|0\.0\.0\.0|\[::1\])(:|$)/i.test(address))
    address = (ip || 'localhost') + ':' + req.socket.localPort;
  const protocol = req.headers['x-forwarded-proto'] === 'https' ? 'https' : 'http';
  return protocol + '://' + address + '/?room=' + code;
}
function makeServer() {
  const rooms = new Map();
  const cleanup = setInterval(() => {
    for (const [code,r] of rooms) if (Date.now()-r.lastSeen > 4*3600000) rooms.delete(code);
  }, 600000);
  cleanup.unref();
  const server = http.createServer(async (req,res) => {
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Cache-Control','no-store');
    res.setHeader('Content-Security-Policy',"default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'");
    const route = req.url.split('?')[0];
    if (assets.has(route)) {
      const [type,file] = assets.get(route);
      res.setHeader('Content-Type', type);
      return fs.createReadStream(file).on('error', () => {res.statusCode=404; res.end();}).pipe(res);
    }
    res.setHeader('Content-Type','application/json; charset=utf-8');
    const fail = (status,error) => { res.statusCode=status; res.end(JSON.stringify({error})); };
    if (route !== '/api') return fail(404,'مسیر پیدا نشد.');
    if (req.method !== 'POST' || req.headers['content-type'] !== 'application/json')
      return fail(400,'درخواست نامعتبر است.');
    let body = '';
    req.setEncoding('utf8');
    let d;
    try {
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 4096) return fail(413,'درخواست بزرگ است.');
      }
      d = JSON.parse(body);
      if (!d || typeof d.action !== 'string') throw Error();
    } catch { return fail(400,'درخواست نامعتبر است.'); }
    let r, token = req.headers.authorization;
    if (d.action === 'create') {
      if (rooms.size >= 1000) return fail(503,'ظرفیت میزها تکمیل است.');
      let code;
      do {code = String(randomInt(1000000000,10000000000));} while (rooms.has(code));
      r = room(code);
      rooms.set(code,r);
      token = r.host;
    } else {
      r = rooms.get(d.code);
      if (!r) return fail(404,'میز پیدا نشد. کد را بررسی کن.');
      if (d.action !== 'join' && token !== r.host && !r.players.some(p=>p.token===token))
        return fail(401,'صندلی تو دیگر فعال نیست.');
      try {token = action(r,token,d);}
      catch(e) {return fail(400,e.message);}
    }
    r.lastSeen = Date.now();
    const data = view(r,token);
    if (data.host) data.url = joinUrl(req,r.code);
    if (['create','join'].includes(d.action)) data.token = token;
    res.end(JSON.stringify(data));
  });
  server.on('close',()=>clearInterval(cleanup));
  return server;
}
if (require.main === module) {
  const server = makeServer();
  server.listen(Number(process.env.PORT || 4195),'0.0.0.0',()=>{
    console.log('Haraj Bashi http://'+(ip || 'localhost')+':'+server.address().port);
  });
}
module.exports = {makeServer};
