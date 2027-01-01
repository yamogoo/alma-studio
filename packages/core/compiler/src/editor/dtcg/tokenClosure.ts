import type {RecipeRelation} from '../recipeRelations'
import {isClassicVersion} from '@alma-tokens/tokens/recipe-facets'
import {resolveStates} from '../projectInteraction';
import {elevationDepthPath} from '../elevation';
import {fail,isAlias,isObject,type SourceToken,type Registry,type ExportOptions} from './types';
import {gradientLayers} from '@alma-tokens/tokens/backgrounds';
import {requestedToken} from './facets';
function references(value:unknown):string[]{if(isAlias(value))return[value.alias];if(Array.isArray(value))return value.flatMap(references);return isObject(value)?Object.values(value).flatMap(references):[];}
/** Native Figma color compositions retain the source color and opacity in metadata. */
export function tokenDependencies(token:SourceToken):string[]{
 const targets=references([token.value,token.variants]);
 const derived=token.extensions?.['org.alma.derivedFrom']
 if(typeof derived==='string')targets.push(derived)
 const relative=token.extensions?.['org.alma.relative']
 if(isObject(relative))for(const mapping of Object.values(relative))
   if(isObject(mapping)&&typeof mapping.ref==='string'&&(mapping.ref.startsWith('theme/')||mapping.ref.startsWith('themes/extends/')))targets.push(mapping.ref)
 const sources=token.extensions?.['org.alma.background']
 if(isObject(sources))for(const source of Object.values(sources)){
  if(isObject(source)&&typeof source.opacityRef==='string')targets.push(source.opacityRef)
 }
 const borders=token.extensions?.['org.alma.border'];
 if(isObject(borders))for(const value of Object.values(borders)){
  if(isObject(value)&&typeof value.source==='string')targets.push(value.source)
 }
 const compositions=token.extensions?.['org.alma.colorCompositions'];
 if(isObject(compositions))for(const value of Object.values(compositions)){
  if(!isObject(value))continue;
  for(const ref of [value.colorRef,value.opacityRef])if(typeof ref==='string'&&!ref.startsWith('#'))targets.push(ref);
 }
 return targets;
}
export function tokenClosure(registry:Registry,options:ExportOptions,dependencies:readonly string[] = []):SourceToken[]{
 const available=registry.tokens.filter(token=>!token.metadata.product||!options.product||options.product==='all'||token.metadata.product===options.product);
 const byId=new Map(available.map(token=>[token.metadata.id,token]));
 const selected=new Set(available.filter(token=>requestedToken(token,options)&&(!token.metadata.state||resolveStates(registry.interaction,token.metadata.id,[token.metadata.state]).shared.length)).map(token=>token.metadata.id));
 for(const id of dependencies)selected.add(id);
 if(!selected.size)fail('empty-selection','selection','No tokens match the selected facets.','Select at least one nonempty token facet.');
 addPaintDependencies(registry,selected)
 return closeTokens(byId,selected)
}
function addPaintDependencies(registry:Registry,selected:Set<string>){
 for(const effect of Object.values(registry.effects?.library??{})){
  if(effect.level){
   selected.add(elevationDepthPath(effect.level));
   selected.add('theme/default/archetypes/elevation/'+effect.level+'/background');
  }else if(effect.type!=='blur')for(const mode of ['light','dark'] as const)selected.add('colors/roles/'+effect[mode].color);
 }
 for (const gradient of Object.values(registry.backgrounds?.gradients ?? {}))
  for (const layer of gradientLayers(gradient)) for (const stop of layer.stops) selected.add('colors/roles/' + stop.color);
}
function closeTokens(byId:Map<string,SourceToken>,selected:Set<string>,index?:DependencyIndex,parents?:Map<string,string>){
 traceDependencies(selected,id=>{
  const token=byId.get(id);
  if(!token)fail('missing-target',id,'A dependency is absent from the selected source registry.','Select the required product/profile or repair the source alias.');
  return index?.forward.get(id)??tokenDependencies(token)
 },parents)
 return [...selected].sort().map(id=>byId.get(id)!);
}
/** Close an entry's root set over referenced identifiers. Preserve first-consumer provenance. */
export function traceDependencies(selected:Set<string>,references:(id:string)=>Iterable<string>,parents?:Map<string,string>){
 // Set iteration also visits newly included IDs.
 for(const id of selected){
  for(const target of references(id)){
    if(!selected.has(target))parents?.set(target,id)
    selected.add(target)
  }
 }
 return selected
}
import {publicName} from './naming'
import {recipeDependencyIds} from './recipes'
import {formatTokenPath} from '@alma-tokens/core-tokens'

