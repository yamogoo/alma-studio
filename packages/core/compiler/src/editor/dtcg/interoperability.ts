import {compatibleReference, dtcgMapping, tokenTypes, validTokenValue, type TokenTypeId} from '@alma-tokens/core-tokens'
import {resolvePackage, type PreparedPackage, type PackageSource} from './package'
import {flatten, resolveGraph} from './graph'
import {assertValid, expandGroups, validateDocument} from './validator'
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
 }
 document.$extensions={...isObject(document.$extensions)?document.$extensions:{},[manifestKey]:{
  version:1,core:model.registry.coreVersion,profile:model.registry.profile,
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
   if(t&&t.metadata.owner===meta.owner&&t.metadata.sourcePath===meta.sourcePath&&t.type===value.$type){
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
 inputSchema:{type:'object',additionalProperties:false,properties:{id:{type:'string',minLength:1}}}
} as const

export function tokenQuery(model:PreparedPackage,context:Record<string,string>={}){
 const byId=new Map(model.tokens.map(t=>[t.metadata.id,t]))
 const graph=dependencyIndex(model.tokens,undefined,documentRelations(model.componentRecipes))
 let values:ReturnType<typeof resolveGraph>|undefined
 let authored:ReturnType<typeof flatten>|undefined
 return (input:unknown)=>{
  if(!isObject(input)||Object.keys(input).some(k=>k!=='id'))throw Error('Invalid read-only token query')
  if(!Object.hasOwn(input,'id'))return structuredClone({types:typeCatalog(),profile:model.registry.profile,...model.registry.target&&{target:model.registry.target},ids:[...byId.keys()]})
  const token=typeof input.id==='string'&&byId.get(input.id)
  if(!token)throw Error('Unknown token in the selected scope')
  if(!values){
   const doc=resolvePackage(model,context)
   authored=flatten(doc)
   values=resolveGraph(doc)
  }
  const id=token.metadata.id,path=model.names.byId.get(id)!
  return structuredClone({path,metadata:token.metadata,semanticType:semantic(token),valueType:token.type,
   authored:authored!.get(path)!.$value,resolved:values.get(path)!.$value,
   relations:[...graph.consumers?.get(id)??[]].map(key=>graph.relations!.get(key)!),
   dependencies:graph.forward.get(id)?.filter(key=>byId.has(key)),dependents:[...graph.reverse.get(id)??[]]})
 }
}
