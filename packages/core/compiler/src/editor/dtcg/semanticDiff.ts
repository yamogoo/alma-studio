import {flatten,resolveGraph,stableJson} from './graph'
import {EXTENSION,isObject,type Document} from './types'
import {COMPONENT_RECIPES_EXTENSION} from './recipes'
import {recipeRelations} from '../recipeRelations'
import type {ComponentRecipeDocument} from '../componentRecipes'

function snapshot(document:Document){
 const values=resolveGraph(document)
 const records=new Map<string,{path:string;type:string;meta:Record<string,unknown>;value:unknown;resolved:unknown;extensions:unknown}>()
 for(const [path,t] of flatten(document)){
  const meta=t.$extensions?.[EXTENSION]
  if(!isObject(meta)||typeof meta.canonicalId!=='string')throw Error('Explicit identity mapping required · '+path)
  if(records.has(meta.canonicalId))throw Error('Ambiguous semantic identity · '+path)
  records.set(meta.canonicalId,{path,type:t.$type,meta,value:t.$value,resolved:values.get(path)!.$value,extensions:t.$extensions})
 }
 const extensions=document.$extensions as Record<string,unknown>
 const doc=extensions[COMPONENT_RECIPES_EXTENSION] as ComponentRecipeDocument|undefined
 const relations=doc?.recipes.flatMap(recipe=>recipeRelations(recipe,doc.recipeOverrides,recipe.slots,{}))??[]
 return {records,relations:new Map(relations.map(r=>[r.id,r]))}
}
const different=(a:unknown,b:unknown)=>stableJson(a)!==stableJson(b)
const union=(a:Map<string,unknown>,b:Map<string,unknown>)=>[...new Set([...a.keys(),...b.keys()])].sort()
const manifest=(doc:Document)=>isObject(doc.$extensions)&&doc.$extensions['org.alma.interoperability']
const references=(v:unknown):string[]=>typeof v==='string'&&v.startsWith('{')&&v.endsWith('}')?[v]:
 isObject(v)&&typeof v.$ref==='string'?[v.$ref]:v&&typeof v==='object'?Object.values(v).flatMap(references):[]

/** Attach an identity delta to the ordinary artifact diff for two extended documents. */
export function semanticChanges(before:Document,after:Document){
 const a=manifest(before),b=manifest(after)
 if(!isObject(a)||!isObject(b))return
 if(a.core!==b.core||different(a.context,b.context)||different(a.profile,b.profile))
   return {comparable:false,reason:'Different Core, profile or context'}
 for(const doc of [before,after])for(const token of flatten(doc).values()){
   const meta=token.$extensions?.[EXTENSION]
   if(!isObject(meta)||typeof meta.canonicalId!=='string')return {comparable:false,reason:'Explicit identity mapping required'}
 }
 const left=snapshot(before),right=snapshot(after)
 const tokens=[]
 for(const id of union(left.records,right.records)){
  const prior=left.records.get(id),next=right.records.get(id)
  const changes:string[]=[]
  if(!prior||!next)changes.push(prior?'removed':'added')
  else {
   if(prior.path!==next.path)changes.push('renamed')
   if(prior.type!==next.type||prior.meta.semanticType!==next.meta.semanticType||prior.meta.layer!==next.meta.layer)changes.push('contract')
   if(different(references(prior.value),references(next.value))||prior.meta.aliasTarget!==next.meta.aliasTarget)changes.push('rebound')
   else if(different(prior.value,next.value))changes.push('value')
   if(different(prior.meta.binding,next.meta.binding)||prior.meta.provenance!==next.meta.provenance)changes.push('provenance')
   if(different(prior.resolved,next.resolved))changes.push(changes.length?'resolved':'indirect')
   if(!changes.length&&different(prior.extensions,next.extensions))changes.push('metadata')
  }
  if(changes.length)tokens.push({id,layer:(next??prior)!.meta.layer,from:prior?.path,to:next?.path,changes,
   risk:changes.some(c=>['renamed','removed','contract'].includes(c))?'breaking':'review'})
 }
 const recipes=[]
 for(const id of union(left.relations,right.relations)){
  const prior=left.relations.get(id),next=right.relations.get(id)
  if(!different(prior,next))continue
  recipes.push({id,owner:(next??prior)!.owner,target:(next??prior)!.target,
   change:!prior?'added':!next?'removed':different(prior.sources,next.sources)?'rebound':
    different(prior.condition,next.condition)||different(prior.when,next.when)?'condition':'value',
   from:prior?.sources,to:next?.sources})
 }
 return {comparable:true,tokens,recipes,constraintsChanged:different(a.target,b.target)}
}
