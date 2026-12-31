import {resolveStates} from '../projectInteraction'
import {tokenQuery} from './interoperability'
import {stableJson} from './graph'
import {inspectRelations,selectedContext} from './semanticInspection'
import type {PreparedPackage} from './package'

type Context=Record<string,string>
type Status='same'|'adapted'|'inherited'|'unsupported'|'missing'|'incompatible'
const equal=(a:unknown,b:unknown)=>stableJson(a)===stableJson(b)
function describe(model:PreparedPackage){
 const {target,axes,profile,coreVersion,inspection}=model.registry
 const platform=inspection?.platform
 return {coreVersion,profile,target,available:Object.fromEntries(Object.entries(axes).map(([k,a])=>[k,a.contexts])),
  capabilities:platform?.capabilities,interaction:platform?.interaction}
}
function snapshot(model:PreparedPackage,selection:Context){
 const context=selectedContext(model,selection)
 const query=tokenQuery(model,context)
 const links=inspectRelations(model,{kind:'relations',view:'resolved'},context)
 const uses=new Map<string,string[]>()
 for(const row of links)for(const id of row.sources){
   const list=uses.get(id)??[]
   list.push(row.id)
   uses.set(id,list)
 }
 const entries=model.tokens.map(t=>{
   const token=query({id:t.metadata.id})
   if(!('resolved' in token))throw Error('Missing token')
   const {canonicalId,id,semanticType,layer,path,resolved,provenance}=token
   const source=provenance.platformSource??provenance.source
   return [canonicalId,{id,semanticType,layer,path,resolved,source,origin:provenance.origin,state:t.metadata.state,family:t.metadata.family,
     dependencies:provenance.dependencies,consumers:uses.get(id)??[]}] as const
 })
 return {tokens:new Map(entries),links,context}
}

/** Compare materialized builds. No target is selected or altered here. */
export function platformAlignment(left:PreparedPackage,right:PreparedPackage,context:Context={}){
 const a=describe(left),b=describe(right)
 const scope='Declared DTCG tokens in the two selected packages, once per canonical identity'
 const head={scope,left:a,right:b,context}
 if(a.coreVersion!==b.coreVersion)return {...head,status:'incompatible',reason:'Different Core revisions'}
 if(!a.target||!b.target)return {...head,status:'unsupported',reason:'Select two pinned Platform builds'}
 if('platform' in context)throw Error('Platform belongs to the individual build')
 const common={...context}
 for(const axis of new Set([...Object.keys(a.available),...Object.keys(b.available),...Object.keys(context)])){
  if(axis==='platform')continue
  const value=common[axis]??left.registry.axes[axis]?.default
  if(!a.available[axis]?.includes(value)||!b.available[axis]?.includes(value))
   return {...head,status:'unsupported',reason:'Unavailable '+axis+' · '+value}
  common[axis]=value
 }
 const l=snapshot(left,common),r=snapshot(right,common)
 const counts:Record<Status,number>={same:0,adapted:0,inherited:0,unsupported:0,missing:0,incompatible:0}
 const rows=[]
 for(const canonicalId of [...new Set([...l.tokens.keys(),...r.tokens.keys()])].sort()){
   const before=l.tokens.get(canonicalId),after=r.tokens.get(canonicalId)
   let status:Status
   if(!before||!after){
     const present=(before??after)!
     const other=before?right:left
     const unavailable=present.state&&!resolveStates(other.registry.interaction,present.id,[present.state]).shared.length
     const local=present.family==='foundation'&&a.profile.id!==b.profile.id&&
       !other.registry.tokens.some(t=>t.metadata.id===present.id)
     status=unavailable||local?'unsupported':'missing'
   }
   else if(before.semanticType!==after.semanticType||before.layer!==after.layer||before.path!==after.path)status='incompatible'
   else if(!equal(before.resolved,after.resolved)||!equal(before.dependencies,after.dependencies)||
      before.source!==after.source||before.origin!==after.origin||!equal(before.consumers,after.consumers))status='adapted'
   else if(after.origin==='inherited'||after.source==='inherited')status='inherited'
   else status='same'
   counts[status]++
   rows.push({canonicalId,status,before,after})
 }
 const relations=(rows:typeof l.links)=>rows.map(({id,sourceIds,owner,target,condition})=>({id,sourceIds,owner,target,condition}))
 return {...head,context:common,status:counts.incompatible?'incompatible':counts.missing?'missing':'compared',counts,rows,
   relations:{left:relations(l.links),right:relations(r.links)}}
}
