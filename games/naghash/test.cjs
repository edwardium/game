'use strict';
const {test,before,after} = require('node:test');
const assert = require('node:assert/strict');
const server = require('./server.cjs');
const qrcode = require('../spy/wwwroot/vendor/qrcode.js');
const jsQR = require('../spy/wwwroot/vendor/jsQR.js');
let base;

before(async () => {
  await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
  base='http://127.0.0.1:'+server.address().port;
});
after(() => server.close());

async function post(code='',token='',data={},status=200,headers={}) {
  const response = await fetch(base+'/api?room='+code,{
    method:'POST',headers:{authorization:token,'content-type':'application/json',...headers},
    body:JSON.stringify(data)
  });
  const result = await response.json();
  assert.equal(response.status,status,result.error);
  if (status===400) assert.ok(result.error);
  return result;
}
const create = () => post('','',{action:'create'});
const join = (code,name,status) => post(code,'',{action:'join',name},status);
const value = (seat,step) => step%2 ? [[seat%8,10,seat,step,450,300]] : 'جمله '+seat+' مرحله '+step;

test('static files, network link, QR decode and proxy protocol',async()=>{
  for (const path of ['/','/cat.svg','/game.css','/game.js','/qrcode.js','/vazirmatn.woff2']) {
    assert.equal((await fetch(base+path)).status,200);
  }
  assert.equal((await fetch(base+'/server.cjs')).status,404);
  const {code,token} = await create();
  assert.match(code,/^[1-9]\d{6}$/);
  const {url} = await post(code,token);
  assert.equal(new URL(url).pathname+new URL(url).search,'/?room='+code);
  assert.equal(new URL(url).port,String(server.address().port));
  assert.notEqual(new URL(url).hostname,'127.0.0.1');
  const secure = await post(code,token,{},200,{'x-forwarded-proto':'https'});
  assert.equal(secure.url,url.replace('http:','https:'));
  const qr=qrcode(0,'M');
  qr.addData(url);
  qr.make();
  const cells=qr.getModuleCount(), size=(cells+8)*6;
  const pixels=new Uint8ClampedArray(size*size*4).fill(255);
  for(let y=24;y<size-24;y++) for(let x=24;x<size-24;x++) {
    if(qr.isDark(Math.floor(y/6)-4,Math.floor(x/6)-4)){
      const i=4*(y*size+x);
      pixels.fill(0,i,i+3);
    }
  }
  assert.equal(jsQR(pixels,size,size).data,url);
});

test('lobby permissions, removal and stale actions',async()=>{
  const {code,token} = await create();
  const first=await join(code,'علی');
  await join(code,'  علي ',400);
  await join(code,' ',400);
  await join(code,'ب'.repeat(19),400);
  const lobby=await post(code,token);
  await post(code,token,{action:'start',rev:lobby.rev},400);
  await post(code,first.token,{action:'remove',rev:lobby.rev,id:lobby.players[0].id},400);
  await post(code,token,{action:'remove',rev:lobby.rev,id:lobby.players[0].id});
  assert.equal((await post(code,first.token)).guest,true);
  const next=await join(code,'علی');
  await post(code,token,{action:'remove',rev:lobby.rev,id:lobby.players[0].id},400);
  await post(code,next.token,{action:'leave'});
  assert.equal((await post(code,token)).players.length,0);
});

for (const n of [4,5,16]) test(n+' seats, concurrent turns, private prompts, reveal, restart',async()=>{
  const {code,token} = await create();
  const seats=[];
  for(let i=0;i<n;i++) seats.push((await join(code,'نفر '+i)).token);
  if(n===16) await join(code,'اضافی',400);
  const host=()=>post(code,token);
  const rev=(await host()).rev;
  await post(code,seats[0],{action:'start',rev},400);
  await post(code,token,{action:'start',rev});
  await join(code,'دیر',400);
  const {game}=await host();
  for(let step=0;step<n;step++){
    const tv=await host();
    assert.equal(tv.step,step);
    assert.equal(tv.phase,'play');
    assert.equal(tv.prompt,undefined);
    assert.equal(tv.chains,undefined);
    assert.deepEqual(await post(code,token,{rev:tv.rev}),{unchanged:true});
    const views=await Promise.all(seats.map(t=>post(code,t)));
    views.forEach((v,i)=>{
      assert.deepEqual(v.prompt,step ? value((i+n-1)%n,step-1) : undefined);
      assert.equal(v.chains,undefined);
      assert.equal(v.me,i);
      assert.deepEqual(Object.keys(v.players[i]).sort(),['done','id','name']);
    });
    const data={action:'submit',step,game};
    await post(code,seats[0],{...data,value:step%2 ? [[2,10,901,400]] : '  '},400);
    const submit=(i,status)=>post(code,seats[i],{...data,value:value(i,step)},status);
    await submit(0);
    await submit(0,400);
    assert.equal((await post(code,seats[0])).prompt,undefined);
    assert.equal((await host()).players.filter(p=>p.done).length,1);
    await Promise.all(seats.slice(1).map((_,i)=>submit(i+1)));
  }
  const end=await host();
  assert.equal(end.phase,'show');
  assert.equal(end.chains.length,n);
  end.chains.forEach((chain,i)=>{
    assert.equal(chain.length,n);
    chain.forEach((entry,j)=>{
      const seat=(i+j)%n;
      assert.deepEqual(entry,{seat,value:value(seat,j)});
    });
  });
  assert.equal((await post(code,seats[0])).chains,undefined);
  assert.equal((await post(code)).chains,undefined);
  await post(code,token,{action:'reset',rev:end.rev});
  const lobby=await host();
  assert.equal(lobby.players.length,n);
  assert.equal(lobby.phase,'lobby');
  await post(code,token,{action:'start',rev:lobby.rev});
  await post(code,seats[0],{action:'submit',game,step:0,value:'قدیمی'},400);
  const again=await host();
  assert.equal(again.game,game+1);
  assert.equal(again.step,0);
  await post(code,token,{action:'reset',rev:again.rev});
  assert.equal((await host()).phase,'lobby');
});
