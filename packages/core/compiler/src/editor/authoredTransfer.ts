import {latestCoreRevision} from '@alma-tokens/tokens/recipe-facets'
import {authoringIndex,blankProject,mapTokenRow,validateTokenProject,type TokenProject} from './tokenProject'
import {axisMembers,axisKey,declaredAxes,writeAxes} from './dtcg/authoredContexts'
import {tokenArchetypes,setTokenArchetype} from './dtcg/authoredTables'
import {makeAuthoredToken} from './dtcg/authoredModel'
import {put} from './dtcg/graph'
import {EXTENSION,isObject,type Document} from './dtcg/types'
import {generationRecords} from './dtcg/generation'

function fields(value:object,keys:string[],path:string){
 for(const key of Object.keys(value))if(!keys.includes(key))throw Error('Unsupported transfer field '+path+'.'+key)
}
// v1 stores token descriptions and organization, but no group metadata or
// empty public paths. List all unsupported paths before handing out any bytes.
function checkTransferMetadata(document:Document){
 const losses:string[]=[]
 function visit(node:Document,path:string){
  const token='$value' in node||'$ref' in node
  if(node.$deprecated!==undefined)losses.push(path+'.$deprecated')
  if(!token){
   for(const key of ['$description','$type'])if(node[key]!==undefined)losses.push(path+'.'+key)
  }
  if(isObject(node.$extensions)){
   for(const [key,data] of Object.entries(node.$extensions)){
    if(key!==EXTENSION)losses.push(path+'.$extensions.'+key)
    else if(!token&&isObject(data))for(const field of Object.keys(data))
     if(path!=='tokens'||!['axes','archetypes','generation'].includes(field))losses.push(path+'.$extensions.'+key+'.'+field)
   }
  }
  if(token)return
  let empty=true
  for(const [name,child] of Object.entries(node))if((!name.startsWith('$')||name==='$root')&&isObject(child)){
   empty=false
   visit(child,path+'.'+name)
  }
  if(empty&&path!=='tokens')losses.push(path+' (empty group)')
 }
 visit(document,'tokens')
 if(losses.length)throw Error('Unsupported transfer fields · '+losses.join(', ')+'. These would be lost in core.tokens v1. Save the project or use editable Alma DTCG.')
}
function inventory(p:TokenProject){
 const {tokens}=authoringIndex(p)
 return {format:'core.tokens',version:1,schemaVersion:p.organization.version,semanticCoreVersion:latestCoreRevision,
  definitions:{organization:p.organization,axes:declaredAxes(p.authoredTokens),archetypes:tokenArchetypes(p.authoredTokens)},
  tokens:[...tokens.values()].map(({path,row,info})=>({path,info,value:row.$value,description:row.$description}))}
}
type File=ReturnType<typeof inventory>
export function authoredTransfer(p:TokenProject){
 validateTokenProject(p)
 checkTransferMetadata(p.authoredTokens)
 // Parameters and generator ownership are private to the authoring document.
 // Transfer their accepted outputs and explicit overrides as ordinary tokens.
 for(const record of generationRecords(p.authoredTokens))if(record.keep&&!record.outputs.length&&!record.detached.length)
  throw Error('Missing committed outputs for '+record.id)
 return inventory(p)
}

