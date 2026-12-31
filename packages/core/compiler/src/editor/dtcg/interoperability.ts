import {compatibleReference, dtcgMapping, tokenTypes, validTokenValue, type TokenTypeId} from '@alma-tokens/core-tokens'
import {resolvePackage, type PreparedPackage, type PackageSource} from './package'
import {flatten, resolveGraph} from './graph'
import {assertValid, expandGroups, validateDocument} from './validator'
import {isDerived,recipeLength} from '../recipeLength'
import {identityOf,semanticId,selector,filterSchema,page,inspectRelations,selectedContext} from './semanticInspection'
import {documentRelations} from '../recipeRelations'
import {dependencyIndex} from './tokenClosure'
import {ownedType} from './typeOwnership'
import {EXTENSION, fail, isObject, type Document, type Registry, type SourceToken} from './types'

const manifestKey = 'org.alma.interoperability'
const semantic = (t:SourceToken) => t.semanticType ?? ownedType(t.metadata,t.type)
const ids = Object.keys(tokenTypes) as TokenTypeId[]

function resources(registry:Registry,source?:PackageSource) {
 const materials=registry.surfaceMaterials
 return {
  assetReference:source?.assets.map(asset=>asset.id)??[],
  shapeReference:Object.keys(registry.shapes?.definitions??{}),
  effectReference:Object.keys(registry.effects?.library??{}),
  materialReference:[...new Set([materials,materials?.modes?.light,materials?.modes?.dark]
   .flatMap(layer=>Object.keys(layer?.materials??{})))].sort()
 }
}

/** Opt-in metadata. Native documents and historical package bytes are unaffected. */
export function extendedDocument(model:PreparedPackage,context:Record<string,string>,source?:PackageSource){
 const document=resolvePackage(model,context)
 const tokens=flatten(document),values=resolveGraph(document)
 for(const t of model.tokens){
  const token=tokens.get(model.names.byId.get(t.metadata.id)!)!
  const meta=token.$extensions?.[EXTENSION]
  if(!isObject(meta))throw Error('Missing source identity')
  const type=semantic(t)
  const resolved=values.get(model.names.byId.get(t.metadata.id)!)!.$value
  if(dtcgMapping(type,resolved)!==token.$type||!validTokenValue(type,resolved))
   fail('unsupported-semantic-value',t.metadata.id,'Cannot export '+type+' as '+token.$type+'.','Use the owning resource manifest or repair the typed value.')
  meta.semanticType=type
  const identity=identityOf(model,t)
  meta.canonicalId=identity.canonicalId
  const binding=model.registry.inspection?.bindings?.[context.appearance??model.registry.axes.appearance?.default]?.[t.metadata.id]
  if(binding)meta.binding=binding
  if(identity.lifecycle)meta.lifecycle=identity.lifecycle
 }
 document.$extensions={...isObject(document.$extensions)?document.$extensions:{},[manifestKey]:{
  version:1,core:model.registry.coreVersion,profile:model.registry.profile,...model.registry.target&&{target:model.registry.target},
  context:Object.fromEntries(Object.entries(model.registry.axes).map(([axis,s])=>[axis,context[axis]??s.default])),
  ...model.componentRecipes&&{relations:{version:1,rows:documentRelations(model.componentRecipes)}},
  resources:resources(model.registry,source),source
 }}
 assertValid(validateDocument(document))
 return document
}

