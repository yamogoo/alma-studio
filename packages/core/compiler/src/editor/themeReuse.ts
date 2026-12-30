import {type ThemeBuilderConfig,extendedRoleTokenPath} from './domain'
import {authoredParts,facetOwner,scrollRoot,baseElement,facetCoordinates,activeContext,ownsFacetPath} from './themeFacets'
import {createArchetype,rolePath,customRoot,publicKey,elementName,addElement} from './themeDefinitions'
import {channelInventory} from './namedChannels'
import {type ThemeDirectory,validateDirectory,treeRoot} from './themeTree'
import {assertFacetOwners,authoredChannelName,editDefinition,definitionPaths,type ArchetypeFacets} from './visualStates'
import {presetRoot,projectPresets} from './presetReuse'
import {generateTokenDocument} from './tokenIo'

interface ReuseRequest {
 config:ThemeBuilderConfig
 directory:ThemeDirectory
 id:string
 action:'duplicate'|'extend'|'detach'
 label?:string
}

/** Only rebase binding records. Authored labels and opaque metadata are never path substitutions. */
function rebase<T>(source:T,ids:Map<string,string>):T {
 function path(key:string){
   if(ids.has(key))return ids.get(key)!
   if(!key.startsWith(customRoot)&&!key.startsWith(scrollRoot+'/'))return key
   for(const [from,to] of ids)if(key===from||key.startsWith(from+'/'))return to+key.slice(from.length)
   return key
 }
 function visit(value:unknown):unknown{
   if(typeof value==='string')return path(value)
   if(Array.isArray(value))return value.map(visit)
   if(!value||typeof value!=='object')return value
   return Object.fromEntries(Object.entries(value).map(([k,v])=>[path(k),visit(v)]))
 }
 return visit(source) as T
}

function inheritSettings(source:ThemeBuilderConfig,config:ThemeBuilderConfig,from:string,to:string,ids:Map<string,string>){
 function transfer<T extends object>(records:Record<string,T>|undefined,output:Record<string,T>={}){
   let changed=false
   for(const [key,value] of Object.entries(records??{})){
     if(!key.startsWith(from+'/'))continue
     const dest=to+key.slice(from.length)
     output[dest]={...rebase(value,ids),...output[dest]}
     changed=true
   }
   return changed?output:undefined
 }
 const {themes}=config
 for(const [name,patch] of Object.entries(source.themes.revision?.appearanceBindings??{})){
   const records=themes.revision!.appearanceBindings??={}
   const output=transfer(patch,records[name])
   if(output)records[name]=output
 }
 const relative=transfer(source.themes.revision?.relative,themes.revision!.relative)
 if(relative)themes.revision!.relative=relative
 transfer(source.themes.transparency.overrides,themes.transparency.overrides)
 const states=transfer(source.themes.stateOverrides,themes.stateOverrides)
 if(states)themes.stateOverrides=states
}

