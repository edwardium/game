const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const { randomUUID, randomInt } = require('node:crypto');
const rooms = new Map();
const {cities,board,play}=require('./rules.cjs');
const port = Number(process.env.PORT || 4178);
const interfaces = Object.entries(os.networkInterfaces()).sort(([a],[b]) =>
  Number(/wi-fi|wlan|wireless/i.test(b)) - Number(/wi-fi|wlan|wireless/i.test(a)));
const ip = interfaces.flatMap(([,addresses]) => addresses).find(x =>
  x.family === 'IPv4' && !x.internal && !x.address.startsWith('169.254.'))?.address || 'localhost';
function check(ok, message) { if (!ok) throw Error(message); }
function action(r, p, a, data, token) {
  if (a === 'join') {
    check(r.phase === 'lobby' && r.players.length < 6,'ورود بسته است');
    let name = String(data.name || '').trim().slice(0,20);
    check(name && !r.players.some(x => x.name === name),'یک نام تازه وارد کن');
    const used=r.players.map(x=>x.avatar);
    const avatar=data.avatar==null?[0,1,2,3,4,5].find(i=>!used.includes(i)):Number(data.avatar);
    check(Number.isInteger(avatar)&&avatar>=0&&avatar<6&&!used.includes(avatar),"این کاراکتر انتخاب شده است");
    const key = randomUUID();
    r.players.push({key,name,id:r.players.length,pos:0,money:1500,cards:0,avatar,jail:null,out:false});
    return {token:key};
  }
  if (a === 'start') {
    check(token === r.host && r.phase === 'lobby' && r.players.length >= 2,'برای شروع دو بازیکن لازم است');
    r.phase = 'roll'; return;
  }
  check(r.phase !== "lobby","بازی شروع نشده");
  play(r,p,a,data);

}
const server = http.createServer(async(req,res) => {
  const u = new URL(req.url,'http://localhost');
  const assets = {
    '/table.js':['text/javascript; charset=utf-8','/table.js'],
    '/game.css':['text/css; charset=utf-8','/game.css'],
    '/qr.js':['text/javascript','/../spy/wwwroot/vendor/qrcode.js'],
    '/vazirmatn.woff2':['font/woff2','/../spy/wwwroot/fonts/vazirmatn/files/vazirmatn-arabic-wght-normal.woff2']
  };
  if (Object.hasOwn(assets,u.pathname)) {
    const [type,file] = assets[u.pathname];
    res.setHeader('Content-Type',type);
    return res.end(fs.readFileSync(__dirname+file));
  }
  if (u.pathname === '/') {
    res.setHeader('Content-Type','text/html; charset=utf-8');
    return res.end(fs.readFileSync(__dirname+'/index.html'));
  }
  res.setHeader('Content-Type','application/json; charset=utf-8');
  res.setHeader('Cache-Control','no-store');
  try {
    check(u.pathname === '/api','مسیر ناشناخته');
    let body = '';
    for await (const chunk of req) { body += chunk; check(body.length < 4096,'درخواست بزرگ است'); }
    let d = JSON.parse(body || '{}'), a = d.action, token = req.headers.authorization;
    if (a === 'create') {
      check(Object.hasOwn(cities,d.city),'شهر نامعتبر');
      let code; do {code = String(randomInt(10000,100000));} while (rooms.has(code));
      const host = randomUUID();
      rooms.set(code,{host,code,city:d.city,tiles:board(d.city),phase:'lobby',turn:0,round:1,players:[],log:'اتاق آماده است',dice:[],doubles:0});
      return res.end(JSON.stringify({code,token:host}));
    }
    let r = rooms.get(u.searchParams.get('room')); check(r,'اتاق پیدا نشد');
    let p = r.players.find(x => x.key === token);
    if (a) return res.end(JSON.stringify(action(r,p,a,d,token) || {}));
    const {host,players,...state} = r;
    let address = req.headers.host;
    if (/^(localhost|127\.0\.0\.1)(:|$)/.test(address)) address = ip+':'+port;
    res.end(JSON.stringify({...state,address,host:token === host,me:p?.id,cards:p?.cards,
      players:players.map(({key,cards,...x}) => x)}));
  } catch(e) { res.statusCode = 400; res.end(JSON.stringify({error:e.message})); }
});
server.listen(port,'0.0.0.0',() => console.log('Malak Bashi http://'+ip+':'+port));
