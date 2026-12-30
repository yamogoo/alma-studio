import type {ThemeBuilderConfig,ThemeExtensions} from './domain'
import {authoredTheme,blankSource} from './themeSource'
export {authoredTheme,unboundChannels,requiredBindings} from './themeSource'
import {normalizedName,attachOption,enableAxis,initialContext} from './themeFacets'
import {createArchetype,createColorToken,addElement} from './themeDefinitions'
import type {AppearanceMode,ThemeAxes} from './themeAxes'

export function appearanceOwner(mode:AppearanceMode){
 return mode.owner??(['light','dark'].includes(mode.id)?{id:'alma',label:'Alma'}:
  ['alma-frost-light','alma-frost-dark'].includes(mode.id)?{id:'alma-frost',label:'AlmaFrost'}:
  {id:'custom:'+mode.id,label:mode.label})
}
export function themeChoices(axes:ThemeAxes){
 const choices=new Map<string,Pick<AppearanceMode,'id'|'label'|'colorMode'>>()
 for(const {id,label,colorMode} of [...axes.appearanceTemplates??[],...Object.values(axes.appearance)]){
  const mode=axes.appearance[id]
  if(mode&&authoredTheme(axes,id))continue
  const prefix=mode?appearanceOwner(mode).label+' · ':''
  const title=label.startsWith(prefix)?label.slice(prefix.length):label
  const key=colorMode+'/'+normalizedName(title)
  if(!choices.has(key))choices.set(key,{id,label:title,colorMode})
 }
 return [...choices.values()]
}
export function addTheme(config:ThemeBuilderConfig,name:string,selected:string[]){
 const axes=config.axes!
 const label=name.trim()
 if(config.themes.revision?.version!==53||!normalizedName(label)||/[\x00-\x1f/]/.test(label)||
    Object.values(axes.appearance).some(mode=>normalizedName(appearanceOwner(mode).label)===normalizedName(label)))
  throw Error('Choose a unique theme name')
 const options=themeChoices(axes)
 const modes=selected.map(id=>options.find(row=>row.id===id))
 if(!modes.length||new Set(selected).size!==selected.length||modes.some(mode=>!mode))throw Error('Choose supported appearances')
 const owner={id:crypto.randomUUID(),label}
 const entries=modes.map(mode=>({...mode!,id:crypto.randomUUID(),owner,sections:[],colorOverrides:{}}))
 axes.appearanceTemplates=options
 ;(axes.customThemes??={})[owner.id]={roles:[]}
 for(const mode of entries)axes.appearance[mode.id]=mode
 return entries.map(row=>row.id)
}
type Edit={kind:'color'|'archetype';label:string}|{kind:'element';owner:string;label:string;channels:string[]}
 |{kind:'variant';owner:string;axis:'intent'|'treatment';label:string}
export function editThemeStructure(config:ThemeBuilderConfig,id:string,edit:Edit){
 const axes=config.axes!,mode=axes.appearance[id],schema=authoredTheme(axes,id)
 if(!schema)throw Error('Select an editable blank theme')
 const extended=JSON.parse(JSON.stringify(schema)) as ThemeExtensions
 const source=blankSource(config,extended)
 let result:string
 if(edit.kind==='element'||edit.kind==='variant'){
  const facet=extended.facets?.[edit.owner]
  if(!facet?.elements)throw Error('Choose a local archetype')
  if(edit.kind==='element')result=addElement(source,edit.owner,edit.label,edit.channels,null)
  else{
   if(!facet.matrix?.axes[edit.axis])enableAxis(source,edit.owner,edit.axis)
   result=attachOption(source,edit.owner,edit.axis,edit.label,initialContext(facet.matrix))
  }
 }else result=edit.kind==='color'?createColorToken(source,edit.label,null):createArchetype(source,edit.label)
 axes.customThemes![mode.owner!.id]=extended
 return result
}

/** Duplicate values and optional contributions, retaining the shared structure. */
export function duplicateAppearance(config:ThemeBuilderConfig,id:string){
 const axes=config.axes!,mode=axes.appearance[id]
 if(!authoredTheme(axes,id))throw Error('Choose a local appearance')
 const next=JSON.parse(JSON.stringify(mode)) as AppearanceMode
 next.id=crypto.randomUUID()
 const labels=new Set(Object.values(axes.appearance).filter(item=>item.owner?.id===mode.owner!.id).map(item=>normalizedName(item.label)))
 let n=1
 do{next.label=mode.label+' copy'+(n===1?'':' '+n);n++}while(labels.has(normalizedName(next.label)))
 const definitions=config.themes.default?.scopes?.definitions
 const originals=definitions?.filter(row=>row.appearanceId===id)??[]
 const ids=new Map<string,string>(originals.map(row=>[row.id,crypto.randomUUID()]))
 const copies=originals.map(row=>{
  const copy=JSON.parse(JSON.stringify(row)) as typeof row
  copy.id=ids.get(row.id)!
  copy.appearanceId=next.id
  if(copy.extends)copy.extends=ids.get(copy.extends)??copy.extends
  return copy
 })
 axes.appearance[next.id]=next
 definitions?.push(...copies)
 return next.id
}
