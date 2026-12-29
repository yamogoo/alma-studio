import {type ThemeBuilderConfig,extendedRoleTokenPath} from './domain'
import {authoredParts} from './themeFacets'
import {createArchetype,customRoot,publicKey} from './themeDefinitions'
import {channelInventory} from './namedChannels'
import {type ThemeDirectory,validateDirectory,treeRoot} from './themeTree'
import {assertFacetOwners,authoredChannelName} from './visualStates'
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
   if(!key.startsWith(customRoot))return key
   const owner=key.split('/').slice(0,3).join('/')
   return (ids.get(owner)??owner)+key.slice(owner.length)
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
 const source=facets[parent].parent?structuredClone(config):config
 if(facets[parent].parent)detach(source,parent)
 const base=source.themes.extended
 const original=base.facets![parent]
 const ids=new Map([[parent,id]])
 for(const role of ext.roles){
   if(customRoot+role.path!==id&&!role.path.startsWith(id.slice(customRoot.length)+'/'))continue
   const path=parent.slice(customRoot.length)+role.path.slice(id.length-customRoot.length)
   const prior=base.roles.find(r=>r.path===path)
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
     for(const [key,values] of Object.entries(rows[state]?.values??{})){
       const local=current.values??={}
       local[key]={...values,...local[key]}
     }
   }
 }
 inheritSettings(source,config,parent,id,ids)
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
 const facets=ext.facets
 const next=structuredClone(directory)
 const container=next.find(item=>item.tokens.includes(id))
 if(!facets||!container||id===treeRoot||candidate.themes.revision?.version!==51)throw Error('Choose an editable archetype')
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
   function allocate(key:string){
     const node=groups.get(key)
     if(node){
       ids.set(key,'group/'+crypto.randomUUID())
       node.tokens.forEach(allocate)
     }else{
       const schema=facets![key]
       if(!schema||!authoredParts(config,key))throw Error('Choose an authored definition · '+key)
       const target=group?prefix+'-'+key.slice(customRoot.length):prefix
       ids.set(key,createArchetype(candidate,group?name+' '+schema.label:name,target))
     }
   }
   allocate(id)
   for(const [old,target] of ids){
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
     if(original.elements)schema.elements=rebase(original.elements,ids)
     else delete schema.elements
     if(original.matrix)schema.matrix={axes:structuredClone(original.matrix.axes),pairs:rebase(original.matrix.pairs,ids)}
     if(original.states)schema.states=rebase(original.states,ids)
     if(linked){
       schema.parent=old
       for(const pair of Object.values(schema.matrix?.pairs??{}))delete pair.copy
       for(const rows of Object.values(schema.states?.rows??{}))
         for(const row of Object.values(rows))delete row.values
     }
     for(const part of authoredParts(snapshot,old)!){
       const table=source.tables![part]
       const key=rebase(part,ids)
       const definition={...structuredClone(table),channels:rebase(table.channels,ids)}
       if(linked)delete definition.names
       ;(ext.tables??={})[key]=definition
       const role=source.roles.find(r=>customRoot+r.path===part)
       if(!role)throw Error('Missing channel definitions '+part)
       const copy=structuredClone(role)
       copy.path=key.slice(customRoot.length)
       copy.id='role-'+crypto.randomUUID()
       copy.channelIds=Object.fromEntries(role.channels.map(k=>[k,crypto.randomUUID()]))
       copy.values=rebase(role.values,ids)
       if(linked)for(const k of role.channels){
          const ref=extendedRoleTokenPath(role,k)
          copy.values[k]={light:ref,dark:ref}
       }
       ext.roles.push(copy)
     }
     if(!linked)inheritSettings(snapshot,candidate,old,target,ids)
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
 const created=new Set(ids.values())
 const owned=(path:string)=>created.has(path.split('/').slice(0,3).join('/'))
 const shared=new Set<string>()
 for(const token of output.theme)if(owned(token.id))
   for(const ref of [token.light.colorRef,token.dark.colorRef])
     if(ref&&!owned(ref))shared.add(ref)
 return {candidate,id:ids.get(id)!,shared:[...shared]}
}
