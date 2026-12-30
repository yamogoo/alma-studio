import {assertCurrentCore} from '@alma-tokens/tokens/recipe-facets'
import type {ThemeBuilderConfig} from './domain'
import type {Product} from './workbench/product/contracts/model'
import type {SourceToken} from './dtcg/types'
import {publicName} from './dtcg/naming'
import {stableJson} from './dtcg/graph'
import {readRegistry} from './dtcg/registry'
import {prepareRegistry,resolvePackage} from './dtcg/package'
import {registryStylesheet} from './dtcg/css'
import {registryTypeScript} from './dtcg/typescript'
import {initialize} from './engine/project'

type Scope={config:ThemeBuilderConfig;products?:Product[]}
type Uses={id:string;location:string[];kind:'target'|'reference'|'review';value:unknown}
const retired=/^theme\/default\/archetypes\/(?:cardSurface|itemSurface)\/intent\/[^/]+\/treatment\/[^/]+\/state\/[^/]+\/border(?:Medium|Separator)$/
const referenceFields=new Set(['ref','token','colorRef','source','alias','light','dark','reference'])
// Inspect an exported inventory as data. Never load the archived Core or replace a pin.
export function reviewSurfaceRetirement(input:Scope,inventory:SourceToken[],prefix='alma'){
 const ids=new Map<string,string>()
 const rows=inventory.filter(t=>retired.test(t.metadata.id)&&!!t.extensions?.['org.alma.border']).map(t=>{
  const id=t.metadata.id
  const path=publicName(t.metadata,{prefix})
  ids.set(id,id)
  ids.set(path,id)
  return {id,path,values:t.variants?.appearance,provenance:t.extensions?.['org.alma.border']}
 })
 const uses:Uses[]=[]
 function visit(node:unknown,path:string[]){
  if(typeof node==='string'){
   const id=ids.get(node)
   if(id||retired.test(node)){
    const kind=id===node&&referenceFields.has(path.at(-1)!)?'reference':'review'
    uses.push({id:id??node,location:path,kind,value:node})
   }else if(/border(?:Medium|Separator)/.test(node)){
    for(const [key,owner] of ids)if(node.includes(key))uses.push({id:owner,location:path,kind:'review',value:node})
   }
  }else if(node&&typeof node==='object'){
   for(const [key,value] of Object.entries(node)){
    const location=[...path,key]
    if(retired.test(key)||ids.has(key)){
     const known=ids.get(key)===key&&['relative','overrides','stateOverrides'].includes(path.at(-1)!)
     uses.push({id:ids.get(key)??key,location,kind:known?'target':'review',value})
    }
    visit(value,location)
   }
  }
 }
 visit(input,[])
 return {rows,uses,revision:stableJson(input)}
}

// The caller supplies an independent current working copy. A stale plan, an
// opaque formula or an unsafe write aborts before exposing any candidate.
export function applySurfaceDecisions(input:Scope,inventory:SourceToken[],review:ReturnType<typeof reviewSurfaceRetirement>,
 decisions:Readonly<Record<string,string>>,prefix='alma'){
 assertCurrentCore(input.config)
 const fresh=reviewSurfaceRetirement(input,inventory,prefix)
 if(stableJson(fresh)!==stableJson(review))throw Error('Refresh the Surface review')
 const candidate=structuredClone(input)
 const targets=new Set<string>()
 for(const {id,location,kind} of fresh.uses){
  const next=decisions[id]
  if(kind==='review'||!next||!['border','borderLow','borderHigh'].some(key=>id.slice(0,id.lastIndexOf('/')+1)+key===next))
   throw Error('Review Surface consumer '+location.join('.')+' for '+id)
  const key=location.at(-1)!
  let parent:unknown=candidate
  for(const segment of location.slice(0,-1))parent=(parent as Record<string,unknown>)[segment]
  const record=parent as Record<string,unknown>
  if(kind==='reference')record[key]=next
  else{
   if(Object.hasOwn(record,next)||!next.endsWith('/border'))throw Error('Cannot transfer authored paint to '+next)
   record[next]=record[key]
   delete record[key]
  }
  targets.add(next)
 }
 if(reviewSurfaceRetirement(candidate,inventory,prefix).uses.length)throw Error('Unresolved Surface reference')
 const reopened=initialize({draft:{version:2,config:structuredClone(candidate.config)}}).config
 const registry=readRegistry(reopened)
 for(const target of targets)if(!registry.tokens.some(t=>t.metadata.id===target&&t.type==='color'))throw Error('Missing Surface destination '+target)
 const error=registry.diagnostics.find(d=>d.severity==='error')
 if(error)throw Error(error.message)
 const prepared=prepareRegistry(registry,{prefix})
 for(const appearance of registry.axes.appearance.contexts)resolvePackage(prepared,{appearance},'resolve')
 registryStylesheet(registry,{prefix},'css')
 registryTypeScript(registry,{prefix})
 return candidate
}
