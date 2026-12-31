import {initialContext,facetSchema,authoredParts,contextPath} from './themeFacets'
import {ALMA_EXTENDED_ROOT,extendedRoleTokenPath,type ThemeBuilderConfig,type ExtendedSemanticRole} from './domain'
import {newRole} from './themeTokens'
import {channelKey,channelInventory,checkConsumers,transferChannelReferences,changeCustomRole,type ChannelKey} from './namedChannels'
import {validMetaName} from './keyColorReference'
import {assertFacetOwners,visualOrder,visualId,editDefinition,facetOwner,scrollRoot,type ArchetypeFacets} from './visualStates'

export function publicKey(value:string){
 const key=value.trim().toLowerCase().replace(/\s+/g,'-')
 if(!validMetaName(key)||key in Object.prototype||['state','intent','treatment','prototype','surface'].includes(key))
   throw Error('Choose a key starting with a letter, using lowercase letters, digits and hyphens')
 return key
}
export const customRoot=ALMA_EXTENDED_ROOT+'/'
export function createArchetype(config:ThemeBuilderConfig,label:string,key=publicKey(label)){
 if(config.themes.revision?.version!==53)throw Error('Editable archetypes require Core 53')
 const id=customRoot+publicKey(key)
 const facets=config.themes.extended.facets??={}
 if(!label.trim()||facets[id]||Object.values(facets).some(item=>item.label?.toLowerCase()===label.trim().toLowerCase())||
  config.themes.extended.roles.some(role=>role.path===key||role.path.startsWith(key+'/')&&facetOwner(config,customRoot+role.path)===customRoot+role.path))throw Error('Empty or duplicate archetype name or key')
 facets[id]={label:label.trim(),elements:[]}
 return id
}
export function createColorToken(config:ThemeBuilderConfig,label:string,reference:string|null){
 if(config.themes.extended.roles.some(role=>role.path.startsWith(publicKey(label)+'/')))
   throw Error('A moved element reserves a path under this key')
 const owner=createArchetype(config,label)
 delete config.themes.extended.facets![owner].elements
 addColorChannel(config,owner,'value',reference)
 return owner
}
export function elementName(config:ThemeBuilderConfig,id:string){
 const name=id.split('/').at(-1)!
 return config.themes.extended.tables?.[id]?.label??(name==='handle'?'Thumb':name[0].toUpperCase()+name.slice(1))
}
export function addElement(config:ThemeBuilderConfig,owner:string,label:string,channels:string[],reference:string|null){
 const key=publicKey(label)
 const extension=config.themes.extended
 const schema:ArchetypeFacets=(extension.facets??={})[owner]??={}
 const id=owner+'/'+key
 if(extension.tables?.[id]?.channels&&!schema.elements?.includes(id))
   throw Error('Element path reserved by '+facetOwner(config,id)+' · '+id)
 const members=schema.elements??(owner===scrollRoot?[owner+'/track',owner+'/thumb']:[])
 if(members.some(member=>member.split('/').at(-1)===key)||members.some(member=>elementName(config,member).toLowerCase()===label.trim().toLowerCase()))
   throw Error('Duplicate element '+label)
 if(!channels.length||new Set(channels).size!==channels.length)throw Error('Choose distinct channels')
 for(const channel of channels)assertAvailable(config,id,storageKey(publicKey(channel)))
 const table=editDefinition(config,id)
 table.label=label.trim()
 schema.elements=[...members,id]
 for(const channel of channels)addColorChannel(config,id,channel,reference)
 assertFacetOwners(config)
 return id
}
function storageKey(channel:string):ChannelKey{
 if(channel==='background'||channel==='foreground'||channel==='border')return channel
 return channelKey('foreground',channel)
}
export function rolePath(config:ThemeBuilderConfig,id:string){
 const key=initialContext(facetSchema(config,id)?.matrix)
 if(key)id+='/'+key
 return id.startsWith(customRoot)?id.slice(customRoot.length):'local/'+id.replace(/^theme\/default\/archetypes\//,'').toLowerCase()
}
/** A named color extension has no implicit component property. Only explicit mappings bind it. */
export function addColorChannel(config:ThemeBuilderConfig,id:string,label:string,reference:string|null){
 const channel=publicKey(label)
 return registerChannel(config,id,channel,reference,storageKey(channel),label)
}

/** Reuse the preset's typed channel and its localized fallback label. */
export function addPresetChannel(config:ThemeBuilderConfig,id:string,channel:string,reference:string){
 const key=channel.replace(/[A-Z]/g,c=>'-'+c.toLowerCase())
 const storage=key.startsWith('border-')?channelKey('border',key.slice(7))
   :key.startsWith('foreground-')?channelKey('foreground',key.slice(11))
   :storageKey(key==='default'?'channel-default':key)
 return registerChannel(config,id,channel,reference,storage)
}

function assertAvailable(config:ThemeBuilderConfig,id:string,key:ChannelKey){
 const retired=config.themes.extended.retiredChannels
 if(!retired)return
 const path=customRoot+rolePath(config,id)+'/'+key
 if(Object.hasOwn(retired,path))throw Error('Retired channel path · '+path+' · choose a new key')
}
function registerChannel(config:ThemeBuilderConfig,id:string,channel:string,reference:string|null,key:ChannelKey,label?:string){
 assertAvailable(config,id,key)
 const table=editDefinition(config,id)
 if(reference===''||table.channels?.[channel]||label&&Object.values(table.names??{}).some(name=>name.toLowerCase()===label.trim().toLowerCase()))
   throw Error('Missing source or duplicate channel '+channel)
 const path=rolePath(config,id)
 const roles=config.themes.extended.roles
 let role:ExtendedSemanticRole|undefined=roles.find(item=>item.path===path)
 if(!role){
   role=newRole(path,elementName(config,id))
   role.channels=[]
   role.values={}
   roles.push(role)
 }
 if(role.interactive||role.channels.includes(key))throw Error('Incompatible or duplicate channel '+key)
 role.channels.push(key)
 ;(role.channelIds??={})[key]=crypto.randomUUID()
 if(reference!==null)role.values[key]={light:reference,dark:reference}
 const token=extendedRoleTokenPath(role,key)
 ;(table.channels??={})[channel]=token
 if(label&&!['background','foreground','border','value'].includes(channel))(table.names??={})[channel]=label.trim()
 if(reference!==null)channelInventory(config)
 return token
}
export function removeElement(input:ThemeBuilderConfig,id:string,consumers?:unknown){
 const owner=facetOwner(input,id)
 const schema=input.themes.extended.facets?.[owner]
 if(!schema||!authoredParts(input,owner)?.includes(id))throw Error('Review required bindings for '+id)
 const role=input.themes.extended.roles.find(row=>row.path===rolePath(input,id))
 if(!role)throw Error('Missing authoring source for '+id)
 const candidate=structuredClone(input)
 const facets=candidate.themes.extended.facets![owner]
 const table=candidate.themes.extended.tables![id]
 const projected:string[]=[]
 // Remove internal edges first. Disabled state rows can still be sources for a saved edit.
 for(const context of Object.keys(facets.matrix?.pairs??{'':{}})){
   const part=context?id+'/'+context:id
   if(facets.states?.rows)delete facets.states.rows[part]
   for(const base of Object.values(table.channels??{})){
     const copy=facets.matrix?.pairs[context]?.copy
     if(copy)delete copy[base]
     for(const state of visualOrder)projected.push(visualId(contextPath(base,context),state))
   }
 }
 if(facets.elements)facets.elements=facets.elements.filter(item=>item!==id)
 else delete candidate.themes.extended.facets![owner]
 delete candidate.themes.extended.tables![id]
 checkConsumers(projected,consumers)
 transferChannelReferences(candidate,projected)
 const config=changeCustomRole(candidate,role.id,null,consumers)
 assertFacetOwners(config)
 return config
}
