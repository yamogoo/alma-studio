import {assertCurrentCore} from '@alma-tokens/tokens/recipe-facets'
import type {ThemeBuilderConfig,ResolvedAlias} from './domain'
import {generateColors,generateColorRoles} from './domain'
import {buildTheme} from './engine/theme'
import {readRegistry} from './dtcg/registry'
import {publicName} from './dtcg/naming'
import {dependencyIndex,traceDependencies} from './dtcg/tokenClosure'
import {authoredTheme,requiredBindings} from './themeSource'
import {validateThemeColors} from './scopeColors'
import {boundMeta,mandatoryColors,metaColors,metaColorPath,metaIdentity,metaColorUses,renameKeyColor,replaceKeyColor,saveKeyColors,type MetaColor} from './metaColors'
import {unlinkToken} from './themeTokens'
import {intentDefinitions,type IntentOwner} from './intentPolicy'

type Config=ThemeBuilderConfig
export type MetaEdit=
 | {kind:'add';key:string;label:string;description?:string;source?:string;dark?:string}
 | {kind:'duplicate';id:string;key:string;label:string}
 | {kind:'rename';id:string;key:string}
 | {kind:'remove';id:string;replacement?:string}
 | {kind:'source';id:string;appearance?:string;source?:string;opacity?:string}
 | {kind:'move';id:string;direction:1|-1}
 | {kind:'intent';id:string;owner:IntentOwner;intent:string}
const clone=<T>(value:T):T=>JSON.parse(JSON.stringify(value))

export function metaAppearances(config:Config,row:MetaColor){
 const path=metaColorPath(row.name)
 return Object.values(config.axes!.appearance).map(mode=>{
  const base=mode.inherits&&config.axes!.appearance[mode.inherits]
  const source=mode.colorOverrides[path]??(base?base.colorOverrides[path]:undefined)??row[mode.colorMode]
  const alpha=mode.opacityOverrides?.[path]??(base?base.opacityOverrides?.[path]:undefined)
  const opacity=alpha?.startsWith('alpha/')?alpha.replace('alpha/','opacity/'):row[`${mode.colorMode}OpacityRef`]??'opacity/100'
  return {id:mode.id,label:mode.label,source,opacity,local:!!(mode.colorOverrides[path]||mode.opacityOverrides?.[path]),from:mode.inherits??mode.colorMode}
 })
}

