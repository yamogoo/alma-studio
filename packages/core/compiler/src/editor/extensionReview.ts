import {isSparseVersion} from '@alma-tokens/tokens/recipe-facets'
import {readRegistry} from './dtcg/registry'
import {availableSurface,validateSurfaces,type SurfaceOwner,type SurfaceSelection,intentDefinitions,type IntentOwner} from './intentPolicy'
import {exportAppearances} from './tokenIo'
import type {RoleScope} from './semanticReplacer'
import type {IntentExtension} from './archetypeExtensions'
import type {ThemeBuilderConfig} from './domain'

/** Inspect references in the editable project and supplied ProductDS layers before replacing any definition. */
export function reviewExtensions(input:RoleScope,owner:IntentOwner,entries:IntentExtension[]){
 const conflicts=new Set<string>()
 const config=structuredClone(input.config)
 const group=config.themes.extended
 const previous=group.archetypes?.[owner]??[]
 if(!config.themes.revision)throw Error('Review the Core revision first')
 if(!['cardSurface','controlSurface'].includes(owner))throw Error('Unknown extension owner')
 for(const item of previous){
   if(item.operation!=='add')continue
   const kept=entries.find(next=>next.id===item.id)
   if(kept?.operation==='add'&&item.name===kept.name)continue
   const name=item.name
   const paths=['/intent/'+name+'/','.intent.'+name+'.']
   function scan(value:unknown,location:string,facet=false){
     if(typeof value==='string'){
       if(paths.some(path=>value.includes(path))||value===item.id||facet&&value===name)conflicts.add('Referenced '+name+' at '+location)
     }else if(value&&typeof value==='object')for(const [key,child] of Object.entries(value)){
       if(paths.some(path=>key.includes(path)))conflicts.add('Referenced '+name+' at '+location+'.'+key)
       scan(child,location+'.'+key,facet||/intent/i.test(key))
     }
   }
   const {extended,...themes}=config.themes
   scan({...config,themes},'Core')
   scan(input.products,'ProductDS')
   scan(entries,owner)
 }
 const groups=group.archetypes??={}
 if(entries.length)groups[owner]=structuredClone(entries)
 else delete groups[owner]
 if(!Object.keys(groups).length)delete group.archetypes
 try{
   const definitions=intentDefinitions(config,owner)
   // Store only differences from the live parent. No inherited rows enter project history.
   for(const item of groups[owner]??[]){
     const inherited=item.operation==='add'?definitions.find(d=>d.id===item.base)?.roleRef:item.id.replace(/:inverse$/,'')
     if(item.roleRef===inherited && !(isSparseVersion(config.themes.revision.version) && item.operation==='add'))delete item.roleRef
     const parent=item.operation==='add'?definitions.find(d=>d.id===item.base):undefined
     for(const mode of ['light','dark'] as const){
       const bindings=item.bindings?.[mode]
       if(!bindings)continue
       for(const [key,id] of Object.entries(bindings)){
         const role=parent?.bindings[mode+'.'+key]?.role
         if(role&&definitions.find(d=>d.id===id)?.name===role)delete bindings[key]
       }
       if(!Object.keys(bindings).length)delete item.bindings![mode]
     }
     if(item.bindings&&!Object.keys(item.bindings).length)delete item.bindings
   }
   if(groups[owner]){
     groups[owner]=groups[owner].filter(item=>item.operation==='add'||item.roleRef||item.bindings)
     if(!groups[owner].length)delete groups[owner]
     if(!Object.keys(groups).length)delete group.archetypes
   }
   if(!conflicts.size){
     const {documents}=exportAppearances(config)
     for(const doc of documents.values())for(const issue of doc.issues)
       if(issue.severity==='error')conflicts.add(issue.path+' — '+issue.message)
   }
 }catch(error){conflicts.add((error as Error).message)}
 const candidate:ThemeBuilderConfig|undefined=conflicts.size?undefined:config
 return {conflicts:[...conflicts],candidate}
}


/** Run only on an explicit review command, outside reactive rendering. Never mutate a pin. */
export function reviewSurfaceSelection(input:RoleScope,owner:SurfaceOwner,selection:SurfaceSelection,replacement?:string){
 const config=structuredClone(input.config)
 const rev=config.themes.revision
 if(rev?.version!==51)throw Error('Choose Core 51 before changing available surfaces')
 const current=availableSurface(config,owner)
 const layer=rev.surfaces??={}
 const patch=layer[owner]??={}
 for(const axis of ['intents','treatments'] as const){
   if(selection[axis]===undefined)delete patch[axis]
   else Object.assign(patch,{[axis]:[...selection[axis]!]})
 }
 const next=availableSurface(config,owner)
 const removed=[
   ...current.active.filter(id=>!next.active.includes(id)).map(id=>['intent',id]),
   ...current.treatments.filter(id=>!next.treatments.includes(id)).map(id=>['treatment',id])
 ]
 const conflicts=new Set<string>(),affected=new Set<string>()
 if(replacement){
   if(owner!=='controlSurface'||!next.active.includes(replacement)||!removed.some(([axis,id])=>axis==='intent'&&id==='accent'))
     conflicts.add('Invalid replacement for Menu and Select')
   else (layer.controlSurface??={}).selectionIntent=replacement
 }
 for(const [axis,id] of removed){
   const matches=(s:string)=>s.replaceAll('.','/').includes('/'+axis+'/'+id+'/')
   const owns=(s:string)=>s.includes(owner)||owner==='controlSurface'&&s.includes('models/surface')
   const inspect=(node:unknown,path:string,facet=false)=>{
     if(typeof node==='string'){
       if(facet&&node===id||matches(node)&&owns(node))conflicts.add(path+' uses '+id)
     }else if(node&&typeof node==='object')for(const [key,child] of Object.entries(node)){
       if(matches(key)&&owns(key))conflicts.add(path+' references '+key)
       inspect(child,path+'.'+key,facet||key===axis||key===axis+'s')
     }
   }
   const {themes}=config
   inspect(themes.surfaceModel?.protectedSources,'Protected paint')
   inspect(config.components.recipeOverrides,'Recipe overrides')
   inspect(config.products,'Local products')
   inspect(input.products,'ProductDS')
   inspect(config.settings?.interaction?.targets,'Platform targets')
   inspect(rev.generation?.components,'Component defaults')
   for(const [key,value] of Object.entries(rev.relative??{})){
     if(matches(key)&&owns(key))affected.add('Dormant · '+key)
     else inspect(value,key)
   }
   if(axis==='intent'&&owner==='controlSurface'){
     for(const [child,role] of Object.entries(rev.input?.intents??{}))
       if(role===id)conflicts.add('inputSurface.'+child+' depends on '+id)
   }
   if(owner==='controlSurface'&&axis==='intent'&&id==='accent')
     affected.add('Menu and Select selection · accent → '+(replacement??'replacement required'))
   affected.add(owner+'.'+axis+'.'+id+' · remove from generated recipes and exports')
 }
 try{
   validateSurfaces(config)
   if(!conflicts.size){
     const registry=readRegistry(config)
     for(const issue of registry.diagnostics)if(issue.severity==='error')conflicts.add(issue.id+' · '+issue.message)
     for(const recipe of registry.componentRecipes??[]){
       for(const path of recipe.tokenRefs.appearance)if(path.includes('/'+owner+'/'))affected.add(recipe.id+' · '+owner)
     }
   }
 }catch(e){conflicts.add((e as Error).message)}
 return {conflicts:[...conflicts],changes:[...affected],candidate:conflicts.size?undefined:config}
}
