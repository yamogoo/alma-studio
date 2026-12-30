import {tokenKind} from '@alma-tokens/tokens/recipe-token-kinds'
import type {ThemeBuilderConfig} from './domain'
import {projectAxis,removalScopes,type Projection,type RemovalChoice} from './axisProjection'
import {assertMatrix,authoredParts,axisKeys,contextOf,contextPath,geometryContext,geometryPath,geometryRoot,initialContext,ownerMatrix,ownsFacetPath,withoutContext} from './themeFacets'
import {definitionPaths,visualBase,visualId,visualOrder} from './visualStates'
import {rolePath} from './themeDefinitions'
import {readRegistry} from './dtcg/registry'
import {prepareRegistry,resolvePackage} from './dtcg/package'
import {flatten,stableJson} from './dtcg/graph'
import {dependencyIndex,traceDependencies} from './dtcg/tokenClosure'
import {isAlias,type Registry} from './dtcg/types'
import {recipeDependencyIds} from './dtcg/recipes'

export interface AxisRemoval {
 config:ThemeBuilderConfig
 choices:RemovalChoice[]
 consumers?:unknown
 decisions?:Record<string,string>
 reviewed?:boolean
}
type Link={from:string;to:string;kept:boolean}
type Decision={at:string;from:string;to:string;alternatives:string[];local?:string;action?:string;preserved:boolean;before?:Record<string,unknown>;after?:Record<string,unknown>}
type Sample={from:string;to:string;before:Record<string,unknown>;after:Record<string,unknown>;changed:boolean}
type Plan={owners:Projection[];links:Link[];consumers:Decision[];affected:string[];samples:Sample[];conflicts:string[];candidate?:ThemeBuilderConfig}

function replacePaths<T>(source:T,links:Map<string,Link>):T{
 function visit(value:unknown):unknown{
  if(typeof value==='string')return value
  if(Array.isArray(value))return value.map(visit)
  if(!value||typeof value!=='object')return value
  return Object.fromEntries(Object.entries(value).map(([k,v])=>[links.get(k)?.to??k,visit(v)]))
 }
 return visit(source) as T
}