function draftMeta(config:Config,edit:MetaEdit){
 const rows=metaColors(config)
 const required=mandatoryColors(config)
 const find=(id:string)=>{
  const row=rows.find(item=>metaIdentity(item)===id)
  if(!row)throw Error('Missing Meta Color '+id)
  return row
 }
 if(edit.kind==='add'){
  if(!edit.label.trim()||!!edit.dark&&!edit.source)throw Error('Provide a name and a shared source before a Dark override')
  const row:MetaColor={id:crypto.randomUUID(),name:edit.key,label:edit.label.trim(),description:edit.description?.trim(),
   light:edit.source??'',dark:edit.dark??edit.source??''}
  saveKeyColors(config,[...rows,row])
  return row
 }
 const row=find(edit.id)
 const key=row.name,path=metaColorPath(key)
 switch(edit.kind){
  case 'move':{
   const i=rows.indexOf(row),j=i+edit.direction
   if(!rows[j])throw Error('Already at the end of the list')
   rows.splice(i,1)
   rows.splice(j,0,row)
   saveKeyColors(config,rows)
   break
  }
  case 'duplicate':{
   if(!edit.label.trim())throw Error('Provide a label')
   const copy={...row,name:edit.key,id:crypto.randomUUID(),label:edit.label.trim(),fromSurface:undefined}
   rows.splice(rows.indexOf(row)+1,0,copy)
   saveKeyColors(config,rows)
   const to=metaColorPath(copy.name)
   for(const mode of Object.values(config.axes!.appearance)){
    if(mode.colorOverrides[path])mode.colorOverrides[to]=mode.colorOverrides[path]
    if(mode.opacityOverrides?.[path])mode.opacityOverrides[to]=mode.opacityOverrides[path]
   }
   for(const scope of config.themes.default?.scopes?.definitions??[])
    if(scope.domain==='ui'&&Object.hasOwn(scope.values,key))scope.values[copy.name]=scope.values[key]
   return copy
  }
  case 'rename':{
   renameKeyColor(config,key,edit.key)
   return {...row,name:edit.key,id:edit.id}
  }
  case 'remove':{
   if(required.includes(key))throw Error('Mandatory Meta Color '+key)
   const replacement=edit.replacement?find(edit.replacement):undefined
   if(replacement&&!boundMeta(replacement))throw Error('Replacement is unbound')
   // Remove the role's own overrides. Never transfer them onto a replacement.
   for(const mode of Object.values(config.axes!.appearance)){
    delete mode.colorOverrides[path]
    delete mode.opacityOverrides?.[path]
   }
   for(const scope of config.themes.default?.scopes?.definitions??[])if(scope.domain==='ui')delete scope.values[key]
   delete config.themes.transparency.overrides[path]
   if(replacement)for(const mode of Object.values(config.axes!.appearance)){
    for(const choice of Object.values(mode.colorSelections??{})){
     if(choice.kind==='role'&&choice.sourceId===edit.id)choice.sourceId=metaIdentity(replacement)
    }
   }
   replaceKeyColor(config,key,replacement?.name)
   unlinkToken(config,'color',key)
   break
  }
  case 'source':{
   if(edit.source==='')throw Error('Choose a source')
   if(edit.source===undefined&&edit.opacity===undefined&&!edit.appearance)throw Error('Choose a source')
   if(edit.appearance){
    const mode=config.axes!.appearance[edit.appearance]
    if(!mode||!boundMeta(row))throw Error('Choose a shared source before overriding an appearance')
    if(edit.source===undefined&&edit.opacity===undefined){
     delete mode.colorOverrides[path]
     delete mode.opacityOverrides?.[path]
    }
    if(edit.source!==undefined)mode.colorOverrides[path]=edit.source
    if(edit.opacity!==undefined){
     if(!config.foundations.alphaSteps.some(step=>'opacity/'+step===edit.opacity))throw Error('Invalid opacity')
     ;(mode.opacityOverrides??={})[path]=`alpha/${Number(edit.opacity.slice(8))}`
    }
   }else{
    if(edit.source!==undefined){row.light=row.dark=edit.source;delete row.fromSurface}
    if(edit.opacity!==undefined)row.lightOpacityRef=row.darkOpacityRef=edit.opacity
    saveKeyColors(config,rows)
   }
   break
  }
  case 'intent':{
   if(!boundMeta(row))throw Error('Choose a shared source first')
   const intent=intentDefinitions(config,edit.owner).find(i=>i.id===edit.intent&&i.active)
   if(!intent)throw Error('Choose an active intent')
   const owners=config.themes.extended.archetypes??={}
   const rules=owners[edit.owner]??=[]
   const current=rules.find(rule=>rule.id===intent.id)
   if(current)current.roleRef=path
   else rules.push({id:intent.id,operation:'override',roleRef:path})
   break
  }
 }
 return row
}

