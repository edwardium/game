'use strict'
const {randomInt}=require('node:crypto')
function shuffle(items){
 const out=items.slice()
 for(let n=out.length;n>1;n--){
  const j=randomInt(n)
  ;[out[n-1],out[j]]=[out[j],out[n-1]]
 }
 return out
}
const pick=a=>a[randomInt(a.length)]
const options=(a,prefix='')=>a.map((v,i)=>[prefix+i,v])
function stage(r,mode,seconds,title){
 Object.assign(r.s,{mode,until:r.t+seconds,turn:(r.s.turn||0)+1,title})
}
function panel(title,lines=[],buttons=[],input=null,grid=2){
 return {title,lines,buttons,input,grid}
}
function normalize(v){
 return v.trim().replace(/ي/g,'ی').replace(/ك/g,'ک').replace(/[۰-۹]/g,c=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(c))
 .replace(/[٠-٩]/g,c=>'٠١٢٣٤٥٦٧٨٩'.indexOf(c)).replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/g,'').trim()
}
// Only s and player scores are public. Hidden inputs and keys stay in r.logic.
// Commands refer to a particular round and turn, including across a reconnect.
function game(def){
 const phone=(r,p)=>def.phone(r,p.id)
 return {
  init(r){r.logic={};r.s={turn:0,round:1};def.init(r)},
  phone,
  act(r,p,k,v){
   if(k!=='think'||!v||v.round!==r.round||v.turn!==r.s.turn)return
   const ui=phone(r,p)
   const key=v.key
   if(typeof key!=='string'||!ui.buttons.some(([id])=>String(id)===key))return
   let text=''
   if(key==='send'){
    if(!ui.input||typeof v.text!=='string')return
    text=normalize(v.text)
    if(!text||text.length>ui.input.max)return
   }
   def.press(r,p.id,key,text)
  },
  step(r){def.step?.(r);if(!r.done&&r.t>=r.s.until)def.next(r)},
  sample(r,i){def.sample?.(r,i)}
 }
}
function majority(values){
 const counts=new Map()
 for(const n of values)if(n!=null)counts.set(n,(counts.get(n)||0)+1)
 const order=[...counts].sort((a,b)=>b[1]-a[1])
 return order.length&&order[0][1]!==order[1]?.[1]?order[0][0]:null
}
module.exports={game,stage,options,panel,randomInt,shuffle,pick,majority}