export interface DependencyIndex {
 relations?:Map<string,RecipeRelation>
 consumers?:Map<string,Set<string>>
 forward:Map<string,readonly string[]>
 reverse:Map<string,Set<string>>
}
export function dependencyIndex(tokens:readonly SourceToken[],previous?:DependencyIndex,relations?:readonly RecipeRelation[]){
 const index:DependencyIndex=previous??{forward:new Map<string,readonly string[]>(),reverse:new Map<string,Set<string>>()}
 const seen=new Set<string>()
 function detach(id:string){
  for(const target of index.forward.get(id)??[]){
   const users=index.reverse.get(target)
   users?.delete(id)
   if(!users?.size)index.reverse.delete(target)
  }
  index.forward.delete(id)
 }
 for(const token of tokens){
  const id=token.metadata.id
  if(seen.has(id))fail('duplicate-token',id,'Duplicate source identity.','Repair the source registry.')
  seen.add(id)
  const targets=[...new Set(tokenDependencies(token))].sort()
  const old=index.forward.get(id)
  if(old?.length===targets.length&&old.every((key,i)=>key===targets[i]))continue
  detach(id)
  index.forward.set(id,targets)
  for(const target of targets){
   if(!index.reverse.has(target))index.reverse.set(target,new Set())
   index.reverse.get(target)!.add(id)
  }
 }
 for(const id of index.forward.keys())if(!seen.has(id))detach(id)
 delete index.consumers
 delete index.relations
 if(relations){
  index.relations=new Map()
  index.consumers=new Map()
  for(const row of relations){
   if(row.sources.some(id=>!seen.has(id)))continue
   if(index.relations.has(row.id))throw Error('Ambiguous binding '+row.id)
   index.relations.set(row.id,row)
   for(const source of row.sources){
    if(!index.consumers.has(source))index.consumers.set(source,new Set())
    index.consumers.get(source)!.add(row.id)
   }
  }
 }
 return index
}

