/** Data only. Library callbacks belong to the trusted host, never to a project. */
export type FunctionDomain='numeric'|'number'|'color'|'same'|'rounding'
export interface FunctionParameter {
 id:string
 kind:FunctionDomain
 range?:readonly [number,number]
 default?:number|string
 positive?:boolean
 nonzero?:boolean
}
export interface FunctionSpec {
 id:string
 version:number
 label:{en:string;ru:string}
 description:{en:string;ru:string}
 aliases:readonly string[]
 parameters:readonly FunctionParameter[]
 result:'numeric'|'number'|'color'
 example:{args:readonly unknown[];expected:unknown;invalid:readonly unknown[]}
}
export interface FunctionLibrary {
 id:string
 version:number
 functions:readonly (FunctionSpec & {evaluate:(args:readonly unknown[])=>unknown})[]
}
export type Calculation=number|{unit:'px'|'rem'|'s'|'ms';value:number}|
 {colorSpace:string;components:readonly (number|string)[];alpha?:number}|
 {token:string;parts?:readonly string[]}|{parameter:string}|
 {op:string;version:number;args:readonly (Calculation|'nearest'|'floor'|'ceil')[]}
export type CalculationSource=Calculation|{pattern:string;arguments:Record<string,Calculation>}

const namespace=/^[a-zA-Z][\w-]*$/
export function validateLibraries(libraries:readonly FunctionLibrary[]){
 if(!Array.isArray(libraries))throw Error('Expected modules.functions array')
 const ids=new Set(['alma'])
 for(const lib of libraries){
  if(!lib||!namespace.test(lib.id)||ids.has(lib.id)||!Number.isSafeInteger(lib.version)||lib.version<1||
    !Array.isArray(lib.functions)||!lib.functions.length)throw Error('Duplicate or invalid function library '+lib?.id)
  ids.add(lib.id)
  for(const fn of lib.functions){
   if(!fn||!fn.id.startsWith(lib.id+'.')||!namespace.test(fn.id.slice(lib.id.length+1))||ids.has(fn.id)||
     fn.version!==lib.version||typeof fn.evaluate!=='function'||!fn.label?.en||!fn.label.ru||!fn.description?.en||
     !fn.description.ru||!Array.isArray(fn.aliases)||!Array.isArray(fn.parameters)||!fn.parameters.length||
     !['number','color','numeric'].includes(fn.result)||!Array.isArray(fn.example?.args)||
     !Array.isArray(fn.example.invalid)||fn.example.expected===undefined)throw Error('Duplicate or invalid function '+fn?.id)
   ids.add(fn.id)
   const params=new Set<string>()
   let optional=false
   for(const p of fn.parameters){
    if(!namespace.test(p.id)||params.has(p.id)||!['same','number','color','rounding'].includes(p.kind)||
      optional&&p.default===undefined||p.range&&(!p.range.every(Number.isFinite)||p.range.length!==2||p.range[0]>p.range[1]))
      throw Error('Invalid parameter '+fn.id+'.'+p.id)
    params.add(p.id)
    optional=p.default!==undefined
   }
  }
 }
}

export const arithmetic={
 add:(x:number,y:number)=>x+y,
 subtract:(x:number,y:number)=>x-y,
 multiply:(x:number,y:number)=>x*y,
 divide:(x:number,y:number)=>{
  if(y===0)throw Error('Geometry division by zero')
  return x/y
 },
 min:(x:number,y:number)=>Math.min(x,y),
 max:(x:number,y:number)=>Math.max(x,y),
 clamp:(x:number,lower:number,upper:number)=>{
  if(lower>upper)throw Error('Reversed clamp bounds')
  return Math.max(lower,Math.min(x,upper))
 },
 roundToStep:(x:number,step:number,mode='nearest')=>{
  if(!(step>0))throw Error('Expected positive step')
  const q=x/step
  if(!['nearest','floor','ceil'].includes(mode))throw Error('Invalid rounding mode')
  return (mode==='floor'?Math.floor(q):mode==='ceil'?Math.ceil(q):Math.sign(q)*Math.round(Math.abs(q)))*step
 }
}
