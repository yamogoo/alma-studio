import {tokenTypes,validTokenValue,type TokenTypeId as Kind} from '@alma-tokens/core-tokens'
import {arithmetic,validateLibraries,type FunctionSpec,type FunctionParameter,type FunctionLibrary} from '@alma-tokens/core-tokens/scale-contract'
import {shiftHctTone} from '@alma-tokens/colors/tone'
import Color from 'colorjs.io'
import {isObject} from './dtcg/types'
export type {FunctionLibrary,Calculation,CalculationSource} from '@alma-tokens/core-tokens/scale-contract'

type ColorValue={colorSpace:string;components:[number,number,number];alpha?:number}
const black={colorSpace:'srgb',components:[0,0,0],alpha:.6}
const example=(args:unknown[],expected:unknown,invalid:unknown[])=>({args,expected,invalid})
const same=(id:string):FunctionParameter=>({id,kind:'same'})
const color=(id:string):FunctionParameter=>({id,kind:'color'})
const factor=(id:string):FunctionParameter=>({id,kind:'number',range:[0,1]})
type Operation=FunctionSpec & {
 css?:string
 evaluate:(args:readonly unknown[],tone:(value:{requested:number;achieved:number})=>void)=>unknown
}
function numeric(op:keyof typeof arithmetic,ru:string,css:string,parameters:FunctionParameter[],args:unknown[],result:number,invalid:unknown[]=[1,false]):Operation{
 return {id:'alma.'+op,version:1,label:{en:op,ru},aliases:[css],result:'numeric',parameters:[same('value'),...parameters],
  description:{en:op+' · preserve the input unit, convert time to ms',ru:ru+' · сохранить единицу, время привести к мс'},
  css,example:example(args,result,invalid),
  evaluate:args=>{
   const unit=isObject(args[0])?args[0].unit:undefined
   const values=args.map(a=>{
    if(!isObject(a))return a
    if(a.unit!==unit)throw Error('Incompatible units '+a.unit+' and '+unit)
    return a.value
   })
   const [a,b,c]=values as [number,number,unknown]
   const n=op==='roundToStep'?arithmetic[op](a,b,c as string):op==='clamp'?arithmetic[op](a,b,c as number):arithmetic[op](a,b)
   if(!Number.isFinite(n))throw Error('Non-finite result')
   return unit?{unit,value:n}:n
  }}
}
function chromatic(op:string,ru:string,parameters:FunctionParameter[],doc:FunctionSpec['example'],evaluate:Operation['evaluate']):Operation{
 return {id:'alma.'+op,version:1,label:{en:op,ru},aliases:['alpha','tone','mix'].filter(a=>op.toLowerCase().includes(a)),
  description:{en:op+' · '+(op==='mix'?'premultiplied linear sRGB, weight of second color':op==='shiftTone'?'HCT tone points':'preserve color space and channels'),
   ru:ru+' · '+(op==='mix'?'линейный sRGB, вес второго цвета':op==='shiftTone'?'пункты тона HCT':'сохранить пространство и каналы')},
  result:'color',parameters:[color('source'),...parameters],example:doc,evaluate}
}
function linear(value:ColorValue){
 if(!value.components.every(Number.isFinite)||value.colorSpace!=='srgb'||value.components.some(c=>c<0||c>1))
  throw Error('Expected explicit in-gamut sRGB components')
 return new Color('srgb',value.components).to('srgb-linear').coords
}
const builtins:Operation[]=[
 numeric('add','Сложить','+',[same('addend')],[10,2],12),
 numeric('subtract','Вычесть','-',[same('subtrahend')],[10,2],8),
 numeric('multiply','Умножить','*',[{id:'factor',kind:'number'}],[10,2],20),
 numeric('divide','Разделить','/',[{id:'divisor',kind:'number',nonzero:true}],[10,2],5,[10,0]),
 numeric('min','Минимум','min',[same('other')],[10,2],2),
 numeric('max','Максимум','max',[same('other')],[10,2],10),
 numeric('clamp','Ограничить','clamp',[same('lower'),same('upper')],[10,0,4],4,[10,4,0]),
 numeric('roundToStep','Округлить к шагу','round',[{...same('step'),positive:true},{id:'mode',kind:'rounding',default:'nearest'}],[-2,4],-4,[1,0]),
 chromatic('setAlpha','Задать прозрачность',[factor('alpha')],example([black,.8],{...black,alpha:.8},[black,-1]),
  ([c,n])=>({...c as ColorValue,alpha:n})),
 chromatic('multiplyAlpha','Умножить альфа-канал',[factor('factor')],example([black,.8],{...black,alpha:.48},[black,2]),
  ([c,n])=>({...c as ColorValue,alpha:((c as ColorValue).alpha??1)*Number(n)})),
 chromatic('shiftTone','Сдвинуть тон',[{id:'points',kind:'number'}],example([black,0],black,[black,-1]),([c,n],tone)=>{
  const value=c as ColorValue
  linear(value)
  const {components,requested,achieved}=shiftHctTone(value.components,Number(n))
  tone({requested,achieved})
  return n===0?value:{colorSpace:'srgb',components,alpha:value.alpha??1}
 }),
 chromatic('mix','Смешать',[color('other'),factor('weight')],example([black,black,0],black,[black,black,1.2]),([first,second,weight])=>{
  const a=first as ColorValue,b=second as ColorValue,t=Number(weight)
  const x=linear(a),y=linear(b)
  if(t===0||t===1)return t?b:a
  const left=(a.alpha??1)*(1-t),right=(b.alpha??1)*t,alpha=left+right
  const rgb=x.map((v,i)=>alpha?(v*left+y[i]*right)/alpha:0) as ColorValue['components']
  return {colorSpace:'srgb',components:new Color('srgb-linear',rgb).to('srgb').coords,alpha}
 })
]
export function functionRegistry(libraries:readonly FunctionLibrary[]=[]){
 validateLibraries(libraries)
 const operations:Operation[]=[...builtins,...libraries.flatMap(lib=>lib.functions.map(fn=>({...fn,css:undefined})))]
 return operations.map(fn=>({...fn,owner:fn.id.split('.')[0],anchor:'#function-'+fn.id,category:fn.result==='numeric'?'math':fn.result,
  supports:(kind:Kind)=>fn.result==='numeric'?['dimension','duration','number'].includes(tokenTypes[kind].valueType):fn.result===kind}))
}
export type RegisteredFunction=ReturnType<typeof functionRegistry>[number]
export type FunctionStep={at:string;kind:Kind;value:unknown;source?:string;parts?:string[];op?:string;args?:FunctionStep[];tone?:{requested:number;achieved:number}}
export function slotKind(p:FunctionParameter,kind:Kind){
 return p.kind==='same'?kind:p.kind==='color'?'color':'number'
}
export function isCalculation(value:unknown):value is Record<string,unknown>{
 return isObject(value)&&['op','token','parameter','pattern'].some(key=>Object.hasOwn(value,key))
}
export function evaluateCalculation(root:unknown,type:Kind,location:string,operations:RegisteredFunction[],
 reference:(id:string,kind:Kind,parts:string[],at:string)=>{value:unknown;source:string}){
 let count=0
 function read(node:unknown,kind:Kind,at:string,depth:number):FunctionStep{
  if(depth>12||++count>63)throw Error(at+' · Expression limit')
  let value=node,source:string|undefined,parts:string[]|undefined,args:FunctionStep[]|undefined,op:string|undefined,tone:FunctionStep['tone']
  if(isObject(node)&&typeof node.token==='string'){
   if(Object.keys(node).some(k=>!['token','parts'].includes(k))||node.parts!==undefined&&(!Array.isArray(node.parts)||!node.parts.every(s=>typeof s==='string')))throw Error(at+' · Invalid reference')
   parts=(node.parts??[]) as string[]
   const input=reference(node.token,kind,parts,at)
   value=input.value
   source=input.source
  }else if(isCalculation(node)){
   const fn=operations.find(f=>f.id===node.op)
   if(!fn||fn.version!==node.version)throw Error(at+' · Missing function '+node.op+'@'+node.version)
   if(!fn.supports(kind))throw Error(at+' · '+fn.id+' cannot return '+kind)
   const list=node.args
   if(Object.keys(node).length!==3||!Array.isArray(list)||list.length>fn.parameters.length)throw Error(at+' · Invalid call '+fn.id)
   op=fn.id
   args=fn.parameters.map((p,i)=>{
    const path=at+'.'+fn.id+'.'+p.id
    const item=i<list.length?list[i]:p.default
    if(item===undefined)throw Error(path+' · Missing argument')
    if(p.kind==='rounding'){
     if(item!=='nearest'&&item!=='ceil'&&item!=='floor')throw Error(path+' · Invalid rounding mode')
     return {at:path,value:item,kind:'text'}
    }
    const arg=read(item,slotKind(p,kind),path,depth+1)
    const n=Number(isObject(arg.value)?arg.value.value:arg.value)
    if(p.range&&(n<p.range[0]||n>p.range[1])||p.positive&&!(n>0)||p.nonzero&&n===0)
     throw Error(path+' · '+(p.nonzero?'Division by zero':p.positive?'Expected positive step':'Outside '+p.range))
    return arg
   })
   try{value=fn.evaluate(structuredClone(args.map(a=>a.value)),v=>{tone=v})}
   catch(error){throw Error(at+'.'+op+' · '+String(error))}
  }
  const wire=tokenTypes[kind].valueType
  if(!['number','color','dimension','duration'].includes(wire)||
    !(wire==='duration'&&depth>0?isObject(value)&&Object.keys(value).length===2&&Number.isFinite(value.value)&&['ms','s'].includes(String(value.unit)):validTokenValue(wire as Kind,value)))
   throw Error(at+' · Expected '+kind)
  if(isObject(value)&&value.unit==='s')value={unit:'ms',value:Number(value.value)*1000}
  if(isObject(value)&&value.unit&&!Number.isFinite(value.value))throw Error(at+' · Non-finite value')
  return {at,kind,value,source,parts,op,args,tone}
 }
 return read(root,type,location,0)
}