function detach(config:ThemeBuilderConfig,id:string){
 const ext=config.themes.extended
 const facets=ext.facets!
 const schema=facets[id]
 const parent=schema.parent
 if(!parent)throw Error('Missing parent for '+id)
 // Resolve on a snapshot. Mutate only the requested descendant.
 if(parent.startsWith(presetRoot)){
   projectPresets(structuredClone(config),config,new Map([[parent,id]]),false,new Map(),true)
   delete schema.parent
   return
 }
 const source=facets[parent].parent?structuredClone(config):config
 if(facets[parent].parent)detach(source,parent)
 const base=source.themes.extended
 const original=base.facets![parent]
 const ids=new Map<string,string>()
 for(const part of authoredParts(config,id)!){
   const originalPart=baseElement(config,id,part)
   if(originalPart)ids.set(originalPart,part)
 }
 for(const role of ext.roles){
   const key=authoredParts(config,id)!.find(part=>rolePath(config,part)===role.path)
   if(!key)continue
   const path=baseElement(config,id,key)
   const prior=path&&base.roles.find(r=>r.path===rolePath(source,path))
   if(!prior)continue
   for(const key of role.channels){
     if(prior.values[key])role.values[key]=rebase(prior.values[key],ids)
   }
 }
 for(const [key,pair] of Object.entries(original.matrix?.pairs??{})){
   const current=schema.matrix?.pairs[key]
   if(current&&pair.copy)current.copy={...rebase(pair.copy,ids),...current.copy}
 }
 for(const [part,rows] of Object.entries(rebase(original.states?.rows??{},ids))){
   for(const state of Object.keys(rows) as (keyof typeof rows)[]){
     const current=schema.states?.rows?.[part]?.[state]
     if(!current)continue
     if(rows[state]?.copy)current.copy={...rows[state].copy,...current.copy}
     for(const [key,values] of Object.entries(rows[state]?.values??{})){
       const local=current.values??={}
       local[key]={...values,...local[key]}
     }
   }
 }
 for(const [from,to] of ids)inheritSettings(source,config,from,to,ids)
 for(const part of authoredParts(config,id)!){
   const table=ext.tables![part]
   for(const channel of Object.keys(table.channels??{})){
     const name=authoredChannelName(config,part,channel)
     if(name!==undefined)(table.names??={})[channel]=name
   }
 }
 delete schema.parent
}

