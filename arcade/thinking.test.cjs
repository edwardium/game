'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const E=require('./engine.cjs')
const games=E.catalog.filter(g=>g.prefix)
function play(id,n=E.find(id).min){
 const r=E.room(id)
 for(let i=0;i<n;i++)E.join(r,'نام '+i,i%12)
 E.control(r,'start');E.step(r,3.01)
 return r
}
function ui(r,i){return E.view(r,r.players[i]).private}
function press(r,i,key,text,turn=r.s.turn){
 E.act(r,r.players[i],'think',{key:String(key),round:r.round,turn,text})
}
function expire(r){E.step(r,r.s.until-r.t+.001)}
test('thinking titles, routes, previews and private inputs',()=>{
 assert.equal(games.length,10)
 for(const g of games){
  const r=play(g.id)
  assert.ok(!E.view(r).private)
  assert.equal(E.view(r).logic,undefined)
  const before=JSON.stringify(E.view(r))
  for(let p of r.players){
   assert.ok(ui(r,p.id).title)
   press(r,p.id,'__proto__')
   press(r,p.id,ui(r,p.id).buttons[0]?.[0],null,-1)
  }
  assert.equal(JSON.stringify(E.view(r)),before)
  const frames=JSON.parse(require('./demo.cjs')(g.id))
  assert.ok(frames.every(f=>!f.logic&&!f.private&&f.s.title))
  assert.ok(new Set(frames.map(f=>JSON.stringify(f.s))).size>1,g.id+' preview has no changes')
 }
})
test('mind reading answers hidden until reveal, locked after submit',()=>{
 const r=play('mind');press(r,0,1);press(r,0,3)
 assert.equal(E.view(r).s.correct,null)
 press(r,1,1);press(r,2,2)
 assert.equal(r.s.correct,1);assert.deepEqual(r.players.map(p=>p.score),[0,100,0])
 expire(r);assert.equal(r.s.focus,1)
})
test('midnight case is solved by both votes, no investigator sees secret role',()=>{
 const r=play('midnight')
 const {culprit,method}=r.logic
 for(const p of r.players)assert.equal(ui(r,p.id).title.includes('مجرم'),p.id===culprit)
 for(let round=0;round<3;round++)for(let i=0;i<3;i++)press(r,i,'ready')
 assert.equal(r.s.mode,'vote')
 for(let i=0;i<4;i++){press(r,i,'p'+culprit);press(r,i,method)}
 assert.equal(r.players[culprit].score,0)
 assert.equal(r.players.reduce((n,p)=>p.score+n,0),900)
})
test('signed trust contract transfers 100 to the betrayed player',()=>{
 const r=play('trust'),[a,b]=r.s.pair
 press(r,a,'sign');press(r,b,'sign');expire(r)
 press(r,a,0);press(r,a,1);press(r,b,1)
 assert.deepEqual(r.s.moves,[])
 press(r,3-a-b,1);assert.deepEqual(r.s.gain,[100,400])
})
test('island trading conserves goods and prevents overspending',()=>{
 const r=play('isles'),[a,b]=r.s.ports
 press(r,0,'o0');press(r,1,'t0');press(r,1,'t0')
 assert.equal(b.stock[0],3);assert.equal(a.stock[3],3);assert.equal(b.stock[3],1)
 press(r,1,'city');assert.equal(b.cities,0)
 press(r,1,'hut');assert.equal(b.huts,1)
})
test('bluff hides authors, merges duplicates and blocks self votes',()=>{
 const r=play('bluff')
 for(const [i,t] of ['خیالی','خیالی','دیگر'].entries())press(r,i,'send',t)
 assert.equal(r.s.items.length,3)
 const j=r.s.items.indexOf('خیالی')
 press(r,0,j);assert.equal(r.s.received,0)
 press(r,2,j);expire(r)
 assert.equal(r.players[0].score,50);assert.equal(r.players[1].score,50)
})
test('vault validates ownership and all five codes including Persian input',()=>{
 const r=play('vault')
 press(r,1,'send',r.logic.code);assert.equal(r.s.mode,'solve')
 press(r,0,'send','۰۰۰۰');assert.equal(r.s.penalty,15);E.step(r,3.1)
 for(let i=0;i<5;i++){
  const pin=r.logic.code.replace(/\d/g,d=>'۰۱۲۳۴۵۶۷۸۹'[d])
  press(r,r.s.lock,'send',pin);if(i<4)expire(r)
 }
 assert.ok(r.won);assert.equal(r.phase,'result');assert.equal(r.players[0].score,100)
})
test('court voting and change of power',()=>{
 const r=play('court'),{king,minister}=r.s
 press(r,minister,0);assert.equal(r.s.mode,'decree')
 press(r,king,0)
 for(let i=0;i<5;i++){press(r,i,0);press(r,i,minister)}
 assert.equal(r.s.bank,15)
 for(let i=0;i<5;i++)press(r,i,0)
 assert.equal(r.s.king,minister);assert.equal(r.s.minister,king)
})
test('only active guide and guesser can act and black hole ends play',()=>{
 const r=play('mosaic')
 press(r,1,'send','غلط');assert.equal(r.s.mode,'guide')
 press(r,0,'send','طبیعت');press(r,0,2)
 const bad=r.logic.key.indexOf(3)
 press(r,0,bad);assert.equal(r.phase,'play')
 press(r,r.s.guesser,bad);assert.equal(r.phase,'result')
 assert.equal(r.players[1].score,8)
})
test('market cash and share ownership cannot be fabricated',()=>{
 const r=play('market'),w=r.logic.wallets[0]
 press(r,0,'s0');assert.equal(w.cash,1000)
 press(r,0,'b0');assert.equal(w.cash,865)
 press(r,0,'s0');assert.equal(w.cash,1000)
 press(r,1,'p0');press(r,0,'p1');expire(r);assert.equal(w.cash,1015)
})
test('architect hidden blueprint, team control, solved structure and role rotation',()=>{
 const r=play('architect')
 const builder=r.s.builders[0]
 assert.equal(r.s.solution,undefined)
 press(r,1,'0');assert.equal(r.s.boards[0][0].h,0)
 for(const [j,q] of r.logic.target.entries()){
  press(r,builder,'c'+q.c)
  for(let k=0;k<q.h;k++)press(r,builder,j)
 }
 assert.ok(r.s.complete[0]);assert.equal(r.s.mode,'review');expire(r);assert.equal(r.s.builders[0],1)
 assert.equal(play('architect',4).s.coop,false)
})
test('architect phones receive only the assigned part of the blueprint',()=>{
 const r=play('architect',3)
 assert.equal(ui(r,0).plan,undefined)
 assert.deepEqual(Object.keys(ui(r,1).plan),['colors'])
 assert.deepEqual(Object.keys(ui(r,2).plan),['heights'])
 assert.deepEqual(ui(r,2).plan.heights,r.logic.target.map(q=>q.h))
 const both=ui(play('architect',2),1).plan
 assert.equal(both.colors.length,9)
 assert.equal(both.heights.length,9)
})
