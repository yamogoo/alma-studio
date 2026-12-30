import type {StatePatch} from './workbench/product/contracts/applicationState'
import {componentSurface} from './surfaceContract'
import {get,mergeLayer,type Binding,type Call,type Product} from './workbench/product/contracts/model'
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


/** Resolve ProductDS paths through their part or exposed facet before comparing values.
 * Stable IDs occur in intent selections. Calls and part settings use public names. */
function reviewProduct(product:Product,path:string,owner:SurfaceOwner,axis:string,id:string,stable:string,
  conflicts:Set<string>){
 const {definitions}=mergeLayer(product)
 function target(component:string,key:string,values?:Record<string,unknown>,seen=new Set<string>()):boolean{
   const def=get(definitions,component)
   if(!def){
     const intent=axis==='intent'?id:typeof values?.intent==='string'?values.intent:undefined
     return key===axis&&componentSurface(component,intent)===owner
   }
   const address=component+'.'+key
   if(seen.has(address))return false
   seen.add(address)
   const facet=get(def.facets,key)??Object.values(def.facets).find(f=>f.name===key)
   const dest=facet?.target??key
   const dot=dest.indexOf('.')
   const part=def.parts.find(p=>p.id===(dot<0?'root':dest.slice(0,dot)))
   if(part)return target(part.component,dest.slice(dot+1),part.settings,seen)
   return !!def.kitOwner&&target(def.kitOwner,dest,values,seen)
 }
 function check(component:string,key:string,value:unknown,at:string,values?:Record<string,unknown>){
   if(value!==id||!target(component,key,values))return
   const def=get(definitions,component)
   const lock=def&&(get(def.locks,key)??get(def.locks,get(def.facets,key)?.target??''))
   conflicts.add(at+' uses '+id+(lock?' (locked '+lock+')':''))
 }
 function values(component:string,props:Record<string,unknown>|undefined,at:string){
   for(const [key,value] of Object.entries(props??{}))check(component,key,value,at+'.'+key,props)
 }
 function slots(items:Call['slots'],at:string){
   for(const [key,list] of Object.entries(items??{}))list.forEach((item,i)=>{
     const part=at+'.'+key+'.'+i
     values(item.component,item.props,part+'.props')
     slots(item.slots,part+'.slots')
   })
 }
 if(axis==='intent')for(const [key,selection] of Object.entries(product.intents??{})){
   if(componentSurface(key)!==owner)continue
   for(const field of ['supported','defaultIntent'] as const){
     const value=selection[field]
     if(Array.isArray(value)?value.includes(stable):value===stable)
       conflicts.add(path+'.intents.'+key+'.'+field+' uses '+stable)
   }
 }
 for(const [key,app] of Object.entries(product.applications??{})){
   const root=path+'.applications.'+key
   // State IDs are local to one application. Inspect only the fields read by
   // a destination on this surface, including changes made on another screen.
   const fields=new Set(app.bindings.filter(b=>b.direction!=='write'&&target(b.screen,b.property)).map(b=>b.field))
   const patches=(list:StatePatch[]|undefined,at:string)=>{
     list?.forEach((patch,i)=>{
       if(fields.has(patch.field)&&patch.op==='set'&&patch.value===id)
         conflicts.add(at+'.'+i+'.value uses '+id)
     })
   }
   app.schema.fields.forEach(({id:field,source},i)=>{
     if(!fields.has(field)||!('type' in source))return
     const at=root+'.schema.fields.'+i+'.source.'
     if(source.initial===id)conflicts.add(at+'initial uses '+id)
     if(source.choices?.includes(id))conflicts.add(at+'choices uses '+id)
   })
   app.actions.forEach((action,i)=>patches(action.patches,root+'.actions.'+i+'.patches'))
   app.scenarios.forEach((scenario,index)=>{
     patches(scenario.state,root+'.scenarios.'+index+'.state')
     const route=app.router.routes.find(row=>row.id===(scenario.route??app.router.initial))
     if(route)values(route.view,scenario.props,path+'.applications.'+key+'.scenarios.'+index+'.props')
   })
 }
 for(const [suffix,layer] of [['',product],['.extends',product.extends]] as const){
   if(!layer)continue
   for(const group of ['defaults','overrides'] as const)
     for(const [key,entries] of Object.entries(layer[group]))values(key,entries,path+suffix+'.'+group+'.'+key)
   for(const [key,def] of Object.entries(layer.definitions)){
     const at=path+suffix+'.definitions.'+key
     def.parts.forEach((part,i)=>values(part.component,part.settings,at+'.parts.'+i+'.settings'))
     for(const [route,projection] of Object.entries(def.projections??{}))
       check(key,projection.target,projection.value,at+'.projections.'+route+'.value')
     for(const [name,facet] of Object.entries(def.facets)){
       const addr=at+'.facets.'+name
       check(key,name,facet.initial,addr+'.initial')
       facet.choices.forEach((choice,i)=>check(key,name,choice,addr+'.choices.'+i))
     }
     for(const group of ['bindings','variantOverrides'] as const){
       for(const [dest,binding] of Object.entries<Binding>(def[group]??{})){
         const addr=at+'.'+group+'.'+dest
         check(key,dest,binding.fallback,addr+'.fallback')
         binding.map?.forEach((entry,i)=>{
           check(key,dest,entry.to,addr+'.map.'+i+'.to')
           check(key,binding.source,entry.from,addr+'.map.'+i+'.from')
         })
       }
     }
     def.usages?.forEach((usage,i)=>usage.examples.forEach(({definitionId,call},j)=>{
       const addr=at+'.usages.'+i+'.examples.'+j+'.call'
       values(definitionId,call.props,addr+'.props')
       values(definitionId,call.state,addr+'.state')
       slots(call.slots,addr+'.slots')
     }))
   }
 }
}