export function reuseTheme({config,directory,id,action,label=''}:ReuseRequest){
 validateDirectory(directory)
 assertFacetOwners(config)
 const candidate=structuredClone(config)
 const ext=candidate.themes.extended
 const facets=ext.facets??={}
 const next=structuredClone(directory)
 const container=next.find(item=>item.tokens.includes(id))
 if(!facets||!container||id===treeRoot||candidate.themes.revision?.version!==52)throw Error('Choose an editable archetype')
 const ids=new Map<string,string>()
 const groups=new Map(next.map(g=>[g.id,g]))
 const linked=action==='extend'
 if(action==='detach'){
   detach(candidate,id)
   ids.set(id,id)
 }else{
   const name=label.trim()
   const prefix=publicKey(name)
   const group=groups.has(id)
   if(group&&linked)throw Error('Select one archetype to extend')
   if(container.tokens.some(key=>(groups.get(key)?.label??facets[key]?.label)?.toLowerCase()===name.toLowerCase()))
     throw Error('Duplicate name '+name)
   const presets=new Map<string,string>()
   function allocate(key:string){
     const node=groups.get(key)
     if(node){
       ids.set(key,'group/'+crypto.randomUUID())
       node.tokens.forEach(allocate)
     }else if(key.startsWith('archetypes/')){
       const owner='theme/default/'+key
       const title=key.slice('archetypes/'.length)
       const keyName=group?prefix+'-'+title.toLowerCase():prefix
       const target=createArchetype(candidate,group?name+' '+(facets[owner]?.label??title):name,keyName)
       ids.set(key,target)
       presets.set(owner,target)
     }else{
       const schema=facets![key]
       if(!schema||!authoredParts(config,key))throw Error('Choose an authored definition · '+key)
       const target=group?prefix+'-'+key.slice(customRoot.length):prefix
       ids.set(key,createArchetype(candidate,group?name+' '+schema.label:name,target))
     }
   }
   allocate(id)
   // Only rebase the copied members. A former prefix may now contain
   // independently owned elements in other archetypes.
   const parts=new Map<string,string>()
   for(const [old,target] of ids){
     for(const part of authoredParts(config,old)??[]){
       const key=part===old?target:part.startsWith(old+'/')?target+part.slice(old.length):target+'/'+part.split('/').at(-1)
       if(ext.tables?.[key])throw Error('Element path reserved · '+key)
       parts.set(part,key)
     }
   }
   if(presets.size)projectPresets(config,candidate,presets,linked,parts)
   for(const [old,target] of ids){
     if(old.startsWith('archetypes/'))continue
     const group=groups.get(old)
     if(group){
       next.push({id:target,label:old===id?name:group.label,tokens:group.tokens.map(key=>ids.get(key)!)})
       continue
     }
     const snapshot=!linked&&facets[old].parent?structuredClone(config):config
     if(!linked&&facets[old].parent)detach(snapshot,old)
     const source=snapshot.themes.extended
     const original=source.facets![old]
     const schema=facets[target]
     if(original.elements)schema.elements=rebase(original.elements,parts)
     else delete schema.elements
     if(original.matrix)schema.matrix={...structuredClone(original.matrix),pairs:rebase(original.matrix.pairs,parts)}
     if(original.states)schema.states=rebase(original.states,parts)
     if(linked){
       schema.parent=old
       for(const pair of Object.values(schema.matrix?.pairs??{}))delete pair.copy
       for(const rows of Object.values(schema.states?.rows??{}))
         for(const row of Object.values(rows)){delete row.values;delete row.copy}
     }
     for(const part of authoredParts(snapshot,old)!){
       const table=source.tables![part]
       const key=parts.get(part)!
       const definition={...structuredClone(table),channels:rebase(table.channels,parts)}
       if(linked)delete definition.names
       ;(ext.tables??={})[key]=definition
       const role=source.roles.find(r=>r.path===rolePath(snapshot,part))
       if(!role)throw Error('Missing channel definitions '+part)
       const copy=structuredClone(role)
       copy.path=rolePath(candidate,key)
       copy.id='role-'+crypto.randomUUID()
       copy.channelIds=Object.fromEntries(role.channels.map(k=>[k,crypto.randomUUID()]))
       copy.values=rebase(role.values,parts)
       if(linked)for(const k of role.channels){
          const ref=extendedRoleTokenPath(role,k)
          copy.values[k]={light:ref,dark:ref}
       }
       ext.roles.push(copy)
     }
     if(!linked)for(const part of authoredParts(snapshot,old)!)inheritSettings(snapshot,candidate,part,parts.get(part)!,parts)
   }
   container.tokens.splice(container.tokens.indexOf(id)+1,0,ids.get(id)!)
 }
 validateDirectory(next)
 ;(ext.organization??={version:1,sections:[]}).archetypes=next
 channelInventory(candidate)
 assertFacetOwners(candidate)
 const output=generateTokenDocument(candidate,false)
 const errors=output.issues.filter(issue=>issue.severity==='error')
 if(errors.length)throw Error(errors.map(issue=>issue.path+' · '+issue.message).join('\n'))
 const created=[...ids.values()].filter(id=>id.startsWith(customRoot))
 const owned=(path:string)=>created.some(id=>ownsFacetPath(candidate,id,path))
 const shared=new Set<string>()
 for(const token of output.theme)if(owned(token.id))
   for(const ref of [token.light.colorRef,token.dark.colorRef])
     if(ref&&!owned(ref))shared.add(ref)
 return {candidate,id:ids.get(id)!,shared:[...shared]}
}

export type ElementEdit='rename'|'reset'|'up'|'down'|'duplicate'

/** Prepare an isolated candidate for the existing visual-state review and history command. */
export function editElement(input:ThemeBuilderConfig,id:string,action:ElementEdit,name=''){
 const owner=facetOwner(input,id)
 const config=structuredClone(input)
 const ext=config.themes.extended
 const members=authoredParts(config,owner)??definitionPaths(owner,config.themes.aliases.map(a=>a.exportId??a.id))
 const index=members.indexOf(id)
 if(config.themes.revision?.version!==52||owner===id||index<0)throw Error('Missing element '+id)
 const schema:ArchetypeFacets=(ext.facets??={})[owner]??={}
 if(action==='up'||action==='down'){
   const next=index+(action==='up'?-1:1)
   if(!members[next])throw Error('No adjacent element')
   members.splice(index,1)
   members.splice(next,0,id)
   schema.elements=members
 }else{
   const table=editDefinition(config,id)
   if(action==='reset')delete table.label
   const label=action==='reset'?elementName(config,id):name.trim()
   if(!label)throw Error('Enter an element name')
   if(members.some(key=>(key!==id||action==='duplicate')&&elementName(config,key).trim().toLowerCase()===label.toLowerCase()))
     throw Error('Element name already used')
   if(action==='rename')table.label=label
   if(action==='duplicate')id=duplicateElement(config,owner,schema,id,index,label)
 }
 assertFacetOwners(config)
 return {config,id}
}