export function paintImpact(config:Config,appearance:string,paths:string[]){
 const axes=config.axes!
 const scope=authoredTheme(axes,appearance)
 const reports=buildTheme(config,appearance)
 const aliases=reports.generated.canonicalTheme
 const tokens=new Map(aliases.map(row=>[row.exportId??row.id,row]))
 const blocked=scope&&requiredBindings(scope,axes.appearance[appearance]).length>0
 const names=new Map<string,string>()
 const direct=new Set<string>(),indirect=new Set<string>()
 // Incomplete blank drafts have no exportable registry. Inspect their saved edges only.
 if(!blocked){
  const registry=readRegistry(config,'oklch',{appearanceIds:[appearance]})
  const graph=dependencyIndex(registry.tokens)
  for(const token of registry.tokens)names.set(token.metadata.id,publicName(token.metadata,{prefix:'alma'}))
  for(const path of paths)for(const id of graph.reverse.get(path)??[])direct.add(id)
  // Recipes may materialize an intent's palette step. Restore the authored
  // role edge for tracing before walking the registry's reverse dependencies.
  for(const owner of ['controlSurface','cardSurface'] as const){
   for(const rule of config.themes.extended.archetypes?.[owner]??[]){
    if(!rule.roleRef||!paths.includes(rule.roleRef))continue
    const intent=intentDefinitions(config,owner).find(item=>item.id===rule.id)
    if(!intent)continue
    const prefix='theme/default/archetypes/'+owner+'/intent/'+intent.name+'/'
    for(const id of tokens.keys())if(id.startsWith(prefix))direct.add(id)
   }
  }
  for(const id of traceDependencies(new Set(direct),id=>graph.reverse.get(id)??[]))if(!direct.has(id))indirect.add(id)
 }
 const usage=metaColorUses(config)
 for(const path of paths)for(const id of usage.get(path)??[])direct.add(id)
 return {tokens,names,direct:[...direct],indirect:[...indirect].filter(id=>!direct.has(id)),failures:reports.validationErrors}
}

export function reviewPaintChange(config:Config,candidate:Config,appearance:string,paths:string[]){
 const previous=paintImpact(config,appearance,paths)
 const next=paintImpact(candidate,appearance,paths)
 const changed:string[]=[],added:string[]=[],removed:string[]=[],unchanged:string[]=[]
 const values=(row:ResolvedAlias)=>
  [row.light,row.dark,row.lightHex,row.darkHex,row.lightOpacityRef,row.darkOpacityRef]
 for(const [id,row] of previous.tokens){
  const other=next.tokens.get(id)
  if(!other)removed.push(id)
  else if(JSON.stringify(values(row))!==JSON.stringify(values(other)))changed.push(id)
  else unchanged.push(id)
 }
 for(const id of next.tokens.keys())if(!previous.tokens.has(id))added.push(id)
 const warnings=next.failures.filter(f=>!previous.failures.some(prior=>prior.appearance===f.appearance&&prior.foreground===f.foreground&&prior.background===f.background&&prior.status===f.status))
 const preview=[...new Set([...paths,...added,...removed,...changed])].map(id=>({
  id,before:previous.tokens.get(id),after:next.tokens.get(id),beforeKey:previous.names.get(id),afterKey:next.names.get(id)
 }))
 return {before:JSON.stringify(config),after:JSON.stringify(candidate),paths,added,removed,changed,unchanged,preview,warnings,
  direct:previous.direct,indirect:previous.indirect}
}

export function reviewMetaEdit(config:Config,edit:MetaEdit,appearance=config.axes!.selection.appearance){
 assertCurrentCore(config)
 if(edit.kind==='source'&&edit.appearance)appearance=edit.appearance
 const candidate=clone(config)
 const row=draftMeta(candidate,edit)
 const modes=candidate.axes!.appearance
 const colors=generateColors(candidate.colors,appearance)
 validateThemeColors(candidate,generateColorRoles(candidate.colors,colors,modes[appearance].colorMode),colors)
 const paths=[metaColorPath(row.name)]
 if(edit.kind==='rename')paths.unshift(metaColorPath(metaColors(config).find(r=>metaIdentity(r)===edit.id)!.name))
 return {...reviewPaintChange(config,candidate,appearance,paths),id:metaIdentity(row),key:row.name,edit}
}

export function commitPaintChange(current:Config,plan:ReturnType<typeof reviewPaintChange>){
 if(JSON.stringify(current)!==plan.before)throw Error('Stale plan. Review the current document.')
 return JSON.parse(plan.after) as Config
}
