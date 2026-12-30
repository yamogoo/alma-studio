import {assertCurrentCore} from '@alma-tokens/tokens/recipe-facets'
import {ownsFacetPath} from './themeFacets'
import {buildTheme} from './engine/theme'
import {appearancePath} from './tokenArchitecture'
import {type ResolvedAlias,type ThemeBuilderConfig} from './domain'
import {reviewPaintChange} from './metaRoleReview'
import {appearanceColorIsOverridden,resetAppearanceReference,writeAppearanceReference} from './tokenAuthoringMutations'
import {authoredTheme} from './themeSource'

import {selectionSources,declaredTargets,type SelectionEdit} from './selectionSources'
export * from './selectionSources'
type Config=ThemeBuilderConfig

export function selectionTargets(config:Config,appearance:string,owner:string,aliases?:readonly ResolvedAlias[]){
 const local=authoredTheme(config.axes!,appearance)
 const targets=declaredTargets(local??config.themes.extended,owner)
 if(!local){
  for(const row of aliases??buildTheme(config,appearance).generated.canonicalTheme){
   const path=appearancePath(row)
   if(!row.borderDerivation&&!targets.has(path)&&ownsFacetPath(config,owner,path))targets.set(path,{base:path,targetId:path})
  }
 }
 return targets
}

export function reviewColorSelection(config:Config,appearance:string,owner:string,edits:SelectionEdit[]){
 assertCurrentCore(config)
 const candidate=JSON.parse(JSON.stringify(config)) as Config
 const mode=candidate.axes!.appearance[appearance]
 if(!mode||!owner||owner.startsWith('component/'))throw Error('Choose a color archetype and appearance')
 const local=authoredTheme(candidate.axes!,appearance)
 const sources=selectionSources(config,appearance)
 const actual=local?[]:buildTheme(config,appearance).generated.canonicalTheme
 const targets=selectionTargets(config,appearance,owner,actual)
 const selections=mode.colorSelections??={}
 const seen=new Set<string>()
 for(const {path,source,decision} of edits){
  const target=targets.get(path)
  if(!target||seen.has(path))throw Error('Unknown or duplicate target '+path)
  seen.add(path)
  const saved=selections[path]
  const token=actual.find(row=>appearancePath(row)===path)
  if(saved&&(saved.owner!==owner||saved.targetId!==target.targetId))throw Error('Review changed target '+path)
  const scoped=!!local||!token||Object.hasOwn(mode.colorOverrides,path)
  const current=scoped?mode.colorOverrides[path]:token?.[mode.colorMode]
  const manual=scoped?!!current:appearanceColorIsOverridden(config,path,mode.colorMode,appearance)
  const previous=current&&sources.get(current)
  const changed=saved&&(!previous||saved.kind!==previous.kind||saved.sourceId!==previous.sourceId)
  if(decision==='retain'){
   if(!saved)throw Error('No selection to detach')
   delete selections[path]
   continue
  }
  if(!saved&&manual||changed){
   if(decision!==(source?'replace':'remove'))throw Error('Review the authored value at '+path)
  }
  if(!source){
   if(!saved)throw Error('Only an approved contribution can be removed')
   if(scoped)delete mode.colorOverrides[path]
   else resetAppearanceReference(candidate,path,mode.colorMode,false,appearance)
   delete selections[path]
   continue
  }
  const ref=sources.get(source)
  if(!ref)throw Error('Missing or incompatible color '+source)
  if(scoped)mode.colorOverrides[path]=source
  else{
   if(!token)throw Error('Missing target '+path)
   writeAppearanceReference(candidate,token,mode.colorMode,source,appearance)
  }
  selections[path]={...target,...ref,owner}
 }
 const plan=reviewPaintChange(config,candidate,appearance,[...seen])
 for(const {path,source,decision} of edits){
  if(source||decision==='retain')continue
  if(Object.values(mode.colorOverrides).includes(path))throw Error('Replace references to '+path+' before removal')
  if((plan.direct.length||plan.indirect.length)&&decision!=='remove')throw Error('Review affected consumers of '+path+' before removal')
 }
 return plan
}
