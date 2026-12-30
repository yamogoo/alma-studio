import {appearancePath} from './tokenArchitecture'
import {channelId} from './namedChannels'
import {activeContext,contextPath,facetOwner,initialContext,ownsFacetPath} from './themeFacets'
import {generateColors,generateColorRoles,extendedRoleTokenPath,type ThemeBuilderConfig as Config,type ThemeExtensions} from './domain'
import {metaColors,metaColorPath,metaIdentity,boundMeta} from './metaColors'

export type SelectionSource={kind:'original'|'step'|'role';sourceId:string}
export type PaintChoice=SelectionSource & {owner:string;targetId:string;base:string}
export type SelectionEdit={path:string;source?:string;decision?:'retain'|'replace'|'remove'}

// The scoped binding owns its path. This annotation records the identities
// the author reviewed, so reusing a path cannot retarget the assignment.
export function selectionSources(config:Config,appearance:string){
 const mode=config.axes!.appearance[appearance]
 const colors=generateColors(config.colors,appearance)
 const roles=generateColorRoles(config.colors,colors,mode.colorMode)
 const sources=new Map<string,SelectionSource>()
 for(const color of [...colors,...roles]){
  const original=color.name.startsWith('seed/')
  sources.set(color.name,{kind:original?'original':'step',sourceId:color.id??color.name})
 }
 for(const row of metaColors(config))if(boundMeta(row))sources.set(metaColorPath(row.name),{kind:'role',sourceId:metaIdentity(row)})
 return sources
}

export function declaredTargets(schema:ThemeExtensions,owner:string){
 const config={themes:{extended:schema}} as Config
 const targets=new Map<string,{targetId:string;base:string}>()
 for(const role of schema.roles)for(const key of role.channels){
  if(key.startsWith('effect'))continue
  const base=extendedRoleTokenPath(role,key)
  const element=Object.entries(schema.tables??{}).find(([,table])=>Object.values(table.channels??{}).includes(base))?.[0]
  if(element?facetOwner(config,element)!==owner:!ownsFacetPath(config,owner,base))continue
  const matrix=schema.facets?.[owner]?.matrix
  for(const [context,pair] of Object.entries(matrix?.pairs??{'':undefined})){
   if(matrix&&!activeContext(matrix,context))continue
   const path=context===initialContext(matrix)?base:contextPath(base,context)
   targets.set(path,{base,targetId:channelId(role,key)+'@'+(pair?.rowId??context)})
  }
 }
 return targets
}


export function validatePresetChoices(config:Config,appearance:string,aliases:readonly import('./domain').ResolvedAlias[]){
 const mode=config.axes!.appearance[appearance]
 if(!mode.colorSelections||mode.owner&&config.axes!.customThemes?.[mode.owner.id])return
 const values=new Map(aliases.map(row=>[appearancePath(row),row[mode.colorMode]]))
 const sources=selectionSources(config,appearance)
 const byOwner=new Map<string,ReturnType<typeof declaredTargets>>()
 for(const [path,choice] of Object.entries(mode.colorSelections)){
  if(!byOwner.has(choice.owner))byOwner.set(choice.owner,declaredTargets(config.themes.extended,choice.owner))
  const target=byOwner.get(choice.owner)!.get(path)
  const value=values.get(path)
  const source=value&&sources.get(value)
  if(!source||source.kind!==choice.kind||source.sourceId!==choice.sourceId||
    (target?choice.targetId!==target.targetId||choice.base!==target.base:
     choice.targetId!==path||choice.base!==path||!ownsFacetPath(config,choice.owner,path)))
    throw Error('Missing or changed color selection at '+path)
 }
}

// In Classic, a new channel can have a declaration with no palette pair.
// Project the reviewed coordinate into this appearance's existing alias list.
export function withDeclaredColors(config:Config,appearance:string,aliases:import('./domain').SemanticAlias[]){
 const mode=config.axes!.appearance[appearance]
 const schema=config.themes.extended
 if(!mode||mode.owner&&config.axes!.customThemes?.[mode.owner.id]||
    !Object.keys(mode.colorOverrides).some(path=>path.startsWith('themes/extends/')))return aliases
 const pending=new Map<string,string>()
 for(const role of schema.roles)for(const key of role.channels){
  if(role.channelIds?.[key]&&!role.values[key])pending.set(extendedRoleTokenPath(role,key),role.label)
 }
 if(!pending.size)return aliases
 const result=[...aliases]
 for(const owner of Object.keys(schema.facets??{})){
  for(const [id,target] of declaredTargets(schema,owner)){
   const value=mode.colorOverrides[id]
   if(!value||!pending.has(target.base))continue
   result.push({id,exportId:id,label:pending.get(target.base)!,light:value,dark:value,required:false,extension:'custom'})
  }
 }
 return result
}
