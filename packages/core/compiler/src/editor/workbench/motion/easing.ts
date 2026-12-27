import {cubicBezier,circIn,circOut,circInOut,backIn,backOut,backInOut,easeIn,easeOut,easeInOut,anticipate,steps,mirrorEasing,reverseEasing,noop} from 'motion-utils'
const named={linear:noop,circIn,circOut,circInOut,backIn,backOut,backInOut,easeIn,easeOut,easeInOut,anticipate}
export type Easing=string|[number,number,number,number]|{steps:number;direction:'start'|'end'}|{derive:'mirror'|'reverse';ref:string}
export type Easings=Record<string,Easing>
export const easingNames=Object.keys(named)
export const systemEasing:Easings={
 'motion/easing/standard':[.4,0,.2,1],'motion/easing/enter':[0,0,.2,1],'motion/easing/exit':[.4,0,1,1],
 'motion/easing/symmetric':[.45,0,.55,1],'motion/easing/linear':'linear'
}
type Fn=(v:number)=>number
const compiled=new Map<string,Fn>()
const samples=new WeakMap<Fn,Map<number,readonly number[]>>()
export function easing(value:Easing,tokens:Easings={},seen=new Set<string>()):Fn{
 if(typeof value==='string'){
   if(Object.hasOwn(named,value))return named[value as keyof typeof named]
   if(seen.has(value))throw Error('Circular easing '+value)
   seen.add(value)
   const source=Object.hasOwn(tokens,value)?tokens:systemEasing
   if(!Object.hasOwn(source,value))throw Error('Unknown easing '+value)
   return easing(source[value],tokens,seen)
 }
 if(!value||typeof value!=='object')throw Error('Invalid easing')
 const key=JSON.stringify(value)
 if(compiled.size>=512)compiled.clear()
 if('derive'in value){
   const base=easing(value.ref,tokens,seen)
   if(!['reverse','mirror'].includes(value.derive))throw Error('Invalid derived easing')
   let variants=derived.get(base)
   if(!variants)derived.set(base,variants={})
   return variants[value.derive]??=(value.derive==='mirror'?mirrorEasing:reverseEasing)(base)
 }
 let fn=compiled.get(key)
 if(fn)return fn
 if(Array.isArray(value)){
   if(value.length!==4||!value.every((n,i)=>Number.isFinite(n)&&(i%2?Math.abs(n)<=10:n>=0&&n<=1)))throw Error('Invalid cubic Bézier')
   fn=cubicBezier(...value)
 }else{
   if(!Number.isInteger(value.steps)||value.steps<1||value.steps>1000||!['start','end'].includes(value.direction))throw Error('Invalid steps')
   fn=steps(value.steps,value.direction)
 }
 compiled.set(key,fn)
 return fn
}
const derived=new WeakMap<Fn,Partial<Record<'mirror'|'reverse',Fn>>>()
export function sampleEasing(value:Easing,tokens:Easings={},count=100){
 if(!Number.isInteger(count)||count<1||count>2048)throw Error('Invalid sample count')
 const fn=easing(value,tokens)
 let cache=samples.get(fn)
 if(!cache)samples.set(fn,cache=new Map())
 if(!cache.has(count))cache.set(count,Object.freeze(Array.from({length:count+1},(_,i)=>fn(i/count))))
 return cache.get(count)!
}
export function easingTokens(tokens:Easings){
 return Object.fromEntries(Object.entries({...systemEasing,...tokens}).map(([id,value])=>{
   easing(value,tokens)
   return [id,Array.isArray(value)?{$type:'cubicBezier',$value:value}:{$extensions:{'org.alma.motion':{easing:value}}}]
 }))
}
