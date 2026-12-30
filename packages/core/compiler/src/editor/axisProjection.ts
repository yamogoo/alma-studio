import type {ThemeBuilderConfig} from './domain'
import {activeContext,assertMatrix,axisKeys,axisLabel,contextKey,geometryRoot,initialContext,normalizedName,ownerMatrix,type Pair,type ThemeMatrix,type VariantAxis} from './themeFacets'

export type RemovalChoice={owner:string;axis:VariantAxis;preferred?:string;survivors?:Record<string,string>}
export type Collision={target:string;rows:string[];survivor?:string}
export interface Projection {
 owner:string
 axis:VariantAxis
 groups:Collision[]
 coordinates:Record<string,string>
 target?:ThemeMatrix
 conflicts:string[]
}

/** One owner at a time. Display names only suggest additional review candidates. */
export function removalScopes(config:ThemeBuilderConfig,current:string,axis:VariantAxis){
 const geometry=current.startsWith(geometryRoot)
 const facets=config.themes.extended.facets??{}
 const sources=geometry?config.components.variants??{}:facets
 const base=geometry?[]:['controlSurface','itemSurface','cardSurface','inputSurface'].map(k=>'theme/default/archetypes/'+k)
 const label=normalizedName(axisLabel(axis,ownerMatrix(config,current)))
 return [...new Set([current,...base,...Object.keys(sources)])].map(owner=>{
  const matrix=ownerMatrix(config,owner)
  const match=matrix?.axes[axis]?axis:axisKeys(matrix).find(name=>normalizedName(axisLabel(name,matrix))===label)
  const preset=base.includes(owner)
  return {owner,axis:match,label:facets[owner]?.label??owner.split('/').at(-1)!,
   count:Object.keys(matrix?.pairs??{}).length,
   parent:facets[owner]?.parent,children:Object.keys(facets).filter(id=>facets[id].parent===owner),
   reason:preset?'Preset · Duplicate or Extend first':!match?'Axis not attached':undefined}
 })
}

/** Projection uses IDs only and never modifies a matrix, including on failure. */
export function projectAxis(config:ThemeBuilderConfig,{owner,axis,preferred,survivors}:RemovalChoice):Projection {
 const source=ownerMatrix(config,owner)
 const domain=source?.axes[axis]
 if(!source||!domain||config.themes.revision?.version!==53)throw Error('Missing editable axis '+owner+' · '+axis)
 assertMatrix(owner,source)
 const conflicts:string[]=[]
 const target:ThemeMatrix={version:2,axes:structuredClone(source.axes),pairs:{}}
 delete target.axes[axis]
 const coordinates:Record<string,string>={}
 const grouped=new Map<string,Collision>()
 for(const [id,pair] of Object.entries(source.pairs)){
   if(!activeContext(source,id))conflicts.push('Restore inactive options before removing '+owner+' · '+id)
   const reduced={...pair}
   if(axis==='intent'||axis==='treatment')reduced[axis]='default'
   else delete reduced[axis]
   const key=coordinates[id]=contextKey(reduced)
   if(!grouped.has(key))grouped.set(key,{target:key,rows:[]})
   grouped.get(key)!.rows.push(id)
 }
 const groups=[...grouped.values()]
 for(const group of groups){
   const {target:key,rows}=group
   const explicit=survivors?.[key]
   const survivor=explicit??(rows.length===1?rows[0]:rows.find(id=>source.pairs[id][axis]===(preferred??domain.initial)))
   if(survivor===undefined||!rows.includes(survivor)){
     conflicts.push('Choose a survivor for '+owner+' · '+(key||'Default'))
     continue
   }
   group.survivor=survivor
   const from=source.pairs[survivor]
   const pair:Pair=structuredClone(from)
   pair.rowId=from.rowId??survivor
   if(axis==='intent'||axis==='treatment')pair[axis]='default'
   else delete pair[axis]
   // A parent in the collapsed group must be traversed before removing it.
   let parent=from.parent
   while(coordinates[parent]===key&&source.pairs[parent].parent!==parent){
     const prior=source.pairs[parent]
     if(prior.copy)pair.copy={...structuredClone(prior.copy),...pair.copy}
     parent=prior.parent
   }
   pair.parent=coordinates[parent]
   if(key===initialContext(target))pair.parent=key
   target.pairs[key]=pair
 }
 return {owner,axis,groups,coordinates,conflicts,target:conflicts.length?undefined:target}
}