// A preset element's public aliases and its local extensions can have
// different storage prefixes. Copy both into one independently owned role.
function duplicateElement(config:ThemeBuilderConfig,owner:string,schema:ArchetypeFacets,id:string,index:number,label:string){
 const ext=config.themes.extended
 const table=ext.tables![id]
 const source=schema.parent?structuredClone(config):config
 if(schema.parent)detach(source,owner)
 const original=source.themes.extended
 const channels={...table.channels}
 const presets=new Map<string,typeof config.themes.aliases[number]>()
 for(const alias of source.themes.aliases){
   if(!alias.exportId?.startsWith(id+'/'))continue
   const channel=alias.exportId.slice(id.length+1)
   channels[channel]=alias.exportId
   presets.set(alias.exportId,alias)
 }
 const keys=Object.keys(channels)
 const target=addElement(config,owner,label,keys,channels[keys[0]])
 const inventory=channelInventory(config)
 const copy=editDefinition(config,target)
 copy.label=label
 delete copy.names
 const ids=new Map<string,string>()
 for(const channel of keys){
   const base=channels[channel],dest=copy.channels![channel]
   const from=base.slice(0,base.lastIndexOf('/'))
   const to=dest.slice(0,dest.lastIndexOf('/'))
   ids.set(from,to)
   const name=authoredChannelName(source,id,channel)
   if(name!==undefined)(copy.names??={})[channel]=name
 }
 for(const channel of keys){
   const base=channels[channel],dest=copy.channels![channel]
   const entry=inventory.get(base)
   const role=original.roles.find(r=>r.id===entry?.roleId)
   const binding=inventory.get(dest)!
   const next=ext.roles.find(r=>r.id===binding.roleId)!
   const value=entry?role?.values[entry.key]:presets.get(base)
   if(!value)throw Error('Missing channel binding '+base)
   const {light,dark,lightOpacityRef,darkOpacityRef}=value
   next.values[binding.key]=rebase({light,dark,lightOpacityRef,darkOpacityRef},ids)
   if(role?.effect)next.effect=structuredClone(role.effect)
   if(entry&&role?.channelEffects?.[entry.key])(next.channelEffects??={})[binding.key]=structuredClone(role.channelEffects[entry.key]!)
 }
 const facets=original.facets![owner]
 for(const [part,rows] of Object.entries(facets.states?.rows??{})){
   if(part===id||part.startsWith(id+'/'))schema.states!.rows![target+part.slice(id.length)]=rebase(rows,ids)
 }
 for(const [context,pair] of Object.entries(facets.matrix?.pairs??{})){
   for(const base of Object.values(channels)){
     if(pair.copy?.[base]){
       const targetPair=schema.matrix!.pairs[context]
       ;(targetPair.copy??={})[rebase(base,ids)]=rebase(pair.copy[base],ids)
     }
   }
 }
 for(const [from,to] of ids)inheritSettings(source,config,from,to,ids)
 channelInventory(config)
 const ordered=schema.elements!
 ordered.splice(ordered.indexOf(target),1)
 ordered.splice(index+1,0,target)
 return target
}

/** Prepare an identity-preserving transfer. Only the two membership lists
 * and the element's authored state rows and snapshots may change. */