/** Stage the original structure for lossless re-export. A mapped row is never a write grant. */
export function stageDocument(document:Document,registry:Registry,source?:PackageSource){
 assertValid(validateDocument(document))
 const expanded=expandGroups(document),resolved=resolveGraph(expanded)
 const byId=new Map(registry.tokens.map(t=>[t.metadata.id,t]))
 const manifest=isObject(document.$extensions)?document.$extensions[manifestKey]:undefined
 const issues:string[]=[]
 const compatible=manifest===undefined||isObject(manifest)&&manifest.version===1&&manifest.core===registry.coreVersion&&
  isObject(manifest.profile)&&manifest.profile.id===registry.profile.id&&manifest.profile.version===registry.profile.version
 if(!compatible)issues.push('Different Core revision or Foundation Profile. Map the document explicitly.')
 if(isObject(manifest)){
  const available=resources(registry,source)
  if(!isObject(manifest.resources))issues.push('Invalid resource manifest')
  else for(const [key,refs] of Object.entries(manifest.resources)){
   if(!Object.hasOwn(available,key)||!Array.isArray(refs)){issues.push('Unsupported resource list '+key);continue}
   const allowed=new Set(available[key as keyof typeof available])
   for(const ref of refs)if(typeof ref!=='string'||!allowed.has(ref))issues.push('Unavailable '+key+' · '+String(ref))
  }
 }
 const repeated=new Set<string>(),seen=new Set<string>()
 for(const t of resolved.values()){
  const meta=t.$extensions?.[EXTENSION]
  if(isObject(meta)&&typeof meta.id==='string'){
   if(seen.has(meta.id))repeated.add(meta.id)
   seen.add(meta.id)
  }
 }
 const rows=Array.from(flatten(expanded),([path,token])=>{
  const value=resolved.get(path)!
  const row={path,type:value.$type,authored:token.$value,resolved:value.$value}
  const meta=token.$extensions?.[EXTENSION]
  if(compatible&&isObject(meta)&&typeof meta.id==='string'&&!repeated.has(meta.id)){
   const t=byId.get(meta.id)
   const channel=registry.channels?.[meta.id]
   const saved=token.$extensions?.['org.alma.channel']
   const matches=meta.canonicalId!==undefined?meta.canonicalId===semanticId(registry,meta.id):
    channel?isObject(saved)&&saved.id===channel.id:!saved
   if(t&&matches&&t.metadata.owner===meta.owner&&t.metadata.sourcePath===meta.sourcePath&&t.type===value.$type){
    const type=semantic(t)
    if((meta.semanticType===undefined||type===meta.semanticType)&&dtcgMapping(type,value.$value)===value.$type&&validTokenValue(type,value.$value))
     return {...row,mapping:{id:t.metadata.id,owner:t.metadata.owner,semanticType:type}}
   }
  }
  issues.push('Explicit mapping required · '+path)
  return {...row,mapping:undefined}
 })
 return {document,rows,issues}
}

export function typeCatalog(){
 return ids.map(id=>{
  const descriptor=tokenTypes[id]
  const units=id==='lineHeight'||descriptor.valueType==='dimension'?['px','rem']:descriptor.valueType==='duration'?['s','ms']:[]
  const references=ids.filter(type=>compatibleReference({type:id,owner:''},{type,owner:''}))
  return {id,...structuredClone(descriptor),units,references,dtcg:dtcgMapping(id)??descriptor.policy,
   resourceRegistry:descriptor.valueType==='resource'?id:undefined}
 })
}

/** Portable MCP tool contract. Hosts supply one authorized, already filtered package snapshot. */
export const tokenQueryTool={
 name:'alma_token_query',description:'Read the canonical type catalog or inspect a selected token by stable ID, including graph edges. No writes.',
 annotations:{readOnlyHint:true,destructiveHint:false,openWorldHint:false},
 inputSchema:{type:'object',additionalProperties:false,properties:{id:{type:'string',minLength:1},canonicalId:{type:'string',minLength:1},path:{type:'string',minLength:1},filter:filterSchema},maxProperties:1}
} as const

