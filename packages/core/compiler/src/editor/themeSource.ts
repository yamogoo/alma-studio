import {extendedRoleTokenPath,type ThemeBuilderConfig,type ThemeExtensions} from './domain'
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
export function blankSource(config:ThemeBuilderConfig,extended:ThemeExtensions):ThemeBuilderConfig{
 const scoped=tokenInputs(config)
 const themes=scoped.themes
 return {...scoped,themes:{...themes,aliases:[],default:{},extended,
  modules:{version:1,code:{enabled:false}},revision:{version:52,origin:'new'},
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
 const missing=unboundChannels(schema,mode)
 if(strict&&missing.length)throw Error(mode.owner!.label+' / '+mode.label+' · Missing bindings: '+missing.join(', '))
 const extended=JSON.parse(JSON.stringify(schema)) as ThemeExtensions
 for(const role of extended.roles){
  role.channels=role.channels.filter(key=>{
   const value=mode.colorOverrides[extendedRoleTokenPath(role,key)]
   if(!value)return false
   role.values[key]={light:value,dark:value}
   return true
  })
 }
 extended.roles=extended.roles.filter(role=>role.channels.length)
 const projected=blankSource(config,extended)
 if(mode.sections?.includes('extensions'))projected.themes.default={scopes:appearanceScopes(config,id)}
 projected.axes={...axes,appearance:{[id]:mode},presets:[],selection:{...axes.selection,appearance:id}}
 return projected
}
