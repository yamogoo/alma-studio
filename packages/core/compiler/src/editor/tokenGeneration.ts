import {moduleSettings,generateScale,nativeEntries,type HostModules,type TokenProvider} from '@alma-tokens/core-tokens/scale-contract'
import {tokenTypes,type TokenTypeId} from '@alma-tokens/core-tokens'
import {authoredConsumerLookup,resolveAuthored} from './dtcg/authored'
import {authoredCssValue} from './dtcg/authoredExport'
import {generationRecords,setGeneration,type GenerationRecord,type GenerationRequest} from './dtcg/generation'
import {stableJson} from './dtcg/graph'
import {finiteHexColor} from '../colorMaterialization'
import {nativeOklch} from './referenceColors'
import {authoringIndex,reviewTokens,validateTokenProject,type TokenCommand,type TokenProject} from './tokenProject'
export {generationRecords,type GenerationRecord,type GenerationRequest,type TokenProvider}

type Pin=GenerationRecord['pin']
type Output=GenerationRecord['outputs'][number]
export interface GenerationChange {
 key:string
 path:string
 status:'Added'|'Updated'|'Unchanged'|'Overridden'|'Detached'|'Removed'|'Conflict'
 previous?:unknown
 base?:unknown
 before?:unknown
 value?:unknown
 reason?:string
 consumers:string[]
}
export function installedGenerators(modules:HostModules){
 moduleSettings(modules)
 const providers:TokenProvider[]=[...modules.tokenProviders??[]]
 for(const provider of modules.colorScaleProviders??[]){
  providers.push({...provider,id:'color.'+provider.id,capability:'tokenProvider',
   generate({inputs,parameters,mode}){
    const colors=Object.fromEntries(Object.entries(inputs).map(([name,value])=>
     [name,authoredCssValue('color',value,undefined,'hex')]))
    const result=generateScale(provider,{inputs:colors,parameters,mode})
    return nativeEntries(result).map(({key,value})=>{
     if(!/^#[a-f0-9]{6}([a-f0-9]{2})?$/i.test(value))return {key,type:'color',value:nativeOklch(value)}
     const {r,g,b,a}=finiteHexColor(value)
     return {key,type:'color',value:{colorSpace:'srgb',components:[r,g,b],alpha:a}}
    })
   }})
 }
 if(new Set(providers.map(p=>p.id)).size!==providers.length)throw Error('Duplicate provider')
 return providers
}
function pin({adapterVersion,parameterVersion,upstream}:Pin):Pin{return {adapterVersion,parameterVersion,upstream}}
function bindings(p:TokenProject,request:GenerationRequest,provider?:TokenProvider){
 const {tokens}=authoringIndex(p)
 const {resolved}=resolveAuthored(p.authoredTokens)
 if(provider&&stableJson(Object.keys(request.inputs).sort())!==stableJson(Object.keys(provider.inputs).sort()))
  throw Error('Expected inputs '+Object.keys(provider.inputs).join(', '))
 return Object.fromEntries(Object.entries(request.inputs).map(([name,id])=>{
  const row=tokens.get(id)
  if(!row||provider&&provider.inputs[name]!==row.info.semanticType)throw Error('Missing or incompatible input '+name+' → '+id)
  return [name,resolved.get(row.path)!.$value]
 }))
}
export function generationStatus(p:TokenProject,record:GenerationRecord,modules:HostModules){
 const provider=installedGenerators(modules).find(item=>item.id===record.provider)
 const stale=record.keep&&stableJson(bindings(p,record))!==stableJson(record.snapshot)
 return {stale,available:!!provider,versionChanged:!!provider&&stableJson(pin(provider))!==stableJson(record.pin)}
}
function compute(provider:TokenProvider,request:GenerationRequest,inputs:Record<string,unknown>){
 if(!provider.modes.includes(request.mode))throw Error('Unsupported mode '+request.mode)
 const parameters:Record<string,number|number[]>={}
 for(const key of Object.keys(request.parameters))if(!Object.hasOwn(provider.parameters,key))throw Error('Unknown parameter '+key)
 for(const [name,spec] of Object.entries(provider.parameters)){
  const value=request.parameters[name]??spec.initial
  if(value===undefined)continue
  const members=Array.isArray(value)?value:[value]
  if((spec.type==='steps')!==Array.isArray(value)||!members.length||new Set(members).size!==members.length||
    members.some(n=>!Number.isFinite(n)||n<spec.min||n>spec.max||spec.type==='steps'&&!Number.isInteger(n)))
   throw Error(name+' · Expected '+spec.type+' within '+spec.min+'…'+spec.max)
  parameters[name]=value
 }
 const generated=provider.generate(structuredClone({inputs,parameters,mode:request.mode}))
 const keys=new Set<string>()
 for(const output of generated){
  if(!/^[a-z0-9-]+(\/[a-z0-9-]+)*$/i.test(output.key)||keys.has(output.key)||!Object.hasOwn(tokenTypes,output.type))
   throw Error('Unknown or repeated output '+output.key)
  keys.add(output.key)
 }
 return generated
}

export interface GenerationActions {
 detach?:readonly string[]
 reset?:readonly string[]
 upgrade?:boolean
}
export function reviewGeneration(p:TokenProject,modules:HostModules,request:GenerationRequest,actions:GenerationActions={}){
 const source=structuredClone(p)
 const {tokens,parents,byId}=authoringIndex(source)
 const previous=generationRecords(source.authoredTokens).find(r=>r.id===request.id)
 if(previous&&(!previous.keep||previous.provider!==request.provider||previous.parent!==request.parent||previous.prefix!==request.prefix))
  throw Error('Use a new instance or a separate move command')
 if(!byId.has(request.parent)||!request.prefix.trim()||!request.id)throw Error('Select a group, prefix and instance')
 const provider=installedGenerators(modules).find(item=>item.id===request.provider)
 if(!provider)throw Error('Restore provider '+request.provider+' '+(previous?.pin.adapterVersion??''))
 const version=pin(provider)
 if(previous&&!actions.upgrade&&stableJson(previous.pin)!==stableJson(version))throw Error('Review version change '+stableJson(version))
 const snapshot=bindings(source,request,provider)
 const results=compute(provider,request,snapshot)
 const old=new Map(previous?.outputs.map(item=>[item.key,item]))
 const detached=new Set(previous?.detached)
 const reset=new Set(actions.reset)
 for(const key of [...actions.detach??[],...reset])if(!old.has(key))throw Error('Unknown managed output '+key)
 for(const key of actions.detach??[]){
  if(reset.has(key))throw Error('Choose either Reset or Detach for '+key)
  detached.add(key)
 }
 const commands:TokenCommand[]=[]
 const changes:GenerationChange[]=[]
 const outputs:Output[]=[]
 const lookup=authoredConsumerLookup(source.authoredTokens)
 const occupied=new Set([...tokens.values()].map(t=>t.path))
 function change(key:string,prior?:Output,type?:TokenTypeId,base?:unknown){
  const id=prior?.id??request.id+'/'+key
  const token=prior?tokens.get(id):undefined
  const path=token?.path??request.prefix+'.'+key.replaceAll('/','.')
  const before=token?.row.$value
  const consumers=token?lookup(path):[]
  const row:GenerationChange={key,path,previous:prior?.base,base,before,value:before,consumers,status:'Unchanged'}
  changes.push(row)
  const overridden=prior&&(prior.overridden||stableJson(before)!==stableJson(prior.base))
  function conflict(reason:string){row.status='Conflict';row.reason=reason}
  if(detached.has(key)){row.status='Detached';return}
  if(!type){
   if(overridden||consumers.length||Object.keys(token?.info.modes??{}).length)
    return conflict('Detach to keep this step and its consumers')
   commands.push({action:'remove',id})
   row.status='Removed'
   row.value=undefined
   return
  }
  if(!prior&&(occupied.has(path)||tokens.has(id)||byId.has(id)))return conflict('Occupied output. Choose another prefix')
  if(prior&&prior.type!==type)return conflict('Incompatible output type')
  if(overridden&&!reset.has(key)){
   outputs.push({key,id,type,base,overridden:true})
   row.status='Overridden'
   return
  }
  outputs.push({key,id,type,base})
  row.value=base
  if(prior&&stableJson(before)===stableJson(base))return
  row.status=prior?'Updated':'Added'
  commands.push({action:'token',parent:parents.get(id)??request.parent,path,value:base,
   info:token?.info??{id,semanticType:type,layer:'primitive',label:key}})
 }
 for(const {key,type,value} of results){
  change(key,old.get(key),type,value)
  old.delete(key)
 }
 for(const [key,item] of old)change(key,item)
 const record:GenerationRecord={id:request.id,parent:request.parent,prefix:request.prefix,provider:request.provider,
  mode:request.mode,parameters:request.parameters,inputs:request.inputs,keep:request.keep,pin:version,
  snapshot,outputs,detached:[...detached]}
 const before=stableJson(p)
 const blocked=changes.some(row=>row.status==='Conflict')
 let next:TokenProject|undefined
 if(!blocked){
  setGeneration(source.authoredTokens,structuredClone(record))
  next=reviewTokens(source,commands).next
  if(!commands.length)validateTokenProject(next)
 }
 const after=next&&stableJson(next)
 // Keep the candidate private, so modifying a displayed row cannot change the commit.
 return {changes,blocked,changed:!!after&&before!==after,pin:pin(version),previous:previous?.pin,
  apply(current:TokenProject,host:HostModules){
   if(!next)throw Error('Resolve generation conflicts first')
   const installed=installedGenerators(host).find(item=>item.id===record.provider)
   if(!installed||stableJson(pin(installed))!==stableJson(record.pin)||before!==stableJson(current))
    throw Error('Stale generation plan · recalculate')
   validateTokenProject(next)
   return structuredClone(next)
  }}
}

/** Reset and Detach only need the committed snapshot, even on an offline host. */
export function reviewStoredStep(p:TokenProject,instance:string,key:string,action:'reset'|'detach'){
 const source=structuredClone(p)
 const record=generationRecords(source.authoredTokens).find(r=>r.id===instance)
 const step=record?.outputs.find(item=>item.key===key)
 if(!record?.keep||!step)throw Error('Unknown managed output '+key)
 const index=authoringIndex(source)
 const token=index.tokens.get(step.id)!
 const before=stableJson(p)
 const commands:TokenCommand[]=[]
 if(action==='detach'){
  record.outputs=record.outputs.filter(item=>item!==step)
  record.detached.push(key)
 }else{
  delete step.overridden
  commands.push({action:'token',parent:index.parents.get(step.id)!,path:token.path,info:token.info,value:step.base})
 }
 const next=reviewTokens(source,commands).next
 validateTokenProject(next)
 return {path:token.path,before:structuredClone(token.row.$value),base:structuredClone(step.base),
  changed:before!==stableJson(next),apply(current:TokenProject){
   if(stableJson(current)!==before)throw Error('Stale step review · recalculate')
   return structuredClone(next)
  }}
}
