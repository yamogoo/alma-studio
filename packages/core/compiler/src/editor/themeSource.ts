import {extendedRoleTokenPath,type ThemeBuilderConfig,type ThemeExtensions} from './domain'
import {declaredTargets,selectionSources} from './selectionSources'
import {boundMeta,metaColorEntries,metaColorPath} from './metaColors'
import {appearanceScopes} from './themeScopes'
import {tokenInputs} from './consumerScope'
import type {AppearanceMode,ThemeAxes} from './themeAxes'
export function authoredTheme(axes:ThemeAxes,id:string){
 const key=axes.appearance[id]?.owner?.id
 if(key&&axes.customThemes&&Object.hasOwn(axes.customThemes,key))return axes.customThemes[key]
}
export function unboundChannels(extended:ThemeExtensions,mode:AppearanceMode){
 return extended.roles.flatMap(role=>role.channels.map(key=>extendedRoleTokenPath(role,key)))
  .filter(path=>!mode.colorOverrides[path])
}
// Element channels are available targets. A standalone authored token still
// requires a value, even before a first selection exists in this appearance.
export function requiredBindings(extended:ThemeExtensions,mode:AppearanceMode){
 return unboundChannels(extended,mode).filter(path=>
  !Object.values(extended.facets??{}).some(facet=>facet.elements?.some(element=>path.startsWith(element+'/'))))
}
export function blankSource(config:ThemeBuilderConfig,extended:ThemeExtensions):ThemeBuilderConfig{
 const scoped=tokenInputs(config)
 const themes=scoped.themes
 return {...scoped,themes:{...themes,aliases:[],default:{},extended,
  modules:{version:1,code:{enabled:false}},revision:{version:53,origin:'new'},
  stateApplications:{},stateOverrides:{},surfaceBases:undefined,componentOverrides:undefined,
  transparency:{...themes.transparency,overrides:{}}}}
}
/** Project one owner's schema into the regular compiler. Never materialize
 * a missing binding in a draft or copy it to a sibling appearance. */
export function themeSource(config:ThemeBuilderConfig,id:string,strict:boolean):ThemeBuilderConfig{
 const axes=config.axes
 if(!axes?.customThemes)return config
 // A zero-theme workspace still previews project foundations and typography.
 // The temporary resolver context exists only during this preview.
 if(!strict&&!id&&!Object.keys(axes.appearance).length){
  const source=blankSource(config,{roles:[]})
  source.axes={...axes,selection:{...axes.selection,appearance:id},presets:[],appearance:{
   [id]:{id,label:'',colorMode:config.platform.previewMode,sections:[],colorOverrides:{}}
  }}
  return source
 }
 const mode=axes.appearance[id]
 if(!mode)throw Error('Select a theme appearance before building')
 const schema=authoredTheme(axes,id)
 if(!schema){
  const appearance=Object.fromEntries(Object.entries(axes.appearance).filter(([key])=>!authoredTheme(axes,key)))
  return {...config,axes:{...axes,appearance,selection:{...axes.selection,appearance:id}}}
 }
 const missing=requiredBindings(schema,mode)
 if(strict&&missing.length)throw Error(mode.owner!.label+' / '+mode.label+' · Missing bindings: '+missing.join(', '))
 const extended=JSON.parse(JSON.stringify(schema)) as ThemeExtensions
 const contextual:ThemeExtensions['roles']=[]
 const targets=new Map<string,ReturnType<typeof declaredTargets>>()
 const targetsFor=(owner:string)=>{
  if(!targets.has(owner))targets.set(owner,declaredTargets(schema,owner))
  return targets.get(owner)!
 }
 if(mode.colorSelections){
  const sources=selectionSources(config,id)
  for(const [target,selection] of Object.entries(mode.colorSelections)){
   const spec=targetsFor(selection.owner).get(target)
   const source=sources.get(mode.colorOverrides[target])
   if(!spec||selection.targetId!==spec.targetId||selection.base!==spec.base||!source||
      selection.kind!==source.kind||selection.sourceId!==source.sourceId)
     throw Error('Missing or changed color selection at '+target)
  }
 }
 // Detached choices retain an explicitly authored reference at the same coordinate.
 for(const owner of Object.keys(schema.facets??{})){
  for(const [target,spec] of targetsFor(owner)){
   const value=mode.colorOverrides[target]
   if(!value||target===spec.base)continue
   const path=target.slice('themes/extends/'.length,target.lastIndexOf('/'))
   for(const role of extended.roles)for(const channel of role.channels){
    if(extendedRoleTokenPath(role,channel)!==spec.base)continue
    let row=contextual.find(item=>item.path===path)
    if(!row){
     row={...role,id:role.id+'@'+spec.targetId.slice(spec.targetId.lastIndexOf('@')+1),path,channels:[],channelIds:{},values:{}}
     contextual.push(row)
    }
    row.channels.push(channel)
    row.channelIds![channel]=spec.targetId
    row.values[channel]={light:value,dark:value}
   }
  }
 }
 for(const role of extended.roles){
  role.channels=role.channels.filter(key=>{
   const value=mode.colorOverrides[extendedRoleTokenPath(role,key)]
   if(!value)return false
   role.values[key]={light:value,dark:value}
   return true
  })
 }
 extended.roles=extended.roles.filter(role=>role.channels.length).concat(contextual)
 const projected=blankSource(config,extended)
 // Explicitly authored shared roles remain available in blank themes. Include a
 // preset only when referenced, without importing its archetypes or Validation.
 const references=new Set(Object.values(mode.colorOverrides))
 const shared=metaColorEntries(config).filter(([key,row])=>boundMeta(row)&&
   (row.id||references.has(metaColorPath(key))||mode.colorOverrides[metaColorPath(key)]))
 if(shared.length)projected.themes.default={meta:{color:Object.fromEntries(shared)}}
 if(mode.sections?.includes('extensions'))(projected.themes.default??={}).scopes=appearanceScopes(config,id)
 projected.axes={...axes,appearance:{[id]:mode},presets:[],selection:{...axes.selection,appearance:id}}
 return projected
}
