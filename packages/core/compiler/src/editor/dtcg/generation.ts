import type {TokenTypeId} from '@alma-tokens/core-tokens'
import type {ScaleInput} from '@alma-tokens/core-tokens/scale-contract'
import {EXTENSION,isObject,type Document} from './types'
import type {authoringIndex} from '../tokenProject'
import type {resolveAuthored} from './authored'

export interface GenerationRequest {
 id:string
 provider:string
 parent:string
 prefix:string
 mode:ScaleInput['mode']
 inputs:Record<string,string>
 parameters:ScaleInput['parameters']
 keep:boolean
}
export interface GenerationRecord extends GenerationRequest {
 pin:{adapterVersion:string;parameterVersion:number;upstream:string}
 snapshot:Record<string,unknown>
 outputs:{key:string;id:string;type:TokenTypeId;base:unknown;overridden?:true}[]
 detached:string[]
}
export function generationRecords(doc:Document):readonly GenerationRecord[]{
 const ext=doc.$extensions
 const data=isObject(ext)?ext[EXTENSION]:undefined
 if(!isObject(data)||data.generation===undefined)return []
 if(!Array.isArray(data.generation))throw Error('Invalid generation records')
 return data.generation
}
export function setGeneration(doc:Document,record:GenerationRecord){
 const ext=isObject(doc.$extensions)?doc.$extensions:{}
 const data=ext[EXTENSION]
 const rows=generationRecords(doc).slice()
 const at=rows.findIndex(item=>item.id===record.id)
 rows[at<0?rows.length:at]=record
 doc.$extensions={...ext,[EXTENSION]:{...isObject(data)?data:{},generation:rows}}
}
export function checkGeneration(doc:Document,index:ReturnType<typeof authoringIndex>,result:ReturnType<typeof resolveAuthored>){
 const records=generationRecords(doc)
 if(!records.length)return
 const instances=new Set<string>(),controlled=new Set<string>()
 const dependencies=new Map<string,Set<string>>()
 for(const record of records){
  const {id,inputs,pin,outputs,parent,detached}=record
  if(typeof id!=='string'||!id||instances.has(id)||!pin?.adapterVersion||!pin.upstream||
    !Number.isSafeInteger(pin.parameterVersion)||!record.provider||!record.prefix||
    typeof record.keep!=='boolean'||!['light','dark'].includes(record.mode)||
    !isObject(inputs)||!isObject(record.parameters)||!isObject(record.snapshot)||
    !Array.isArray(outputs)||!Array.isArray(detached)||new Set(detached).size!==detached.length)
   throw Error('Invalid generation record '+id)
  instances.add(id)
  if(!record.keep)continue
  if(typeof record.provider!=='string'||typeof record.prefix!=='string'||detached.some(k=>typeof k!=='string'))
   throw Error('Invalid generation contract '+id)
  if(!index.byId.has(parent))throw Error(id+' · Missing target group '+parent)
  const sources=Object.entries(inputs).map(([key,token])=>{
   const source=index.tokens.get(token)
   if(!source||!Object.hasOwn(record.snapshot,key))throw Error(id+' · Missing input '+key+' → '+token)
   return source.path
  })
  const keys=new Set(detached)
  for(const output of outputs){
   const item=index.tokens.get(output.id)
   if(!item||item.info.semanticType!==output.type||output.base===undefined||!output.key||typeof output.key!=='string'||output.overridden!==undefined&&output.overridden!==true)throw Error(id+' · Missing or incompatible output '+output.key)
   if(keys.has(output.key)||controlled.has(output.id))throw Error('Conflicting generation ownership '+output.key)
   keys.add(output.key)
   controlled.add(output.id)
   dependencies.set(item.path,new Set([...result.dependencies.get(item.path)??[],...sources]))
  }
 }
 const visited=new Set<string>(),active=new Set<string>()
 function visit(path:string){
  if(active.has(path))throw Error('Generation cycle · '+[...active,path].join(' → '))
  if(visited.has(path))return
  active.add(path)
  for(const next of dependencies.get(path)??result.dependencies.get(path)??[])visit(next)
  active.delete(path)
  visited.add(path)
 }
 for(const path of dependencies.keys())visit(path)
}
