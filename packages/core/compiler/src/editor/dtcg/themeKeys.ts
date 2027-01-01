import {archetypeColorPath} from '../keyColorReference'
import {signatures} from '../themeSteps'
import {semanticId} from './semanticInspection'
import {resolveNames} from './naming'
import {alias,type Registry,type SourceToken} from './types'
import type {ThemeBuilderConfig} from '../domain'

/** Normalize both ends through the active public inventory, before CSS flattening. */
function lookup(config:ThemeBuilderConfig,registry:Registry,onIdentity?:(path:string,id:string)=>void){
 const prefix=config.themeDefinition?.prefix??'alma'
 const {byName}=resolveNames(registry.tokens,{prefix})
 const byId=new Map(registry.tokens.map(t=>[t.metadata.id,t]))
 function find(path:string){
  if(typeof path!=='string'||!path)throw Error('Expected public token path')
  const name=path.startsWith(prefix+'.')?path:prefix+'.'+path
  const id=byName.get(name)??byName.get(name+'.$root')
  if(!id)throw Error('Unknown, retired or out-of-scope token '+path+'. Supply an explicit mapping from this revision.')
  const stable=semanticId(registry,id)
  const previous=config.themeIdentities?.[name]
  if(previous!==undefined&&previous!==stable)throw Error('Identity changed for '+name+'. Review an explicit mapping.')
  onIdentity?.(name,stable)
  return byId.get(id)!
 }
 return find
}

// An alpha binding is a Classic composition. Resolve it before deriving
// dependent paints so the original Foundation opacity edge is retained.
export function lowerCompositions(config:ThemeBuilderConfig,inventory:()=>Registry){
 const source=config.themeDefinition!
 let find:ReturnType<typeof lookup>|undefined
 for(const mode of ['light','dark'] as const){
  const values={...source.tokens,...source.modes?.[mode]?.tokens}
  for(const [path,value] of Object.entries(values)){
   if(typeof value!=='object'||!value||value.alpha===undefined)continue
   find??=lookup(config,inventory())
   const target=find(path).metadata.id
   const id=find(value.path).metadata.id
   const ref=id.startsWith('colors/roles/')?id.slice('colors/roles/'.length):id
   if(!archetypeColorPath(target)||(!archetypeColorPath(ref)&&ref===id))
    throw Error('Use a Classic color channel and role or channel source for '+path)
   const mappings=config.themes.revision!.relative??={}
   const row=mappings[target]??={}
   row[mode]={mode:'manual',ref,opacityRef:'opacity/'+value.alpha}
  }
 }
}

export function bindThemeKeys(config:ThemeBuilderConfig,registry:Registry,literal:(value:string)=>unknown,
 space:string,onIdentity?:(path:string,id:string)=>void){
 const source=config.themeDefinition
 if(!source)return
 for(const [scope,rule] of Object.entries({default:source,...source.modes})){
  for(const [channel,steps] of Object.entries(rule.statePattern??{})){
   for(const [kind,tuple] of Object.entries(steps)){
    const excluded=Object.entries(signatures).filter(([,order])=>order.length!==tuple.length).map(([key])=>key)
    if(!excluded.length)continue
    const id=[scope,'statePattern',channel,kind].join('.')
    registry.diagnostics.push({id,code:'pattern-exclusion',severity:'info',
     message:id+' excludes '+excluded.join(', ')+' because the state order differs.',
     correction:'Use an owner-specific tuple in its registered order.'})
   }
  }
 }
 if(!(source.tokens||source.modes?.light?.tokens||source.modes?.dark?.tokens))return
 const find=lookup(config,registry,onIdentity)
 const byId=new Map(registry.tokens.map(t=>[t.metadata.id,t]))
 for(const mode of [undefined,'light','dark'] as const){
  const map=mode?source.modes?.[mode]?.tokens:source.tokens
  const touched=new Set<SourceToken>()
  for(const [path,value] of Object.entries(map??{})){
   const target=find(path)
   if(touched.has(target))throw Error('Ambiguous token override '+path+'. Use one spelling.')
   touched.add(target)
   let next:unknown
   if(typeof value==='string'){
    if(target.type==='color')next=literal(value==='transparent'?'#00000000':value)
    else if(target.type==='dimension'&&/^\d+(\.\d+)?px$/.test(value))next={value:parseFloat(value),unit:'px'}
    else throw Error('Incompatible literal for '+path+' ('+target.type+')')
   }else{
    if(!value||Object.keys(value).some(k=>!['path','alpha'].includes(k)))throw Error('Invalid alias '+path)
    const from=find(value.path)
    if(target.type!==from.type||target.type!=='color'&&target.semanticType!==from.semanticType)
     throw Error('Incompatible '+path+' → '+value.path)
    const id=from.metadata.id
    if(value.alpha===undefined)next=alias(id)
    else{
     const alpha='opacity/'+value.alpha
     if(target.type!=='color'||!byId.has(alpha))throw Error('Invalid alpha for '+path+' · '+alpha)
     next={colorSpace:space==='oklch'?'oklch':'srgb',components:[0,1,2].map(i=>alias(id,['components',String(i)])),alpha:alias(alpha,[])}
    }
   }
   const variants=(target.variants??={}).appearance??={}
   for(const context of registry.axes.appearance.contexts){
    if(mode&&registry.appearanceContexts?.[context]?.colorMode!==mode)continue
    if(target.appearanceOnly&&!Object.hasOwn(variants,context))throw Error(path+' unavailable in '+context)
    variants[context]=next
    if(context===registry.axes.appearance.default)target.value=next
   }
  }
 }
}