function projectOwner(config:ThemeBuilderConfig,next:ThemeBuilderConfig,projection:Projection,before:Registry,links:Map<string,Link>){
 const {owner,groups,target}=projection
 if(!target)return
 const source=ownerMatrix(config,owner)!
 const first=initialContext(source),newFirst=initialContext(target)
 const geometry=owner.startsWith(geometryRoot)
 const parts=authoredParts(config,owner)??definitionPaths(owner,before.tokens.map(t=>t.metadata.id))
 const ext=next.themes.extended
 const extras=parts.flatMap(part=>Object.values(ext.tables?.[part]?.channels??{}))
 const bases=before.tokens.map(t=>t.metadata.id).filter(id=>geometry
  ?id.startsWith(owner+'/')&&!geometryContext(owner,id)
  :(ownsFacetPath(config,owner,id)||extras.includes(id))&&contextOf(source,id)===first&&visualBase(id)===id)
 if(!bases.length)throw Error('Missing registered channels for '+owner)
 const address=(base:string,key:string)=>geometry?geometryPath(owner,base,key):contextPath(withoutContext(base,first),key)
 for(const group of groups)for(const row of group.rows)for(const base of bases){
   const from=address(base,row),to=address(base,group.target)
   for(const state of geometry?['default'] as const:visualOrder){
     const path=visualId(from,state)
     links.set(path,{from:path,to:visualId(to,state),kept:row===group.survivor})
   }
 }
 const projected=structuredClone(target)
 if(geometry){
   const variants=next.components.variants!
   if(axisKeys(projected).length)variants[owner]=projected
   else delete variants[owner]
   if(!Object.keys(variants).length)delete next.components.variants
   const records=next.components.overrides
   // Keep the remaining densities linked to the scalar calibration.
   for(const entry of records){
     const link=links.get(entry.id)
     if(!link?.kept||geometryContext(owner,link.to)||link.from===link.to||entry.reference||entry.value!==undefined)continue
     const base=before.tokens.find(token=>token.metadata.id===link.to)
     for(const [density,value] of Object.entries(base?.variants?.density??{})){
       if(!isAlias(value))throw Error('Convert direct calibration before replacing '+link.to)
       const key=density as 'default'|'compact'|'comfortable'
       ;(entry.density??={})[key]??=value.alias
     }
   }
   next.components.overrides=records.filter(row=>links.get(row.id)?.kept!==false)
   for(const row of next.components.overrides)row.id=links.get(row.id)?.to??row.id
 }else{
   const facet=ext.facets![owner]
   const root=projected.pairs[newFirst]
   const rows=facet.states?.rows
   for(const part of parts){
     const table=ext.tables?.[part]
     const role=ext.roles.find(item=>item.path===rolePath(config,part))
     if(role&&table?.channels){
       if(first)role.path=role.path.slice(0,-first.length-1)+(newFirst?'/'+newFirst:'')
       for(const [channel,base] of Object.entries(table.channels)){
         const storage=role.channels.find(key=>base.endsWith('/'+key))
         if(!storage)throw Error('Missing channel storage '+base)
         if(root.copy?.[base])role.values[storage]=root.copy[base]
         table.channels[channel]=address(base,newFirst)
       }
     }else if(root.copy)throw Error('Detach the shared base before promoting '+part)
     if(rows){
       const coordinate=(key:string)=>part+(key?'/'+key:'')
       const previous=structuredClone(rows)
       for(const row of Object.keys(source.pairs)){
         const key=coordinate(row)
         if(Object.values(rows[key]??{}).some(r=>r?.locked))throw Error('Locked state '+key)
         delete rows[key]
       }
       for(const group of groups){
         const row=previous[coordinate(group.survivor!)]
         if(row){
           const surviving=replacePaths(row,links)
           for(const state of Object.values(surviving))if(state?.targets)
             state.targets=state.targets.map(id=>links.get(id)?.to??id)
           rows[coordinate(group.target)]=surviving
         }
       }
     }
   }
   delete root.copy
   for(const pair of Object.values(projected.pairs))if(pair.copy){
     pair.copy=Object.fromEntries(Object.entries(pair.copy).map(([path,value])=>[address(path,newFirst),value]))
   }
   if(axisKeys(projected).length)facet.matrix=projected
   else delete facet.matrix
 }
 assertMatrix(owner,projected)
}

function sampleValues(registry:Registry,ids:Set<string>,geometry:boolean){
 const prepared=prepareRegistry(registry,{prefix:'alma'})
 const axis=geometry?'density':'appearance'
 const values=new Map<string,Record<string,unknown>>()
 for(const context of registry.axes[axis].contexts){
   const tokens=flatten(resolvePackage(prepared,{[axis]:context},'resolve'))
   for(const id of ids){
     const token=tokens.get(prepared.names.byId.get(id)!)
     if(!token)continue
     if(!values.has(id))values.set(id,{})
     values.get(id)![context]=token.$value
   }
 }
 return values
}

