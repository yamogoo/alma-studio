import type {ScaleParameter,ScaleMode} from './colorScaleProvider.js'
import type {TokenTypeId} from './typeRegistry.js'

/** Host implementations never travel with the generated document. */
export interface TokenProvider {
 readonly capability:'tokenProvider'
 readonly id:string
 readonly label:string
 readonly adapterVersion:string
 readonly parameterVersion:number
 readonly upstream:string
 readonly inputs:Readonly<Record<string,TokenTypeId>>
 readonly parameters:Readonly<Record<string,ScaleParameter & {initial?:number|number[]}>>
 readonly modes:readonly ScaleMode[]
 generate(request:{
  inputs:Readonly<Record<string,unknown>>
  parameters:Readonly<Record<string,number|number[]>>
  mode:ScaleMode
 }):readonly {key:string;type:TokenTypeId;value:unknown}[]
}
export function validateTokenProviders(providers:readonly TokenProvider[]){
 if(!Array.isArray(providers))throw Error('Expected modules.tokenProviders to be a list')
 const ids=new Set<string>()
 const valid=(key:string)=>/^[a-zA-Z][a-zA-Z0-9-]*$/.test(key)&&!(key in Object.prototype)
 for(const item of providers){
  if(!item||item.capability!=='tokenProvider'||typeof item.id!=='string'||!item.id.includes('.')||
   !item.id.split('.').every(valid)||ids.has(item.id)||!item.label||!item.adapterVersion||!item.upstream||
   !Number.isSafeInteger(item.parameterVersion)||item.parameterVersion<1||typeof item.generate!=='function'||
   !Array.isArray(item.modes)||!item.modes.length||item.modes.some((m:string)=>!['light','dark'].includes(m))||
   !Object.keys(item.inputs).every(valid))throw Error('Invalid or duplicate token provider '+item?.id)
  ids.add(item.id)
  for(const [key,p] of Object.entries(item.parameters as TokenProvider['parameters'])){
   if(!valid(key)||!['steps','number'].includes(p.type)||!Number.isFinite(p.min)||!Number.isFinite(p.max)||p.min>p.max)
    throw Error('Invalid parameter '+key)
  }
 }
}
