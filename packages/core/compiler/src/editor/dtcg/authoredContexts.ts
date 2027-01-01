import {platformProfile,platformTarget,type PlatformContext} from '@alma-tokens/core-tokens/product'
import {latestCoreRevision} from '@alma-tokens/tokens/recipe-facets'
import type {AppearanceMode} from '../themeAxes'
import {EXTENSION,isObject,type Document} from './types'
import {flatten} from './graph'
import {archetypeAxes} from './authoredTables'

interface Choice {id:string;label:string}
export type AuthoringAxis=Choice & (
 | {kind:'appearance';options:(Choice & Required<Pick<AppearanceMode,'owner'|'sections'>>)[]}
 | {kind:'platform';options:(Choice & {settings:PlatformContext;units:string[]})[]}
 | {kind:'density'|'custom';options:Choice[]}
 | {kind:'foundation';options:Choice[];roles?:string[]}
)
export function tokenAxes(doc:Document):AuthoringAxis[]{
 return [...declaredAxes(doc),...archetypeAxes(doc)]
}
export function declaredAxes(doc:Document):AuthoringAxis[]{
 const ext=doc.$extensions
 const data=isObject(ext)?ext[EXTENSION]:undefined
 const axes=isObject(data)?data.axes:undefined
 if(axes===undefined)return []
 if(!Array.isArray(axes))throw Error('Invalid axes')
 return axes
}
export function axisKey(ids:readonly string[]){
 if(ids.length<2)return ids[0]??''
 return '@'+JSON.stringify([...ids].sort())
}
export function axisMembers(key:string):string[]{
 if(!key)return []
 if(!key.startsWith('@'))return [key]
 const members=JSON.parse(key.slice(1))
 if(!Array.isArray(members)||members.some(v=>typeof v!=='string')||axisKey(members)!==key)
  throw Error('Invalid context key '+key)
 return members
}

/** Prefer more specific overrides, then the later explicitly declared axis.
 * The order of token groups and the order of selector input are irrelevant. */
export function matchingModes(doc:Document,mode=''){
 const axes=tokenAxes(doc)
 if(!axes.length||!mode)return mode?[mode]:[]
 const selected=new Set(axisMembers(mode))
 const ordered:string[]=[]
 for(const axis of axes){
  const matches=axis.options.filter(item=>selected.has(item.id))
  if(matches.length>1)throw Error('Conflicting choices on '+axis.label)
  if(matches.length)ordered.push(matches[0].id)
 }
 if(ordered.length!==selected.size||selected.size!==axisMembers(mode).length)
  throw Error('Unknown or repeated context '+mode)
 return ordered
}
export function selectedValue(base:unknown,modes:Record<string,unknown>,selection:readonly string[],parents:Map<string,string[]>){
 if(!selection.length)return base
 if(selection.length===1&&!parents.size)return Object.hasOwn(modes,selection[0])?modes[selection[0]]:base
 let best=0,order=-1,distance=Infinity,value=base
 for(const [key,override] of Object.entries(modes)){
  const parts=axisMembers(key)
  if(!parts.length||parts.length<best)continue
  const positions=parts.map(id=>selection.findIndex(item=>id===item||parents.get(item)?.includes(id)))
  if(positions.includes(-1))continue
  const priority=positions.reduce((n,i)=>n+2**i,0)
  const steps=positions.reduce((n,i,k)=>n+(selection[i]===parts[k]?0:1+parents.get(selection[i])!.indexOf(parts[k])),0)
  if(parts.length>best||priority>order||priority===order&&steps<distance){
   best=parts.length;order=priority;distance=steps;value=override
  }
 }
 return value
}

export function axisChoices(doc:Document){
 const seen=new Set<string>()
 const validate=({id,label}:Choice)=>{
  if(typeof id!=='string'||!id.trim()||id.startsWith('@')||id in Object.prototype||seen.has(id)||
     typeof label!=='string'||!label.trim())throw Error('Invalid or duplicate context identity '+id)
  seen.add(id)
 }
 const kinds=new Set<string>()
 const axes=tokenAxes(doc)
 if(axes.length>32)throw Error('At most 32 authoring axes')
 for(const axis of axes){
  validate(axis)
  if(!['appearance','density','platform','foundation','custom'].includes(axis.kind)||
    !Array.isArray(axis.options)||!axis.options.length||axis.kind!=='custom'&&kinds.has(axis.kind))
   throw Error('Invalid or repeated axis '+axis.id)
  kinds.add(axis.kind)
  axis.options.forEach(validate)
  if(axis.kind==='appearance'){
   const owners=new Map<string,string>()
   for(const item of axis.options){
    const {owner,sections}=item
    if(!owner||typeof owner.id!=='string'||!owner.id.trim()||!owner.label?.trim()||
     owners.has(owner.id)&&owners.get(owner.id)!==owner.label||!Array.isArray(sections)||
     new Set(sections).size!==sections.length||sections.some(s=>!['appearance','modules','extensions'].includes(s)))
     throw Error('Invalid Appearance owner or sections · '+item.id)
    owners.set(owner.id,owner.label)
   }
  }
  if(axis.kind==='platform')for(const item of axis.options){
   if(!Array.isArray(item.units)||!item.units.length||item.units.some(u=>!['px','rem'].includes(u)))
    throw Error('Choose supported dimensions for '+item.id)
   platformTarget(platformProfile(item.settings.name,1),item.settings,latestCoreRevision)
  }
 }
 return axes.flatMap(axis=>axis.options.map(item=>({id:item.id,label:axis.label+' / '+item.label})))
}

/** Enumerate only distinct combinations of used selectors, including inactive
 * settings. No variant is ever materialized in the authoring document. */
export function reviewContexts(doc:Document){
 const axes=tokenAxes(doc)
 const choices=axisChoices(doc)
 const used=new Set<string>()
 for(const [path,row] of flatten(doc)){
  const info=row.$extensions?.[EXTENSION]
  if(!isObject(info)||!isObject(info.modes))continue
  for(const key of Object.keys(info.modes)){
   if(!key||!axes.length)throw Error(path+' · Unknown context '+key)
   for(const id of matchingModes(doc,key))used.add(id)
  }
 }
 let sets:string[][]=[[]]
 for(const axis of axes){
  const options=axis.options.filter(item=>axis.kind==='platform'||used.has(item.id))
  if(sets.length*(options.length+1)>4096)throw Error('More than 4096 active override combinations')
  sets=sets.flatMap(values=>[values,...options.map(row=>[...values,row.id])])
 }
 return {choices,modes:sets.map(axisKey)}
}
export function writeAxes(doc:Document,axes:AuthoringAxis[]){
 const ext=isObject(doc.$extensions)?doc.$extensions:{}
 const old=ext[EXTENSION]
 const meta:Document=isObject(old)?{...old}:{}
 if(axes.length)meta.axes=structuredClone(axes)
 else delete meta.axes
 if(Object.keys(meta).length)ext[EXTENSION]=meta
 else delete ext[EXTENSION]
 if(Object.keys(ext).length)doc.$extensions=ext
 else delete doc.$extensions
}

export function authoringTarget(doc:Document,mode=''){
 const axis=tokenAxes(doc).find(a=>a.kind==='platform')
 if(axis?.kind!=='platform')return
 const members=matchingModes(doc,mode)
 const target=axis.options.find(o=>members.includes(o.id))
 if(!target)return
 const {interaction,capabilities}=platformTarget(platformProfile(target.settings.name,1),target.settings,latestCoreRevision)
 return {interaction,capabilities,
  id:target.id,units:target.units,platform:target.settings.name}
}
