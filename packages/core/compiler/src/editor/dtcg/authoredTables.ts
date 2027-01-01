import {tokenTypes,type TokenTypeId} from '@alma-tokens/core-tokens'
import {colorChannels} from '@alma-tokens/tokens/recipe-token-kinds'
import {assertMatrix,axisKeys,contextKey,geometryRoot,initialContext,type Selection,type ThemeMatrix,type VariantAxis} from '../themeFacets'
import type {ThemeTable,VisualStates} from '../visualStates'
import {EXTENSION,isObject,type Document} from './types'
import type {AuthoringAxis} from './authoredContexts'

/** A channel points at the same authored token edited in the universal table.
 * Values and exceptions never live on an element. */
export interface TokenArchetype {
 id:string
 kind:'geometry'|'surface'
 label:string
 matrix:ThemeMatrix
 elements:Record<string,Required<Pick<ThemeTable,'label'|'channels'>>>
 states?:Pick<VisualStates,'enabled'|'active'>
}
export function tokenArchetypes(doc:Document):TokenArchetype[]{
 const ext=doc.$extensions
 const meta=isObject(ext)?ext[EXTENSION]:undefined
 if(!isObject(meta)||meta.archetypes===undefined)return []
 if(!Array.isArray(meta.archetypes))throw Error('Invalid archetype schema')
 return meta.archetypes
}
export function emptyTokenArchetype(id:string,kind:TokenArchetype['kind'],label:string):TokenArchetype{
 return {id,label,kind,elements:{},matrix:{version:2,axes:{},pairs:{'':{intent:'default',treatment:'default',parent:''}}}}
}
function owner(def:TokenArchetype){
 return (def.kind==='geometry'?geometryRoot:'themes/extends/')+def.id
}
/** Add only the requested coordinate to the current owner. */
export function addTokenVariant(source:TokenArchetype,axis:VariantAxis,key:string,label:string,rowId:string,parent=initialContext(source.matrix)){
 const next=structuredClone(source)
 const {matrix}=next
 if(!Object.hasOwn(matrix.pairs,parent)||key==='default'||!rowId)throw Error('Choose a parent and a distinct variant')
 if(!Object.hasOwn(matrix.axes,axis)){
  matrix.axes[axis]={initial:'default',choices:['default'],labels:{default:'Default'}}
  for(const pair of Object.values(matrix.pairs))pair[axis]='default'
 }
 const dimension=matrix.axes[axis]!
 if(!dimension.choices.includes(key)){
  if(key in Object.prototype)throw Error('Invalid variant key')
  dimension.choices.push(key)
  dimension.labels[key]=label
 }
 const selection:Selection={intent:'default',treatment:'default'}
 for(const name of axisKeys(matrix))selection[name]=matrix.pairs[parent][name]
 selection[axis]=key
 const coordinate=contextKey(selection)
 if(Object.hasOwn(matrix.pairs,coordinate))throw Error('Variant already exists')
 matrix.pairs[coordinate]={...selection,parent,rowId}
 assertMatrix(owner(next),matrix)
 return next
}
export function archetypeAxes(doc:Document){
 const axes:AuthoringAxis[]=[]
 for(const def of tokenArchetypes(doc)){
  const {matrix,id,label}=def
  const base=initialContext(matrix)
  const options=Object.entries(matrix.pairs).filter(([key])=>key!==base).map(([,pair])=>({
   id:pair.rowId!,label:axisKeys(matrix).map(name=>matrix.axes[name]!.labels[pair[name]]).join(' / ')
  }))
  if(options.length)axes.push({id:'variants/'+id,label,kind:'custom',options})
  if(def.states?.enabled&&def.states.active.length)axes.push({id:'states/'+id,label:label+' · State',kind:'custom',
   options:def.states.active.map(state=>({id:id+'/state/'+state,label:state}))})
 }
 return axes
}
export function inheritedModes(doc:Document,selection:readonly string[]){
 const parents=new Map<string,string[]>()
 for(const def of tokenArchetypes(doc)){
  const matrix=def.matrix
  for(const pair of Object.values(matrix.pairs)){
   if(!pair.rowId||!selection.includes(pair.rowId))continue
   const chain:string[]=[]
   let current=pair
   while(current.parent!==initialContext(matrix)){
    current=matrix.pairs[current.parent]
    if(!current?.rowId||chain.includes(current.rowId))throw Error('Invalid variant inheritance at '+def.id)
    chain.push(current.rowId)
   }
   if(chain.length)parents.set(pair.rowId,chain)
  }
 }
 return parents
}
function unique(seen:Set<string>,id:string){
 if(typeof id!=='string'||!id.trim()||id in Object.prototype||seen.has(id))throw Error('Invalid or duplicate table ID '+id)
 seen.add(id)
}
export function validateTokenArchetypes(doc:Document,tokens:Map<string,{info:{semanticType:TokenTypeId}}>){
 const seen=new Set(tokens.keys())
 for(const def of tokenArchetypes(doc)){
  unique(seen,def.id)
  if(!def.label?.trim()||!['geometry','surface'].includes(def.kind)||!isObject(def.elements))throw Error('Invalid table '+def.id)
  assertMatrix(owner(def),def.matrix)
  const initial=initialContext(def.matrix)
  for(const [key,pair] of Object.entries(def.matrix.pairs)){
   if(key!==initial)unique(seen,pair.rowId!)
   if(pair.copy)throw Error('Use a scoped token override at '+key)
  }
  if(def.states&&(def.kind!=='surface'||typeof def.states.enabled!=='boolean'||!Array.isArray(def.states.active)||
    def.states.active.some(s=>!['hover','pressed','selected','focused','disabled'].includes(s))))throw Error('Invalid states at '+def.id)
  for(const [id,element] of Object.entries(def.elements)){
   unique(seen,id)
   if(!element.label?.trim()||!isObject(element.channels))throw Error('Invalid element '+id)
   for(const [key,token] of Object.entries(element.channels)){
    const item=tokens.get(token)
    const type=item&&tokenTypes[item.info.semanticType].valueType
    if(!type||!key.trim()||key in Object.prototype)throw Error(def.label+' / '+element.label+' / '+key+' · Missing token '+token)
    if(def.kind==='geometry'&&!['dimension','number'].includes(type))throw Error(key+' · Expected a measurement')
    if(def.kind==='surface'){
     const base=colorChannels.find(name=>key===name||key.startsWith(name+'-'))
     if(!base||!/^([a-z]+)(-[a-z][a-z0-9]*)*$/.test(key)||!['color','gradient'].includes(type)||type==='gradient'&&base!=='background')
      throw Error(key+' · Incompatible surface binding')
    }
   }
  }
 }
}
export function setTokenArchetype(doc:Document,definition:TokenArchetype){
 const ext=isObject(doc.$extensions)?doc.$extensions:{}
 const data=ext[EXTENSION]
 const entries=tokenArchetypes(doc).slice()
 const index=entries.findIndex(item=>item.id===definition.id)
 if(index!==-1&&entries[index].kind!==definition.kind)throw Error('Cannot replace table kind')
 entries[index<0?entries.length:index]=definition
 doc.$extensions={...ext,[EXTENSION]:{...isObject(data)?data:{},archetypes:entries}}
}