/** Run only on an explicit review command, outside reactive rendering. Never mutate a pin. */
export function reviewSurfaceSelection(input:RoleScope,owner:SurfaceOwner,selection:SurfaceSelection,replacement?:string){
 const config=structuredClone(input.config)
 const rev=config.themes.revision
 if(rev?.version!==53)throw Error('Choose Core 53 before changing available surfaces')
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
   const inspect=(node:unknown,path:string)=>{
     if(typeof node==='string'){
       if(matches(node)&&owns(node))conflicts.add(path+' uses '+id)
     }else if(node&&typeof node==='object')for(const [key,child] of Object.entries(node)){
       if(matches(key)&&owns(key))conflicts.add(path+' references '+key)
       inspect(child,path+'.'+key)
     }
   }
   const {themes}=config
   inspect(themes.surfaceModel?.protectedSources,'Protected paint')
   inspect(config.components.recipeOverrides,'Recipe overrides')
   inspect(config.products,'Local products')
   const stable=axis==='intent'&&(owner==='controlSurface'||owner==='cardSurface')
     ?intentDefinitions(input.config,owner).find(row=>row.name===id)?.id??id:id
   input.products?.forEach((product,i)=>{
     inspect(product,'ProductDS.'+i)
     reviewProduct(product,'ProductDS.'+i,owner,axis,id,stable,conflicts)
   })
   for(const [appearance,components] of Object.entries(config.components.recipeOverrides?.appearances??{})){
     for(const [name,rules] of Object.entries(components))rules.forEach(({when,locked},i)=>{
       if(when[axis]===id&&componentSurface(name,when.intent)===owner)
         conflicts.add([appearance,name,i,axis].join('.')+' uses '+id+(locked?' (locked)':''))
     })
   }
   inspect(config.settings?.interaction?.targets,'Platform targets')
   if(axis==='intent')for(const [key,selection] of Object.entries(rev.generation?.components??{})){
     if(componentSurface(key)===owner&&(selection.defaultIntent===stable||selection.supported?.includes(stable)))
       conflicts.add('Component defaults.'+key+' uses '+stable)
   }
   for(const [key,value] of Object.entries(rev.relative??{})){
     if(matches(key)&&owns(key))affected.add('Dormant · '+key)
     else inspect(value,key)
   }
   // Input seeds refer to supported roles, independent of control availability.
   // fieldSeeds validates the source when the candidate registry is built.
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