/** All writes, including migrations and validation, occur on an isolated candidate. */
export function reviewAxisRemoval(input:AxisRemoval):Plan{
 const plan:Plan={owners:[],links:[],consumers:[],affected:[],samples:[],conflicts:[]}
 const {config,choices,decisions={}}=input
 const conflicts=new Set<string>()
 try{
   if(!choices.length||new Set(choices.map(c=>c.owner)).size!==choices.length)throw Error('Select distinct owners')
   const geometry=choices[0].owner.startsWith(geometryRoot)
   const scope=removalScopes(config,choices[0].owner,choices[0].axis)
   for(const choice of choices){
     const item=scope.find(s=>s.owner===choice.owner&&s.axis===choice.axis)
     if(!item||item.reason)throw Error(item?.reason??'Incompatible owner '+choice.owner)
     const projection=projectAxis(config,choice)
     plan.owners.push(projection)
     for(const message of projection.conflicts)conflicts.add(message)
     for(const child of item.children)conflicts.add('Detach dependent '+child+' from '+choice.owner+' first')
   }
   if(conflicts.size)throw Error('Resolve the selected scope first')
   const before=readRegistry(config)
   const tokens=new Map(before.tokens.map(t=>[t.metadata.id,t]))
   const next=structuredClone(config)
   const links=new Map<string,Link>()
   for(const owner of plan.owners)projectOwner(config,next,owner,before,links)
   plan.links=[...links.values()].filter(l=>tokens.has(l.from)&&(!l.kept||l.from!==l.to))
   const affected=new Set(plan.links.map(l=>l.from))
   if(!affected.size)for(const {from} of links.values())if(tokens.has(from))affected.add(from)
   const reverse=dependencyIndex(before.tokens).reverse
   traceDependencies(affected,id=>reverse.get(id)??[])
   const consumers=new Set([...affected].filter(id=>!links.has(id)))
   for(const recipe of before.componentRecipes??[]){
     const dependencies=recipeDependencyIds({...before,componentRecipes:[recipe]},{prefix:'alma'},before.tokens)
     for(const id of dependencies)if(affected.has(id))consumers.add(recipe.id+' → '+id)
   }
   plan.affected=[...consumers]
   const find=(text:string)=>links.get(text)??links.get(text.replaceAll('.','/'))
   // No reverse edge may disappear just because a serialized reference uses
   // another form (for example a scoped recipe or a runtime binding).
   const existing=new Set<string>()
   const legacyPaths=new Set([...links.keys()].filter(k=>!links.get(k)!.kept||links.get(k)!.to!==k))
   function inspect(value:unknown,path:string,editable=false,rebased=false){
     if(!value||typeof value!=='object')return
     const locked=Reflect.get(value,'locked')||Reflect.get(value,'pinned')
     const moved=new Map<string,unknown>()
     for(const [key,item] of Object.entries(value)){
       if(rebased&&key==='targets')continue
       const at=path+'.'+key
       const keyLink=find(key)
       if(!rebased&&keyLink&&legacyPaths.has(keyLink.from)){
         if(!editable||locked){conflicts.add('Protected override '+at);continue}
         if(keyLink.from!==keyLink.to){
           Reflect.deleteProperty(value,key)
           if(!keyLink.kept)continue
           const target=key.includes('/')?keyLink.to:keyLink.to.replaceAll('/','.')
           moved.set(target,item)
         }else if(!keyLink.kept){Reflect.deleteProperty(value,key);continue}
       }
       if(typeof item!=='string'){inspect(item,at,editable&&!locked,rebased);continue}
       if(key==='label'||key==='display'||key==='description'||key==='name')continue
       if((key==='axis'||key==='selector'||key==='prop')&&choices.some(c=>c.axis===item&&[Reflect.get(value,'owner'),Reflect.get(value,'surface')].includes(c.owner)))
         conflicts.add('Replace every runtime input at '+at)
       const link=find(item)
       if(!link||!legacyPaths.has(link.from))continue
       existing.add(link.from)
       if(!editable||locked){conflicts.add('Migrate locked or unsupported dependency '+at+' → '+item);continue}
       const {from,to,kept}=link
       const original=tokens.get(from)
       const action=Object.hasOwn(decisions,at)?decisions[at]:undefined
       const aliases=Object.values(original?.variants?.[geometry?'density':'appearance']??{}).map(v=>isAlias(v)?v.alias:'')
       const local=path.startsWith('Recipes.')&&key==='token'&&aliases.length&&aliases.every(x=>x===aliases[0])&&aliases[0]&&!links.has(aliases[0])&&tokenKind(aliases[0])===tokenKind(from)?aliases[0]:undefined
       const alternatives=before.tokens.filter(t=>!links.has(t.metadata.id)&&t.type===original?.type&&tokenKind(t.metadata.id)===tokenKind(from)&&t.metadata.id!==path).map(t=>t.metadata.id)

       if(!kept&&!action)conflicts.add('Choose a resolution for '+at)
       let target=to
       if(action==='local'&&local)target=local
       else if(action?.startsWith('bind:')&&alternatives.includes(action.slice(5)))target=action.slice(5)
       else if(action&&action!=='adopt')conflicts.add('Invalid resolution at '+at)
       plan.consumers.push({at,from,to:target,alternatives,local,action,preserved:kept})
       Reflect.set(value,key,item.includes('/')?target:target.replaceAll('/','.'))
     }
     for(const [key,item] of moved)Reflect.set(value,key,item)
   }
   inspect(input.consumers,'ProductDS and project')
   inspect(next.relationships,'Relationships')
   inspect(next.compatibility,'Compatibility')
   inspect(next.composition,'Composition')
   inspect(next.products,'Products')
   inspect(next.settings,'Settings')
   inspect(next.platform,'Platform')
   const {themes,components}=next
   const {facets,roles}=themes.extended
   for(const role of roles)inspect(role.values,'Role.'+role.path,true)
   for(const [owner,facet] of Object.entries(facets??{})){
     const rebased=choices.some(item=>item.owner===owner)
     inspect(facet.states,'States.'+owner,true,rebased)
     for(const [key,pair] of Object.entries(facet.matrix?.pairs??{}))inspect(pair.copy,'Copies.'+owner+'.'+key,true,rebased)
   }
   // Conditions are runtime decisions. Never convert them to static values.
   for(const [appearance,entries] of Object.entries(components.recipeOverrides?.appearances??{}))
    for(const [component,rules] of Object.entries(entries))
     for(const [index,rule] of rules.entries()){
       const location='Recipes.'+appearance+'.'+component+'.'+index
       inspect(rule.when,location+'.when')
       inspect(rule.condition,location+'.condition')
       inspect(rule.set,location+'.set',!rule.locked&&!component.includes('.'))
     }
   for(const row of components.overrides){
     inspect(row.density,'Density.'+row.id,true)
     if(row.reference){
       const binding={reference:row.reference}
       inspect(binding,'Geometry.'+row.id,true)
       row.reference=binding.reference
     }
   }
   const rev=themes.revision!
   for(const [name,area] of Object.entries({relative:rev.relative,appearanceBindings:rev.appearanceBindings,
    overrides:themes.stateOverrides,transparency:themes.transparency.overrides,appearances:next.axes?.appearance,
    aliases:themes.aliases,modules:themes.modules,contrast:themes.contrast,gradients:themes.gradients,
    bases:themes.surfaceBases,components:themes.componentOverrides,defaults:themes.default,applications:themes.stateApplications}))
     inspect(area,name,true)
   for(const link of plan.links){
     if(existing.has(link.from))continue
     for(const user of reverse.get(link.from)??[])if(!links.has(user))conflicts.add('Unresolved reverse dependency '+user+' → '+link.from)
     for(const user of consumers)if(user.endsWith(' → '+link.from))conflicts.add('Unresolved recipe '+user)
   }
   const after=readRegistry(next)
   const results=new Map(after.tokens.map(t=>[t.metadata.id,t]))
   const prior=sampleValues(before,affected,geometry)
   const current=sampleValues(after,new Set([...affected].map(id=>links.get(id)?.to??id).concat(plan.consumers.map(d=>d.to))),geometry)
   for(const from of affected){
     const to=links.get(from)?.to??from
     const old=prior.get(from),updated=current.get(to)
     if(!old||!updated||results.get(to)?.type!==tokens.get(from)?.type){
       conflicts.add('Missing or incompatible target '+from+' → '+to)
       continue
     }
     const changed=stableJson(old)!==stableJson(updated)
     if(changed&&links.get(from)?.kept)conflicts.add('Surviving bindings differ at '+from)
     plan.samples.push({from,to,before:old,after:updated,changed})
   }
   for(const decision of plan.consumers){
     decision.before=prior.get(decision.from)
     decision.after=current.get(decision.to)
     if(!decision.before||!decision.after)conflicts.add('Incomplete comparison at '+decision.at)
     else if((decision.action==='local'||decision.preserved&&!decision.action)&&stableJson(decision.before)!==stableJson(decision.after))
       conflicts.add('Cannot keep the same look at '+decision.at)
   }
   if(!input.reviewed)conflicts.add('Review removed combinations and confirm the changes')
   if(!conflicts.size)plan.candidate=next
 }catch(e){conflicts.add((e as Error).message)}
 plan.conflicts=[...conflicts]
 return plan
}