export interface ProductUsage {
 /** Closed list of authored output identities. Omission keeps the historical open scope. */
 authored?:readonly string[]
 mode:'full'|'optimized'
 retain?:readonly string[]
 bindings?:readonly string[]
 dynamic?:readonly string[]
}
export interface TokenReason {kind:'recipe'|'binding'|'explicit'|'runtime'|'dependency'|'export';via?:string}
export function productArtifact(registry:Registry,usage:ProductUsage,previous?:DependencyIndex){
 const index=dependencyIndex(registry.tokens,previous)
 const byId=new Map(registry.tokens.map(t=>[t.metadata.id,t]))
 const reasons=new Map<string,TokenReason>()
 const add=(id:string,kind:TokenReason['kind'],via?:string)=>{
   if(!reasons.has(id))reasons.set(id,{kind,via})
 }
 for(const recipe of registry.componentRecipes??[]){
  const ids=recipeDependencyIds({...registry,componentRecipes:[recipe]},{prefix:'alma'},registry.tokens)
  for(const id of ids)add(id,'recipe',recipe.id)
 }
 for(const id of usage.bindings??[])add(id,'binding')
 const materialPaths=new Set<string>()
 const materials=registry.surfaceMaterials
 for(const layer of [materials,materials?.modes?.light,materials?.modes?.dark])
  for(const preset of Object.values(layer?.materials??{}))
   for(const path of Object.values(preset.bindings??{}))if(path)materialPaths.add(path)
 const matched=new Set<string>()
 for(const {metadata:m} of registry.tokens){
  const path=formatTokenPath(m.id)
  if(materialPaths.size&&materialPaths.has(publicName(m,{prefix:'alma'}).slice(5)))add(m.id,'binding','material')
  for(const key of usage.retain??[]){
   const p=formatTokenPath(key)
   if(p&&(path===p||path.startsWith(p+'.'))){matched.add(key);add(m.id,'explicit',key)}
  }
  // Unbounded runtime inputs (CSS variables, overrides, density, typography,
  // custom extensions and external palettes) must remain available. Only
  // closed recipe namespaces and unused palette stops are candidates.
  const closed=isClassicVersion(registry.coreVersion)
    ? m.category==='color' && !m.product && m.family!=='role'
    : m.family==='appearance'&&['surface','controlSurface','cardSurface'].includes(m.archetype??'')
  const dynamic=usage.dynamic?.some(ns=>ns==='*'||path===ns||path.startsWith(ns+'.'))
  if(dynamic||(!closed&&m.family!=='palette'))add(m.id,'runtime',m.owner)
 }
 for(const rule of usage.retain??[])if(!matched.has(rule))fail('retain-token',rule,'Unknown retained token or namespace.','Choose a registered path.')
 const roots=new Set(reasons.keys())
 addPaintDependencies(registry,roots)
 for(const id of roots)add(id,'export')
 const parents=new Map<string,string>()
 const reachable=closeTokens(byId,roots,index,parents)
 for(const [id,parent] of parents)add(id,'dependency',parent)
 // Detect actual value cycles independently of non-evaluating provenance edges.
 const done=new Set<string>(),active=new Set<string>()
 function visit(id:string){
  if(done.has(id))return
  if(active.has(id))fail('alias-cycle',id,'Circular token alias.','Remove the circular dependency.')
  const token=byId.get(id)!
  active.add(id)
  for(const ref of references(token.value))visit(ref)
  active.delete(id)
  done.add(id)
 }
 for(const token of reachable)visit(token.metadata.id)
 const full=usage.mode==='full'
 const tokens=full?registry.tokens:registry.tokens.filter(t=>reasons.has(t.metadata.id))
 const namespaces:Record<string,{available:number;retained:number}>=Object.create(null)
 for(const {metadata:m} of registry.tokens){
  const key=m.archetype??m.family
  const row=namespaces[key]??={available:0,retained:0}
  row.available++
  if(full||reasons.has(m.id))row.retained++
 }
 const count=(kind:TokenReason['kind'])=>[...reasons.values()].filter(r=>r.kind===kind).length
 const projected={...registry,tokens}
 if(!full&&usage.authored&&registry.authored){
  const required=new Set(usage.authored)
  if(!registry.authoredWeb)throw Error('Scoped formula delivery requires a Web profile')
  const retained:NonNullable<Registry['authored']>={}
  const plans:NonNullable<Registry['authoredWeb']>={}
  for(const [mode,entries] of Object.entries(registry.authored)){
   const plan=registry.authoredWeb[mode]
   const byName=new Map(plan.map(row=>[row.name,row]))
   for(const id of required)if(!plan.some(row=>row.id===id))throw Error('Unknown authored output '+id)
   const roots=new Set(plan.filter(row=>required.has(row.id)||row.input).map(row=>row.name))
   const names=traceDependencies(roots,key=>byName.get(key)?.references??[])
   plans[mode]=plan.filter(row=>names.has(row.name))
   const paths=new Set(plans[mode].map(row=>row.path))
   retained[mode]=Object.fromEntries(Object.entries(entries).filter(([path])=>paths.has(path)))
  }
  projected.authored=retained
  projected.authoredWeb=plans
 }
 return {registry:projected,index,report:{
  available:byId.size,exported:tokens.length,direct:count('recipe')+count('binding'),
  transitive:count('dependency'),conservative:count('runtime'),unused:byId.size-reasons.size,
  namespaces,reasons:Object.fromEntries(reasons)
 }}
}
