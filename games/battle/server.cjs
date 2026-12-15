'use strict';
const http = require('node:http');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { networkInterfaces } = require('node:os');
const { randomInt, randomUUID } = require('node:crypto');
const { act, advance, snapshot } = require('./rounds.cjs');

const assets = new Map();
function asset(route, path, type) {
  assets.set(route, {type, body:readFileSync(join(__dirname,path))});
}
asset('/', 'index.html', 'text/html; charset=utf-8');
for (const name of ['app.js','art.js','audio.js','style.css'])
  asset('/'+name, name, name.endsWith('css') ? 'text/css' : 'text/javascript');
const shared = '../spy/wwwroot';
asset('/qrcode.js', shared+'/vendor/qrcode.js','text/javascript');
asset('/font.css',shared+'/fonts/vazirmatn/index.css','text/css');
for (const lang of ['arabic','latin','latin-ext']) {
  const path = '/files/vazirmatn-'+lang+'-wght-normal.woff2';
  asset(path,shared+'/fonts/vazirmatn'+path,'font/woff2');
}

function addresses(req) {
  const host = req.headers.host || 'localhost';
  const port = host.match(/:\d+$/)?.[0] || '';
  const proto = req.headers['x-forwarded-proto'] === 'https' ? 'https' : 'http';
  if (!/^(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])(:|$)/i.test(host))
    return [proto+'://'+host];
  const list = Object.entries(networkInterfaces()).flatMap(([name,items]) =>
    items.filter(x=>x.family === 'IPv4' && !x.internal && !x.address.startsWith('169.254.'))
      .map(x=>({ip:x.address,rank:/Wi-Fi|WLAN|wireless/i.test(name) ? 0 :
        /virtual|vpn|docker|vethernet|vmware/i.test(name) ? 3 : /^192\.168\./.test(x.address) ? 1 : 2})));
  return list.length ? list.sort((a,b)=>a.rank-b.rank).map(x=>proto+'://'+x.ip+port) : [proto+'://'+host];
}

function json(res, body, status=200) {
  res.writeHead(status, {'Content-Type':'application/json; charset=utf-8'});
  res.end(JSON.stringify(body));
}

function createServer() {
  const rooms = new Map();
  function notify(r) {
    clearTimeout(r.batch);
    r.batch = null;
    r.rev++;
    for (const send of r.pending) send();
  }
  function publish(r) {
    notify(r);
    clearTimeout(r.timer);
    if (r.until) r.timer = setTimeout(()=> {
      advance(r,Date.now());
      publish(r);
    }, Math.max(1,r.until-Date.now())).unref();
  }
  const cleanup = setInterval(()=>{
    for (const [code,r] of rooms) {
      if (Date.now() - r.seen > 3*3600000) {
        clearTimeout(r.timer);
        rooms.delete(code);
      }
    }
  },60000).unref();

  const server = http.createServer(async (req,res)=>{
    res.setHeader('Cache-Control','no-store');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'");
    const route = req.url.split('?')[0];
    const file = assets.get(route);
    if (file && ['GET','HEAD'].includes(req.method)) {
      res.writeHead(200,{'Content-Type':file.type});
      return res.end(file.body);
    }
    if (route !== '/api' || req.method !== 'POST') return json(res,{},404);
    if (req.headers['content-type'] !== 'application/json' || req.headers['sec-fetch-site'] === 'cross-site')
      return json(res,{},403);
    let data;
    try {
      let body = '';
      req.setEncoding('utf8');
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 2048) return json(res,{},413);
      }
      data = JSON.parse(body);
      if (!data || typeof data.action !== 'string') throw Error();
    } catch { return json(res,{error:'درخواست نامعتبر است'},400); }

    let {code,action,token} = data;
    if (action === 'create') {
      if (rooms.size >= 1000) return json(res,{error:'ظرفیت سرور پر است'},503);
      do { code = String(randomInt(10000000000,100000000000)); } while (rooms.has(code));
      token = randomUUID();
      rooms.set(code,{code,host:token,players:[],phase:'lobby',index:-1,teams:false,
        decks:{},serial:0,rev:1,seen:Date.now(),pending:new Set()});
      return json(res,{code,token,addresses:addresses(req)});
    }
    const r = rooms.get(code);
    if (!r) return json(res,{error:'میز پیدا نشد. کد را بررسی کن.'},404);
    const now = Date.now();
    if (advance(r,now)) publish(r);
    const authorized = r.host === token || r.players.some(p=>p.key === token);
    if (!authorized && action !== 'join') return json(res,{error:'از میز خارج شده‌ای'},401);
    if (authorized) r.seen = now;
    if (action === 'state') {
      let timeout;
      function clear() {clearTimeout(timeout); r.pending.delete(send);}
      function send() {
        clear();
        const state = snapshot(r,token,Date.now());
        if (!state) return json(res,{error:'از میز خارج شده‌ای'},401);
        json(res,state);
      }
      if (data.rev !== r.rev || r.pending.size >= 60) return send();
      r.pending.add(send);
      timeout = setTimeout(send,12000);
      res.once('close',clear);
      return;
    }
    try {
      const result = act(r,token,data,now);
      if (action === 'answer' && r.kind === 'tap') {
        // Acknowledge touches immediately, but broadcast the whole race at most 10 times/s.
        if (result !== false) r.batch ??= setTimeout(()=>notify(r),100).unref();
        return json(res,{taps:r.players.find(p=>p.key===token).taps});
      }
      publish(r);
      json(res,action === 'join' ? {code, token:result} : {ok:true});
    } catch (e) { json(res,{error:e.message},400); }
  });
  server.once('close',()=>{
    clearInterval(cleanup);
    for (const r of rooms.values()) {
      clearTimeout(r.timer);
      clearTimeout(r.batch);
    }
  });
  return server;
}
module.exports = { createServer };
if (require.main === module) {
  const server = createServer();
  server.listen(Number(process.env.PORT || 4196),'0.0.0.0',()=>{
    console.log('نبرد دورهمی  http://localhost:'+server.address().port);
  });
}
