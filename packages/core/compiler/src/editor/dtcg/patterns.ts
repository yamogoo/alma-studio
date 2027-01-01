import {compatibleReference,tokenTypes,type TokenTypeId as Kind} from '@alma-tokens/core-tokens'
import {slotKind,type RegisteredFunction,type Calculation} from '../functions'
import {EXTENSION,isObject,type Document} from './types'
import {flatten} from './graph'

export interface CalculationPattern {
 id:string
 name:string
 result:Kind
 parameters:{id:string;name:string;kind:Kind;default?:Calculation}[]
 body:Calculation
}
export function calculationPatterns(doc:Document):CalculationPattern[]{
 const ext=doc.$extensions
 const meta=isObject(ext)?ext[EXTENSION]:undefined
 const list=isObject(meta)?meta.patterns:undefined
 if(list===undefined)return []
 if(!Array.isArray(list))throw Error('Invalid pattern list')
 const ids=new Set<string>()
 for(const row of list){
  if(!row?.id||typeof row.id!=='string'||ids.has(row.id)||!row.name?.trim()||!Object.hasOwn(tokenTypes,row.result)||!Array.isArray(row.parameters))
   throw Error('Invalid or duplicate pattern '+row?.id)
  ids.add(row.id)
  const params=new Set<string>()
  for(const p of row.parameters){
   if(typeof p.id!=='string'||!p.id||params.has(p.id)||!p.name?.trim()||!Object.hasOwn(tokenTypes,p.kind))throw Error('Invalid parameter '+p.id)
   params.add(p.id)
  }
  replaceParameters(row.body,id=>{
   if(!params.has(id))throw Error('Unknown parameter '+id)
   return {parameter:id}
  })
 }
 return list
}
function replaceParameters(body:Calculation,read:(id:string)=>Calculation,depth=0):Calculation{
 if(depth>12)throw Error('Pattern depth limit')
 if(typeof body!=='object'||!body)return body
 if('pattern' in body)throw Error('Nested patterns are not supported')
 if('parameter' in body)return read(body.parameter)
 if('op' in body)return {...body,args:body.args.map(a=>typeof a==='string'?a:replaceParameters(a,read,depth+1))}
 return body
}
export function validatePatternSlots(pattern:CalculationPattern,operations:RegisteredFunction[]){
 const used=new Set<string>()
 function visit(node:Calculation,kind:Kind,at:string){
  if(!node||typeof node!=='object')return
  if('parameter' in node){
   const p=pattern.parameters.find(item=>item.id===node.parameter)
   if(!p||!compatibleReference({type:kind,owner:pattern.id},{type:p.kind,owner:pattern.id}))throw Error(at+' · Incompatible pattern parameter '+node.parameter)
   used.add(p.id)
  }else if('op' in node){
   const op=operations.find(fn=>fn.id===node.op&&fn.version===node.version)
   if(!op)return
   if(!op.supports(kind))throw Error(at+' · Cannot return '+kind)
   node.args.forEach((arg,i)=>{
    const param=op.parameters[i]
    if(!param)throw Error(at+' · Unexpected operand')
    if(typeof arg!=='string')visit(arg,slotKind(param,kind),at+'.'+param.id)
   })
  }
 }
 visit(pattern.body,pattern.result,pattern.name)
 for(const p of pattern.parameters)if(!used.has(p.id))throw Error(pattern.name+' · Unused parameter '+p.name)
}
export function expandCalculation(doc:Document,call:Record<string,unknown>,kind:Kind){
 if(!('pattern' in call))return call
 const def=calculationPatterns(doc).find(p=>p.id===call.pattern)
 const args=call.arguments
 if(!def||def.result!==kind||!isObject(args)||Object.keys(call).length!==2)throw Error('Missing or incompatible pattern '+call.pattern)
 if(Object.keys(args).some(key=>!def.parameters.some(p=>p.id===key)))throw Error('Unmapped arguments for '+def.name)
 return replaceParameters(def.body,id=>{
  const param=def.parameters.find(p=>p.id===id)!
  const value=Object.hasOwn(args,id)?args[id]:param.default
  if(value===undefined)throw Error('Missing pattern argument '+id)
  return value as Calculation
 })
}
export function copyCalculationPattern(pattern:CalculationPattern,id:string,name:string,allocate:()=>string){
 const map=new Map(pattern.parameters.map(p=>[p.id,allocate()]))
 return structuredClone({...pattern,id,name,parameters:pattern.parameters.map(p=>({...p,id:map.get(p.id)!})),
  body:replaceParameters(pattern.body,key=>({parameter:map.get(key)!}))})
}
export function patternConsumers(doc:Document,id:string){
 const uses:string[]=[]
 for(const [path,row] of flatten(doc)){
  const meta=row.$extensions?.[EXTENSION]
  const modes=isObject(meta)&&isObject(meta.modes)?meta.modes:{}
  for(const [scope,value] of Object.entries({...modes,'':row.$value}))
   if(isObject(value)&&value.pattern===id)uses.push(scope?path+' @ '+scope:path)
 }
 return uses
}
export function setCalculationPattern(doc:Document,id:string,pattern?:CalculationPattern){
 const next=structuredClone(doc)
 const list=calculationPatterns(next).filter(p=>p.id!==id)
 if(pattern){
  const original=calculationPatterns(next).find(p=>p.id===id)
  if(original&&patternConsumers(doc,id).length){
   for(const param of original.parameters)if(!pattern.parameters.some(p=>p.id===param.id&&p.kind===param.kind))
    throw Error('Map or detach existing parameter '+param.name+' before changing this rule')
  }
  if(pattern.id!==id)throw Error('Cannot change pattern identity')
  list.push(structuredClone(pattern))
 }else{
  const users=patternConsumers(doc,id)
  if(users.length)throw Error('Pattern still in use · '+users.join(', '))
 }
 const ext=isObject(next.$extensions)?next.$extensions:{}
 const data=ext[EXTENSION]
 next.$extensions={...ext,[EXTENSION]:{...isObject(data)?data:{},patterns:list}}
 calculationPatterns(next)
 return next
}
