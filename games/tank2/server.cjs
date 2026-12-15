'use strict';
const http=require('node:http');
const {randomInt}=require('node:crypto');
const {networkInterfaces}=require('node:os');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {WebSocketServer}=require('../tank/vendor/ws');
const game=require('./duel.cjs');
const files={
  '/':['index.html','text/html; charset=utf-8'],
  '/style.css':['style.css','text/css'],
  '/app.js':['app.js','text/javascript'],
  '/scene.js':['scene.js','text/javascript'],
  '/sky.jpg':['sky.jpg','image/jpeg'],
  '/wind.jpg':['wind.jpg','image/jpeg'],
  '/qrcode.js':['../spy/wwwroot/vendor/qrcode.js','text/javascript'],
  '/font.woff2':['../spy/wwwroot/fonts/vazirmatn/files/vazirmatn-arabic-wght-normal.woff2','font/woff2']
};
function origin(req){
  const host=req.headers.host;
  if(!/^(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])(:|$)/i.test(host))
    return (req.headers['x-forwarded-proto']==='https'?'https://':'http://')+host;
  const rank=n=>/wi-?fi|wlan|wireless/i.test(n)?0:/vpn|tun|docker|virtual|vethernet/i.test(n)?2:1;
  const ip=Object.entries(networkInterfaces()).sort(([a],[b])=>rank(a)-rank(b)).flatMap(([,a])=>a)
    .find(a=>a.family==='IPv4'&&!a.internal&&!a.address.startsWith('169.254.'));
  return 'http://'+(ip?.address||'localhost')+':'+req.socket.localPort;
}
function createServer(hubPort=4200){
  const rooms=new Map();
  const server=http.createServer((req,res)=>{
    const file=files[req.url.split('?')[0]];
    if(!Array.isArray(file)){res.writeHead(404);res.end();return}
    res.writeHead(200,{'Content-Type':file[1],'Cache-Control':'no-cache'});
    const bytes=readFileSync(join(__dirname,file[0]));
    res.end(file[0]==='index.html'&&hubPort===4201
      ?bytes.toString().replace('<body ', '<body data-hub="4201" '):bytes);
  });
  const wss=new WebSocketServer({server,path:'/play',maxPayload:2048,verifyClient:({origin,req})=>{
    try{return !origin||new URL(origin).host===req.headers.host}catch{return false}
  }});
  function send(ws,data){
    if(ws.readyState===1&&ws.bufferedAmount<64000)ws.send(JSON.stringify(data));
  }
  function broadcast(group){
    const r=group.r, state=game.view(r);
    for(const ws of group.peers){
      if(ws.player&&!r.players.includes(ws.player)){
        send(ws,{reset:'از میز خارج شدی'});ws.close();continue;
      }
      send(ws,{state});
    }
  }
  wss.on('connection',(ws,req)=>{
    let group,limit=0,last=Date.now();
    ws.on('message',raw=>{
      if(Date.now()-last>=1000){limit=0;last=Date.now()}
      if(++limit>90)return ws.close();
      try{
        const d=JSON.parse(raw);
        if(!group){
          let code=String(d.code||''),player,host=false;
          if(d.action==='create'){
            if(rooms.size>=300)throw Error('کمی بعد تلاش کن');
            do{code=String(randomInt(100,1000))}while(rooms.has(code));
            rooms.set(code,{r:game.room(code,d),peers:new Set(),seen:Date.now()});host=true;
          }
          const target=rooms.get(code);
          if(!target){send(ws,{reset:'میز پیدا نشد'});return}
          const r=target.r;
          if(d.action==='join')player=game.join(r,d);
          else if(d.action==='resume'){
            host=d.token===r.host;
            player=r.players.find(p=>p.kind==='phone'&&p.token===d.token);
            if(!host&&!player){send(ws,{reset:'دوباره وارد میز شو'});return}
          }else if(!host)throw Error('ابتدا وارد شو');
          group=target;ws.player=player;ws.host=host;
          for(const other of group.peers)if(other.player===player){
            send(other,{reset:'در صفحهٔ دیگری وارد شدی'});other.close();group.peers.delete(other);
          }
          group.peers.add(ws);
          send(ws,{seat:{code,host,id:player?.id,token:host?r.host:player.token,url:origin(req)+'/?room='+code}});
        }else if(d.action==='leave'&&ws.player){
          if(group.r.phase!=='lobby')throw Error('تا پایان مسابقه صبر کن');
          group.r.players=group.r.players.filter(p=>p!==ws.player);
        }else if(group.peers.has(ws))game.command(group.r,d,ws.host,ws.player);
        broadcast(group);
      }catch(e){send(ws,{error:e.message})}
    });
    ws.on('error',()=>ws.terminate());
    ws.on('pong',()=>{ws.ok=true});
    ws.on('close',()=>{if(group){group.peers.delete(ws);group.seen=Date.now()}});
  });
  const clock=setInterval(()=>{
    for(const [code,group] of rooms){
      if(!group.peers.size){if(Date.now()-group.seen>1800000)rooms.delete(code);continue}
      const r=group.r;
      if(r.paused||!['shop','aim','flight','impact'].includes(r.phase))continue;
      if(![...group.peers].some(w=>w.host))continue;
      const was=r.phase, second=Math.ceil(r.left),aim=r.aim;
      game.tick(r,.02);game.tick(r,.02);
      if(was==='flight'||r.phase!==was||Math.ceil(r.left)!==second||aim!==r.aim)broadcast(group);
    }
  },40);
  const ping=setInterval(()=>{
    for(const w of wss.clients){
      if(w.ok===false)w.terminate();else {w.ok=false;w.ping()}
    }
  },15000);
  server.on('close',()=>{clearInterval(clock);clearInterval(ping);wss.close()});
  return server;
}
module.exports={createServer};
if(require.main===module)createServer().listen(Number(process.env.PORT)||4198,'0.0.0.0',()=>console.log('Tank 2 on '+(process.env.PORT||4198)));