export function moveElement(input:ThemeBuilderConfig,id:string,destination:string){
 assertFacetOwners(input)
 const owner=facetOwner(input,id)
 const config=structuredClone(input)
 const {facets,tables}=config.themes.extended
 const from=facets?.[owner],to=facets?.[destination]
 if(config.themes.revision?.version!==52||owner===destination||
    !owner.startsWith(customRoot)||!destination.startsWith(customRoot)||
    !from?.elements?.includes(id)||!to?.elements||!tables?.[id]?.channels)
   throw Error('Choose a different editable multipart archetype')
 if(from.parent||to.parent||Object.values(facets!).some(f=>f.parent===owner||f.parent===destination))
   throw Error('Detach linked archetypes before moving '+id)
 const key=id.split('/').at(-1)
 const title=elementName(config,id)
 if(to.elements.some(part=>part.split('/').at(-1)===key||elementName(config,part).trim().toLowerCase()===title.trim().toLowerCase()))
   throw Error('Element name or key already used · '+title)
 const channels=Object.values(tables[id].channels!)
 const prior=facetCoordinates(config,id)
 const empty=!to.elements.length&&!to.matrix&&!to.states
 if(empty){
   if(from.matrix){
     to.matrix=structuredClone(from.matrix)
     for(const pair of Object.values(to.matrix.pairs))delete pair.copy
   }
   if(from.states)to.states={enabled:from.states.enabled,active:[...from.states.active]}
 }
 const mismatch=(tuple:string)=>new Error('Incompatible destination for '+id+' · '+tuple+' · '+channels.join(', '))
 for(const state of from.states?.active??[]){
   if(!to.states?.active.includes(state)||from.states?.enabled!==to.states.enabled)throw mismatch(state)
 }
 for(const [context,pair] of Object.entries(from.matrix?.pairs??{})){
   const target=to.matrix?.pairs[context]
   if(!target||target.parent!==pair.parent||activeContext(from.matrix!,context)!==activeContext(to.matrix!,context))
     throw mismatch(context||'Default')
   for(const base of channels){
     if(!pair.copy?.[base])continue
     ;(target.copy??={})[base]=pair.copy[base]
     delete pair.copy[base]
   }
 }
 let rows=0
 for(const [part,values] of Object.entries(from.states?.rows??{})){
   if(part!==id&&!part.startsWith(id+'/'))continue
   if(!to.states||to.states.rows?.[part])throw mismatch(part)
   ;(to.states.rows??={})[part]=values
   delete from.states!.rows![part]
   rows++
 }
 from.elements.splice(from.elements.indexOf(id),1)
 to.elements.push(id)
 assertFacetOwners(config)
 const next=facetCoordinates(config,id)
 const diff=[(from.label??owner)+' → '+(to.label??destination),
   prior.length+' → '+next.length+' coordinates · '+rows+' state records',
   ...next.map(({key,state})=>(key||'Default')+' / '+state+
     (prior.some(old=>old.key===key&&old.state===state)?' · retained':' · destination inheritance')),
   ...channels.map(path=>'Reserved · '+path)]
 return {config,id,diff}
}

/** Duplicate only the selected coordinate, including state policies and
 * appearance-specific bindings. Keep all external typed references intact. */
export function copyCoordinateSettings(config:ThemeBuilderConfig,owner:string,from:string,to:string){
 const facet=config.themes.extended.facets?.[owner]
 if(!facet?.matrix||from===to||!activeContext(facet.matrix,from)||!activeContext(facet.matrix,to))
   throw Error('Choose two active combinations')
 const policy=facet.states?.rows
 const parts=authoredParts(config,owner)??(owner===scrollRoot?[owner+'/track',owner+'/thumb']:[owner])
 for(const part of parts){
   const source=part+(from?'/'+from:'')
   const dest=part+(to?'/'+to:'')
   const ids=new Map([[source,dest]])
   if(policy?.[source])policy[dest]=rebase(policy[source],ids)
   function copy<T>(records:Record<string,T>|undefined){
     for(const [path,value] of Object.entries(records??{})){
       if(!path.startsWith(source+'/'))continue
       const suffix=path.slice(source.length+1)
       if(!/^(?:state\/[^/]+\/)?[^/]+$/.test(suffix))continue
       records![dest+'/'+suffix]=structuredClone(value)
     }
   }
   for(const binding of Object.values(config.themes.revision?.appearanceBindings??{}))copy(binding)
   copy(config.themes.revision?.relative)
   copy(config.themes.transparency.overrides)
   copy(config.themes.stateOverrides)
 }
}
