'use strict'
const {readFileSync}=require('node:fs')
const {join}=require('node:path')
const {networkInterfaces}=require('node:os')
const {randomInt,randomUUID}=require('node:crypto')
const {WebSocketServer}=require('../games/tank/vendor/ws')
const E=require('./engine.cjs')
const files={
 '/':['index.html','text/html; charset=utf-8'],
 '/thinking.js':['thinking.js','text/javascript'],
 '/thinking.jpg':['../deploy/thinking.jpg','image/jpeg'],
 '/app.js':['app.js','text/javascript'],
 '/stage.js':['stage.js','text/javascript'],
 '/models.js':['models.js','text/javascript'],
 '/style.css':['style.css','text/css'],
 '/three.js':['../games/tank/vendor/three/build/three.module.min.js','text/javascript'],
 '/arcade.jpg':['../deploy/arcade.jpg','image/jpeg'],
 '/qrcode.js':['../games/spy/wwwroot/vendor/qrcode.js','text/javascript'],
 '/font.woff2':['../games/spy/wwwroot/fonts/vazirmatn/files/vazirmatn-arabic-wght-normal.woff2','font/woff2']
}
function address(req){
 let host=req.headers.host
 if(/^(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])(:|$)/i.test(host)){
  const rank=n=>/wi-?fi|wlan|wireless/i.test(n)?0:/vpn|tun|docker|virtual|vethernet/i.test(n)?2:1
  let ip=Object.entries(networkInterfaces()).sort(([a],[b])=>rank(a)-rank(b)).flatMap(([,a])=>a)
    .find(a=>a.family==='IPv4'&&!a.internal&&!a.address.startsWith('169.254.'))
  if(ip)host=ip.address+':'+req.socket.localPort
 }
 return (req.headers['x-forwarded-proto']==='https'?'https://':'http://')+host
}
function createServer(game,hub){
 const rooms=new Map()
 const server=require('node:http').createServer((req,res)=>{
  const path=req.url.split('?')[0]
  if(path==='/demo'){
   res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'public, max-age=900'})
   return res.end(require('./demo.cjs')(game))
  }
  if(path==='/config'){
   res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'})
   return res.end(JSON.stringify({game,hub,catalog:E.catalog}))
  }
  const f=files[path]
  if(!Array.isArray(f)){res.writeHead(404);return res.end()}
  res.writeHead(200,{'Content-Type':f[1],'Cache-Control':'no-cache'})
  res.end(readFileSync(join(__dirname,f[0])))
 })
 const wss=new WebSocketServer({server,path:'/play',maxPayload:370000,verifyClient:({origin,req})=>{
  try{return !origin||new URL(origin).host===req.headers.host}catch{return false}
 }})
 function send(ws,data){
  if(ws.readyState===1&&ws.bufferedAmount<480000)ws.send(JSON.stringify(data))
 }
 function publish(g,full=true){
  const {r}=g
  for(const ws of g.peers){
   if(!full&&ws.p)continue
   const line=r.game==='dub'&&r.phase==='play'&&r.s.stage==='play'?r.s.line:-1
   if(!ws.p&&line>=0&&ws.line!==line&&r.clips?.has(line))send(ws,{audio:r.clips.get(line)})
   ws.line=line
   send(ws,{state:E.view(r,ws.p)})
  }
 }
 wss.on('connection',(ws,req)=>{
  let g,last=Date.now(),count=0
  ws.on('error',()=>ws.terminate())
  ws.on('pong',()=>ws.alive=true)
  ws.on('message',raw=>{
   if(Date.now()-last>=1000){count=0;last=Date.now()}
   if(++count>65||raw.length>2000&&(!ws.p||g.r.game!=='dub'||g.r.s.stage!=='record'))return ws.close()
   try{
    const {k,v,code,token,name,avatar,paint,skin}=JSON.parse(raw)
    if(!g){
     let target
     if(k==='create'){
      if(rooms.size>=100)throw Error('ظرفیت میزها تکمیل است')
      let id
      do{id=(E.find(game).prefix||'D'+E.find(game).slot)+randomInt(1000,10000)}while(rooms.has(id))
      target={code:id,r:E.room(game,v===true),seats:new Map(),peers:new Set(),seen:Date.now()}
      rooms.set(id,target)
     }else{
      target=rooms.get(code)
      if(!target)return send(ws,{reset:'میز پیدا نشد'})
      if(k==='join')ws.p=E.join(target.r,name,avatar,paint,skin)
      else if(k==='resume'&&target.seats.has(token))ws.p=target.seats.get(token)
      else return send(ws,{reset:'دوباره وارد شو'})
     }
     g=target
     const key=k==='resume'?token:randomUUID()
     g.seats.set(key,ws.p)
     for(const other of g.peers)if(other.p===ws.p){
      g.peers.delete(other);send(other,{reset:'در صفحهٔ دیگری وارد شدی'});other.close()
     }
     if(ws.p)ws.p.offline=false
     g.peers.add(ws)
     send(ws,{seat:{code:g.code,id:ws.p?.id,token:key,url:address(req)+'/?room='+g.code}})
    }else{
     if(!g.peers.has(ws))return
     const r=g.r
     const admin=!ws.p||r.players.find(q=>!q.offline)===ws.p
     if(k==='remove'&&admin&&r.phase==='lobby'&&r.players[v]?.offline){
      for(const [key,p] of g.seats)if(p===r.players[v])g.seats.delete(key)
      r.players.splice(v,1);r.players.forEach((p,i)=>p.id=i)
      for(const w of g.peers)if(w.p)send(w,{change:w.p.id})
     }else if(['start','pause','lobby','select','party','next'].includes(k)){
      if(admin)E.control(r,k,v)
     }else{
      const before=r.phase;E.act(r,ws.p,k,v);if(before!==r.phase)publish(g)
      return
     }
    }
    publish(g)
   }catch(e){send(ws,{error:e.message})}
  })
  ws.on('close',()=>{
   if(!g?.peers.delete(ws))return
   if(ws.p)ws.p.offline=true
   g.seen=Date.now();publish(g)
  })
 })
 let frame=0
 const clock=setInterval(()=>{
  frame++
  for(const [code,g] of rooms){
   if(!g.peers.size&&Date.now()-g.seen>900000){rooms.delete(code);continue}
   const r=g.r
   if(![...g.peers].some(w=>!w.p)||r.paused||r.phase==='lobby'||r.phase==='result'&&!r.queue.length)continue
   const phase=r.phase
   E.step(r,.02);E.step(r,.02)
   if(phase!==r.phase||!r.logic||frame%4===0)publish(g,phase!==r.phase||r.phase==='result'||frame%4===0)
  }
 },40)
 const ping=setInterval(()=>{
  for(const w of wss.clients){if(w.alive===false)w.terminate();else{w.alive=false;w.ping()}}
 },15000)
 server.on('close',()=>{clearInterval(clock);clearInterval(ping);wss.close()})
 return server
}
module.exports={createServer}