export function stageAuthoredTransfer(file:File,enabled:boolean,ids=new Map<string,string>()){
 if(file.format!=='core.tokens'||file.version!==1||file.schemaVersion!==1||file.semanticCoreVersion!==latestCoreRevision)
  throw Error('Expected core.tokens v1 for Core '+latestCoreRevision)
 fields(file,['format','version','schemaVersion','semanticCoreVersion','definitions','tokens'],'file')
 const {organization,axes,archetypes}=file.definitions
 fields(file.definitions,['organization','axes','archetypes'],'definitions')
 fields(organization,['version','groups'],'organization')
 if(organization.version!==1||!Array.isArray(organization.groups)||!Array.isArray(file.tokens)||!Array.isArray(axes)||!Array.isArray(archetypes))
  throw Error('Invalid authored definitions')
 const config=blankProject(enabled)
 function fresh(id:string){
  if(typeof id!=='string'||!id.trim()||ids.has(id))throw Error('Duplicate or invalid transfer identity '+id)
  const next=crypto.randomUUID()
  ids.set(id,next)
  return next
 }
 function mapped(id:string){
  const next=ids.get(id)
  if(!next)throw Error('Missing transfer identity '+id)
  return next
 }
 for(const group of organization.groups){
  fields(group,['id','label','kind','tokens','rule'],'group')
  group.id=fresh(group.id)
 }
 for(const {info} of file.tokens)fresh(info.id)
 for(const group of organization.groups)group.tokens=group.tokens.map(mapped)
 config.organization=organization
 const owners=new Map<string,string>()
 for(const axis of axes){
  fields(axis,['id','label','kind','options',...axis.kind==='foundation'?['roles']:[]],'axis')
  axis.id=fresh(axis.id)
  for(const option of axis.options){
   fields(option,['id','label',...axis.kind==='platform'?['units','settings']:axis.kind==='appearance'?['owner','sections']:[]],'option')
   option.id=fresh(option.id)
  }
  if(axis.kind==='foundation'&&axis.roles)axis.roles=axis.roles.map(mapped)
  if(axis.kind==='platform')for(const item of axis.options){
   fields(item.settings,['name','interaction'],'target')
   if(item.settings.interaction)fields(item.settings.interaction,['minTargetSize'],'interaction')
  }
  if(axis.kind==='appearance')for(const {owner} of axis.options){
   fields(owner,['id','label'],'theme')
   const id=owner.id
   if(!owners.has(id))owners.set(id,fresh(id))
   owner.id=owners.get(id)!
  }
 }
 writeAxes(config.authoredTokens,axes)
 for(const table of archetypes){
  fields(table,['id','label','kind','matrix','elements','states'],'archetype')
  const old=table.id
  table.id=fresh(old)
  if(table.states){
   fields(table.states,['enabled','active'],'states')
   for(const state of table.states.active){
    const key=old+'/state/'+state
    if(ids.has(key))throw Error('Conflicting state '+key)
    ids.set(key,table.id+'/state/'+state)
   }
  }
  fields(table.matrix,['version','axes','pairs'],'matrix')
  for(const dimension of Object.values(table.matrix.axes))if(dimension)fields(dimension,['initial','choices','labels','display','inactive'],'facet')
  for(const pair of Object.values(table.matrix.pairs)){
   fields(pair,['intent','treatment','parent','rowId',...Object.keys(table.matrix.axes)],'pair')
   if(pair.rowId)pair.rowId=fresh(pair.rowId)
  }
  table.elements=Object.fromEntries(Object.entries(table.elements).map(([id,element])=>{
   fields(element,['label','channels'],'element')
   for(const [key,value] of Object.entries(element.channels))element.channels[key]=mapped(value)
   return [fresh(id),element]
  }))
  setTokenArchetype(config.authoredTokens,table)
 }
 for(const item of file.tokens){
  const {path,info,value,description}=item
  fields(item,['path','info','value','description'],'token')
  fields(info,['id','label','semanticType','layer','modes','geometry','stopIds','stopOpacities','typography','negativeSpacing'],path)
  if(info.semanticType==='assetReference')throw Error('External resource at '+path)
  info.id=mapped(info.id)
  if(info.stopIds)info.stopIds=info.stopIds.map(fresh)
  if(info.modes)info.modes=Object.fromEntries(Object.entries(info.modes).map(([key,v])=>[axisKey(axisMembers(key).map(mapped)),v]))
  const row=mapTokenRow(makeAuthoredToken(info,value),new Map(),ids)
  if(description!==undefined)row.$description=description
  put(config.authoredTokens,path,row)
 }
 validateTokenProject(config)
 return {config,count:file.tokens.length}
}