export function tokenQuery(model:PreparedPackage,context:Record<string,string>={}){
 const byId=new Map(model.tokens.map(t=>[t.metadata.id,t]))
 const graph=dependencyIndex(model.tokens,undefined,documentRelations(model.componentRecipes))
 let values:ReturnType<typeof resolveGraph>|undefined
 let authored:ReturnType<typeof flatten>|undefined
 const selected=selectedContext(model,context)
 const identities=new Map<string,string>()
 for(const id of byId.keys()){
   const key=semanticId(model.registry,id)
   if(identities.has(key))throw Error('Ambiguous semantic identity · '+key)
   identities.set(key,id)
 }
 function lookup(key:unknown){
  if(typeof key!=='string'||!byId.has(key))throw Error('Unknown token in the selected scope')
  return byId.get(key)!
 }
 function inspect(token:SourceToken){
  if(!values){
   const doc=resolvePackage(model,context)
   authored=flatten(doc)
   values=resolveGraph(doc)
  }
  const identity=identityOf(model,token)
  const {id,path}=identity
  const dependencies=(graph.forward.get(id)??[]).filter(key=>byId.has(key))
  const dependents=[...graph.reverse.get(id)??[]].filter(key=>byId.has(key)).sort()
  const canonical=(key:string)=>semanticId(model.registry,key)
  const relative=token.extensions?.['org.alma.relative']
  const mode=model.registry.appearanceContexts?.[selected.appearance]?.colorMode??selected.appearance
  const rule=isObject(relative)&&Object.hasOwn(relative,mode)?relative[mode]:undefined
  const local=model.registry.inspection?.bindings?.[selected.appearance]?.[id]
  const source=model.registry.inspection?.platform?.provenance[id.replaceAll('/','.')+'.'+selected.density]
  const provenance={context:selected,local,platformSource:source,
    origin:local?.local?'override':rule?'rule':local||selected.appearance!==mode?'inherited':'definition',layer:identity.layer,owner:identity.owner,source:token.metadata.provenance,
    rule,derivedFrom:token.extensions?.['org.alma.derivedFrom'],
    dependencies:dependencies.map(canonical),dependents:dependents.map(canonical)}
  return {...identity,metadata:token.metadata,valueType:token.type,provenance,
   authored:authored!.get(path)!.$value,resolved:values.get(path)!.$value,
   relations:[...graph.consumers?.get(id)??[]].map(key=>graph.relations!.get(key)!),
   dependencies,dependents}
 }
 return (input:unknown)=>{
  if(!isObject(input)||Object.keys(input).length>1)throw Error('Invalid read-only token query')
  if(!Object.keys(input).length)return structuredClone({types:typeCatalog(),profile:model.registry.profile,...model.registry.target&&{target:model.registry.target},ids:[...byId.keys()]})
  if(Object.hasOwn(input,'filter')){
    const q=selector(input.filter)
    if(q.source)lookup(q.source)
    const context=selected
    if(q.kind==='relations'){
      const result=page(inspectRelations(model,q,context),q)
      return structuredClone({...result,context,rows:result.rows.map(row=>{
        if(q.view!=='resolved'||row.declaration===undefined)return row
        const value=row.declaration
        const resolve=(id:string)=>inspect(lookup(id)).resolved
        if(typeof value==='object'&&'token' in value)return {...row,resolved:resolve(value.token)}
        if(isDerived(value)&&value.op!=='linearGradient'){
          const {unit,value:amount}=recipeLength(value,id=>{
            const v=resolve(id)
            if(!isObject(v)||v.unit!=='px'||typeof v.value!=='number')throw Error('Missing px context · '+id)
            return v.value
          },row.target.property)
          return {...row,resolved:{value:amount,unit}}
        }
        return {...row,resolved:value}
      })})
    }
    if(q.kind==='platform'){
      const target=model.registry.target
      return structuredClone({...page(target?[{...target,id:target.platform}]:[],q),context})
    }
    const rows=[...byId.values()].filter(t=>!q.source||graph.reverse.get(q.source)?.has(t.metadata.id))
      .map(t=>({...identityOf(model,t),family:t.metadata.family}))
      .filter(t=>(!q.family||q.family===t.family)&&(!q.layer||q.layer===t.layer)&&(!q.owner||q.owner===t.owner)&&
        (!q.type||q.type===t.semanticType)&&(!q.lifecycle||q.lifecycle===(t.lifecycle?.deprecated?'deprecated':'active')))
    const result=page(rows,q)
    return structuredClone({...result,context,rows:result.rows.map(row=>{
      const token=inspect(lookup(row.id))
      return {...row,value:q.view==='resolved'?token.resolved:token.authored,...q.provenance&&{provenance:token.provenance}}
    })})
  }
  const key=Object.keys(input)[0]
  if(!['id','path','canonicalId'].includes(key)||typeof input[key]!=='string')throw Error('Invalid read-only token query')
  const id=key==='id'?input[key]:key==='path'?model.names.byName.get(input[key]):identities.get(input[key])
  return structuredClone(inspect(lookup(id)))
 }
}
