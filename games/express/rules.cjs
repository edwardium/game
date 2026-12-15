const {pick}=require('../../arcade/math.cjs')
function puzzle(r){
 const {s,players}=r
 let station=pick(['رشت','تبریز','ساری','مشهد','یزد','اهواز','تهران'])
 const marks=['☀','◆','★','☂','♫','▲'],colors=['سرخ','سبز','زرد','آبی','سفید','بنفش']
 const code=Array.from({length:6},()=>Math.floor(Math.random()*9)+1)
 const order=marks.map((_,i)=>i).sort(()=>Math.random()-.5)
 const seq=order.slice(0,4)
 const offset=s.stage+1
 const clues=[
 'برای '+station+' • '+seq.map((i,j)=>(j+1)+'‌) '+marks[i]).join('   /   '),
 ...order.map(i=>marks[i]+' یعنی '+colors[i]),
 ...marks.map((_,i)=>colors[i]+' برابر '+code[i]),
 ['بدون تغییر','ترتیب را برعکس کن','دو رقم اول را جابه‌جا کن','رقم آخر را اول بگذار','جای دو جفت را عوض کن'][s.stage]]
 const digits=seq.map(i=>code[i])
 r.answer=[digits,digits.slice().reverse(),[digits[1],digits[0],digits[2],digits[3]],[digits[3],...digits.slice(0,3)],[...digits.slice(2),...digits.slice(0,2)]][s.stage].join('')
 s.lock=offset%players.length;s.station=station
 r.secret=players.map((p,i)=>clues.filter((_,j)=>j%players.length===(i+offset)%players.length))
}
exports.init=r=>{r.s={stage:0,errors:0,wait:0};puzzle(r)}
exports.act=(r,p,k,v)=>{
 if(k!=='code'||r.s.lock!==p.id||r.s.wait>r.t||!/^\d{4}$/.test(String(v)))return
 if(String(v)!==r.answer){r.s.errors++;r.s.wait=r.t+5;r.t+=3;return}
 r.s.stage++;r.players.forEach(q=>q.score=r.s.stage*20)
 if(r.s.stage===5){r.won=true;r.done='آخرین در باز شد!'}else puzzle(r)
}
exports.step=()=>{}
