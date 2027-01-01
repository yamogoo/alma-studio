import {assertCurrentCore,latestCoreRevision} from '@alma-tokens/tokens/recipe-facets'
import {tokenTypes,type TokenTypeId} from '@alma-tokens/core-tokens'
import {setTokenArchetype,validateTokenArchetypes,type TokenArchetype} from './dtcg/authoredTables'
import {declaredAxes,writeAxes,axisMembers,reviewContexts,type AuthoringAxis} from './dtcg/authoredContexts'
import {checkGeneration} from './dtcg/generation'
import {validateMembership} from './themeTree'
import {bindingIssue,authoredConsumerLookup,editAuthored,makeAuthoredToken,referenceAt,resolveAuthored,tokenInfo,type AuthoringInfo} from './dtcg/authoredModel'
import {flatten,lookup,put,stableJson,traceDependencies} from './dtcg/graph'
import {EXTENSION,isObject,type Document,type Token} from './dtcg/types'
import {compileAuthoredWeb,webProfile} from './dtcg/authoredWeb'

export interface AuthoringRule {
 types?:TokenTypeId[]
 units?:string[]
 minimum?:number
 maximum?:number
 step?:number
}
export interface AuthoringGroup {
 kind:'layer'|'group'
 id:string
 label:string
 tokens:string[]
 rule?:AuthoringRule
}
export interface TokenProject {
 starter:'blank'
 themes:{revision:{version:typeof latestCoreRevision}}
 components:{consumerScope:'disconnected'}
 platform:{enabled:boolean}
 organization:{version:1;groups:AuthoringGroup[]}
 authoredTokens:Document
}
export function blankProject(enabled=false):TokenProject {
 if(typeof enabled!=='boolean')throw Error('Invalid Platform activation')
 return {starter:'blank',themes:{revision:{version:latestCoreRevision}},components:{consumerScope:'disconnected'},
  platform:{enabled},organization:{version:1,groups:[]},authoredTokens:{}}
}
export function isTokenProject(input:unknown):input is TokenProject{
 return isObject(input)&&input.starter==='blank'
}

const root='@root'
const reserved=new Set(['__proto__','constructor','prototype',root])
export const authoringDepth=64
function key(id:string){
 if(typeof id!=='string'||!id.trim()||reserved.has(id))throw Error('Invalid identifier '+String(id))
 return id
}
function outputPath(path:string){
 const parts=path.split('.')
 if(parts.length>authoringDepth||parts.some((part,i)=>key(part).trim()!==part||/[{}]/.test(part)||
  part.startsWith('$')&&!(part==='$root'&&i===parts.length-1)))throw Error('Invalid public path '+path)
}
function label(value:string){
 if(typeof value!=='string'||!value.trim())throw Error('Enter a name')
 return value.trim()
}
function entries(doc:Document){
 const result=new Map<string,{path:string;row:Token;info:AuthoringInfo}>()
 for(const [path,row] of flatten(doc)){
  outputPath(path)
  const info=tokenInfo(path,row)
  const meta=row.$extensions?.[EXTENSION]
  if(!isObject(meta)||meta.id!==info.id)throw Error(path+' · Assign an ID during import')
  if(result.has(key(info.id)))throw Error('Duplicate identity '+info.id)
  result.set(info.id,{path,row,info})
 }
 return result
}
function checkRules(groups:AuthoringGroup[]){
 let min=-Infinity,max=Infinity
 let types:string[]|undefined,units:string[]|undefined
 const intersect=(a:string[]|undefined,b:string[])=>a?a.filter(v=>b.includes(v)):b
 for(const {rule} of groups){
  if(!rule)continue
  if(!isObject(rule as unknown)||Object.keys(rule).some(k=>!['types','units','minimum','maximum','step'].includes(k))||
   [rule.minimum,rule.maximum,rule.step].some(v=>v!==undefined&&!Number.isFinite(v))||
   rule.step!==undefined&&rule.step<=0)throw Error('Invalid constraint')
  if(rule.types!==undefined){
   if(!Array.isArray(rule.types)||rule.types.some(t=>!Object.hasOwn(tokenTypes,t)))throw Error('Invalid type constraint')
   types=intersect(types,rule.types)
  }
  if(rule.units!==undefined){
   if(!Array.isArray(rule.units)||rule.units.some(u=>typeof u!=='string'||!u))throw Error('Invalid unit constraint')
   units=intersect(units,rule.units)
  }
  min=Math.max(min,rule.minimum??-Infinity)
  max=Math.min(max,rule.maximum??Infinity)
 }
 if(min>max||types?.length===0||units?.length===0)throw Error('Conflicting rules · '+groups.map(g=>g.id).join(' → '))
}
function checkValue(group:AuthoringGroup,info:AuthoringInfo,value:unknown,path:string){
 const r=group.rule!
 const n=isObject(value)?value.value:value
 if(r.types&&!r.types.includes(info.semanticType)||r.units&&(!isObject(value)||!r.units.includes(String(value.unit)))||
   (r.minimum!==undefined||r.maximum!==undefined||r.step!==undefined)&&
   (typeof n!=='number'||n<(r.minimum??-Infinity)||n>(r.maximum??Infinity)||
    r.step!==undefined&&Math.abs(n/r.step-Math.round(n/r.step))>1e-8))
  throw Error(path+' · violates '+group.label+' ('+group.id+') '+JSON.stringify(r))
}

/** One membership list. Layers are ordered by their occurrence, groups by their parent's list. */
export function authoringIndex(project:TokenProject){
 const {groups}=project.organization
 const byId=new Map(groups.map(g=>[key(g.id),g]))
 const layers=groups.filter(g=>g.kind==='layer').map(g=>g.id)
 const tokens=entries(project.authoredTokens)
 const parents=new Map<string,string>()
 for(const g of groups){
  if(tokens.has(g.id)||!['group','layer'].includes(g.kind))throw Error('Invalid container '+g.id)
  if(!Array.isArray(g.tokens))throw Error('Invalid children '+g.id)
  for(const id of g.tokens)parents.set(id,g.id)
 }
 validateMembership([{id:root,label:root,tokens:layers},...groups],id=>byId.has(id),id=>{
  if(!tokens.has(id))throw Error('Missing token '+id)
 })
 for(const id of tokens.keys())if(!parents.has(id))throw Error('Orphan token '+id)
 function ancestors(id:string){
  const branch:AuthoringGroup[]=[]
  let parent=parents.get(id)
  while(parent){
   if(branch.length>=authoringDepth)throw Error('Tree depth exceeds '+authoringDepth+' at '+id)
   branch.unshift(byId.get(parent)!)
   parent=parents.get(parent)
  }
  return branch
 }
 function name(id:string){
  const token=tokens.get(id)
  return label(byId.get(id)?.label??token?.info.label??token?.path.split('.').at(-1)??'')
 }
 for(const g of groups){
  const branch=ancestors(g.id)
  if(branch.length>=authoringDepth)throw Error('Tree depth exceeds '+authoringDepth)
  checkRules([...branch,g])
 }
 for(const ids of [layers,...groups.map(g=>g.tokens)]){
  const names=new Set<string>()
  for(const id of ids){
   const text=name(id).toLowerCase()
   if(names.has(text))throw Error('Duplicate name '+text)
   names.add(text)
  }
 }
 return {byId,layers,tokens,parents,ancestors,name}
}

type Index=ReturnType<typeof authoringIndex>
type Foundation=Extract<AuthoringAxis,{kind:'foundation'}>

/** Explicit role IDs only. Values are ordinary authored aliases in the profile scope. */
function validateFoundation(axis:Foundation,index:Index){
 const roles=axis.roles??[]
 if(!Array.isArray(roles)||new Set(roles).size!==roles.length)throw Error('Invalid Foundation roles')
 const paths=new Map([...index.tokens.values()].map(entry=>[entry.path,entry.info]))
 for(const id of roles){
  const role=index.tokens.get(id)
  if(role?.info.layer!=='semantic')throw Error('Expected semantic role '+id)
  for(const profile of axis.options){
   const ref=referenceAt(role.info.modes?.[profile.id])
   if(!ref||ref.parts.length||paths.get(ref.path)?.layer!=='primitive')
    throw Error(role.path+' · '+profile.label+' requires a primitive binding')
  }
 }
}

export function foundationOptions(project:TokenProject,roleId:string){
 const tokens=authoringIndex(project).tokens
 const role=tokens.get(roleId)
 if(role?.info.layer!=='semantic')throw Error('Expected semantic role '+roleId)
 const {resolved}=resolveAuthored(project.authoredTokens)
 return [...tokens.values()].filter(item=>item.info.layer==='primitive'&&
  !bindingIssue(role.info,[],item.info,[],resolved.get(item.path)!.$value))
  .map(({info,path})=>({id:info.id,path,value:resolved.get(path)!.$value}))
}

export function foundationCommands(project:TokenProject,axis:Foundation,bindings:ReadonlyMap<string,ReadonlyMap<string,string>>){
 const commands:TokenCommand[]=[{action:'axis',axis}]
 for(const id of axis.roles??[]){
  const candidates=foundationOptions(project,id)
  for(const option of axis.options){
   const selected=bindings.get(option.id)?.get(id)
   const entry=candidates.find(c=>c.id===selected)
   if(!entry)throw Error(id+' · '+option.label+' · '+(!selected&&candidates.length>1?'Ambiguous':'Missing or incompatible')+
    ' primitive. Select one of '+candidates.map(c=>c.path).join(', '))
   commands.push({action:'override',id,mode:option.id,value:'{'+entry.path+'}'})
  }
 }
 return commands
}

export function validateTokenProject(p:TokenProject){
 assertCurrentCore(p)
 if(!isTokenProject(p)||p.organization?.version!==1||!Array.isArray(p.organization.groups)||
   p.components?.consumerScope!=='disconnected'||typeof p.platform?.enabled!=='boolean'||!isObject(p.authoredTokens))
  throw Error('Invalid token project')
 for(const name of Object.keys(p))if(!Object.hasOwn(blankProject(),name))throw Error('Unexpected token project field '+name)
 if(Object.keys(p.components).length!==1||Object.keys(p.themes).length!==1||Object.keys(p.themes.revision).length!==1)
  throw Error('A token project cannot contain implicit consumers or a preset')
 const index=authoringIndex(p)
 validateTokenArchetypes(p.authoredTokens,index.tokens)
 for(const axis of declaredAxes(p.authoredTokens))if(axis.kind==='foundation')validateFoundation(axis,index)
 const names=new Map<string,string>()
 const collisions:string[]=[]
 for(const {path} of index.tokens.values()){
  const slug=path.replace(/[^a-zA-Z0-9_-]/g,'-').toLowerCase()
  if(names.has(slug))collisions.push(names.get(slug)+' ↔ '+path)
  names.set(slug,path)
 }
 if(collisions.length)throw Error('CSS / SCSS name collision · '+collisions.join(', '))
 const profile=webProfile(p.authoredTokens)
 for(const mode of reviewContexts(p.authoredTokens).modes){
  const result=resolveAuthored(p.authoredTokens,{mode})
  checkGeneration(p.authoredTokens,index,result)
  for(const [id,{path,info}] of index.tokens){
   for(const group of index.ancestors(id))if(group.rule)checkValue(group,info,result.resolved.get(path)!.$value,path+' '+mode)
  }
  if(profile)compileAuthoredWeb(p.authoredTokens,profile,{mode})
 }
}
export function openTokenProject(input:unknown){
 assertCurrentCore(input)
 if(!isTokenProject(input))throw Error('Expected a Blank project')
 validateTokenProject(input)
 return structuredClone(input)
}

export type TokenCommand=
 | {action:'archetype';definition:TokenArchetype}
 | {action:'axis';axis:AuthoringAxis}
 | {action:'removeAxis';id:string;discard?:boolean}
 | {action:'override';id:string;mode:string;value:unknown}
 | {action:'reset';id:string;mode:string}
 | {action:'layer';id:string;label:string}
 | {action:'group';id:string;parent:string;label:string}
 | {action:'token';parent:string;path:string;info:AuthoringInfo;value:unknown}
 | {action:'rename';id:string;label:string}
 | {action:'move';id:string;parent?:string;before?:string}
 | {action:'ungroup'|'remove';id:string}
 | {action:'rule';id:string;rule?:AuthoringRule}
 | {action:'path';id:string;path:string}
 | {action:'duplicate';id:string;label:string;ids:Record<string,string>;paths:Record<string,string>}

function remap(value:unknown,paths:Map<string,string>,ids:Map<string,string>):unknown{
 const ref=referenceAt(value)
 if(ref&&paths.has(ref.path)){
  const path=paths.get(ref.path)!
  if(typeof value==='string')return '{'+path+'}'
  return {$ref:'#/'+[...path.split('.'),'$value',...ref.parts].map(p=>encodeURIComponent(p.replaceAll('~','~0').replaceAll('/','~1'))).join('/')}
 }
 if(Array.isArray(value))return value.map(v=>remap(v,paths,ids))
 if(isObject(value))return Object.fromEntries(Object.entries(value).map(([k,v])=>
  [k,k==='token'&&typeof v==='string'?ids.get(v)??v:remap(v,paths,ids)]))
 return value
}
export function mapTokenRow(row:Token,paths:Map<string,string>,ids:Map<string,string>){
 const info=row.$extensions?.[EXTENSION]
 if(isObject(info)){
  for(const k of ['modes','stopOpacities','typography'])if(k in info)info[k]=remap(info[k],paths,ids)
 }
 row.$value=remap(row.$value,paths,ids)
 return row
}
function erase(doc:Document,path:string){
 const keys=path.split('.')
 while(keys.length){
  const last=keys.pop()!
  const node=lookup(doc,keys,path) as Document
  delete node[last]
  if(Object.keys(node).length)break
 }
}

interface DiscardedOverride {path:string;mode:string;value:unknown}
function perform(p:TokenProject,command:TokenCommand,affected:Set<string>,discarded:DiscardedOverride[]){
 const {groups}=p.organization
 const doc=p.authoredTokens
 const {byId,tokens,parents,layers,ancestors}=authoringIndex(p)
 function folder(id?:string){
  const g=id&&byId.get(id)
  if(!g)throw Error('Unknown destination '+id)
  return g
 }
 function fresh(id:string){
  if(byId.has(key(id))||tokens.has(id))throw Error('Duplicate ID '+id)
  return id
 }
 if(command.action==='archetype'){
  setTokenArchetype(doc,command.definition)
  affected.add(command.definition.id)
  for(const element of Object.values(command.definition.elements))for(const token of Object.values(element.channels))affected.add(token)
  return
 }
 if(command.action==='axis'||command.action==='removeAxis'){
  const axes=declaredAxes(doc)
  const id=command.action==='axis'?command.axis.id:command.id
  const index=axes.findIndex(row=>row.id===id)
  if(command.action==='removeAxis'&&index<0)throw Error('Unknown axis '+id)
  const old=axes[index]
  const options=new Set(old?.options.map(o=>o.id))
  if(command.action==='axis'){
   if(old&&old.kind!==command.axis.kind)throw Error('Cannot replace an axis contract')
   for(const o of command.axis.options)options.delete(o.id)
  }
  const losses:string[]=[]
  for(const [tokenId,{path,info}] of tokens){
   for(const mode of Object.keys(info.modes??{}))if(axisMembers(mode).some(k=>options.has(k))){
    affected.add(tokenId)
    discarded.push({path,mode,value:info.modes![mode]})
    losses.push(path+' · '+mode+' = '+JSON.stringify(info.modes![mode]))
    delete info.modes![mode]
    if(!Object.keys(info.modes!).length)delete (tokens.get(tokenId)!.row.$extensions![EXTENSION] as AuthoringInfo).modes
   }
  }
  if(losses.length&&(command.action!=='removeAxis'||!command.discard))throw Error('Review overrides before removal · '+losses.join(', '))
  const next=axes.slice()
  if(command.action==='removeAxis')next.splice(index,1)
  else next[index<0?next.length:index]=command.axis
  writeAxes(doc,next)
  affected.add(id)
  return
 }
 if(command.action==='token'){
  const {info,path,value,parent}=command
  outputPath(path)
  if(tokens.get(info.id)?.path!==path||parents.get(info.id)!==parent)throw Error('Use a separate move or public path change')
  p.authoredTokens=editAuthored(doc,path,info,value)
  affected.add(info.id)
  return
 }
 const {id,action}=command
 affected.add(id)
 if(action==='layer'||action==='group'){
  fresh(id)
  if(action==='group')folder(command.parent).tokens.push(id)
  groups.push({id,label:label(command.label),kind:action,tokens:[]})
  return
 }
 const group=byId.get(id),token=tokens.get(id)
 if(!group&&!token)throw Error('Unknown member '+id)
 const parent=byId.get(parents.get(id)??'')
 const at=parent?.tokens.indexOf(id)??-1
 const members=[id]
 for(const member of members)members.push(...byId.get(member)?.tokens??[])
 for(const member of members)affected.add(member)
 switch(action){
 case 'override':
 case 'reset':{
  if(!token||!command.mode)throw Error('Select a token and context')
  const info=token.row.$extensions![EXTENSION] as AuthoringInfo
  if(action==='reset'){
   delete info.modes?.[command.mode]
   if(!Object.keys(info.modes??{}).length)delete info.modes
  }else{
   if(command.value===undefined||command.mode in Object.prototype)throw Error('Invalid override')
   ;(info.modes??={})[command.mode]=command.value
  }
  break
 }
 case 'rename':
  if(group)group.label=label(command.label)
  else (token!.row.$extensions![EXTENSION] as AuthoringInfo).label=label(command.label)
  break
 case 'rule':
  if(command.rule)folder(id).rule=structuredClone(command.rule)
  else delete folder(id).rule
  break
 case 'move':{
  if(command.before===id)throw Error('Cannot move before itself')
  if(group?.kind==='layer'){
   if(command.parent||command.before&&!layers.includes(command.before))throw Error('Layers stay at the top level')
   groups.splice(groups.indexOf(group),1)
   groups.splice(command.before?groups.indexOf(folder(command.before)):groups.length,0,group)
   break
  }
  const destination=folder(command.parent)
  if(members.includes(destination.id))throw Error('Cannot move into a descendant')
  const inherited=ancestors(id).filter(g=>g.rule)
  const next=new Set([...ancestors(destination.id),destination].map(g=>g.id))
  for(const g of inherited)if(!next.has(g.id))throw Error('Move would remove rule '+g.id+' · review the source rule first')
  parent!.tokens.splice(at,1)
  const position=command.before?destination.tokens.indexOf(command.before):destination.tokens.length
  if(position<0)throw Error('Unknown insertion target')
  destination.tokens.splice(position,0,id)
  break
 }
 case 'ungroup':
  if(!parent||!group||group.rule)throw Error('Ungroup requires a group without local rules')
  parent.tokens.splice(at,1,...group.tokens)
  groups.splice(groups.indexOf(group),1)
  break
 case 'remove':{
  const removed=new Set(members)
  parent?.tokens.splice(at,1)
  p.organization.groups=groups.filter(g=>!removed.has(g.id))
  const paths=new Set([...removed].flatMap(k=>tokens.has(k)?[tokens.get(k)!.path]:[]))
  if(paths.size&&paths.size!==tokens.size)for(const mode of reviewContexts(doc).modes){
   const {dependencies}=resolveAuthored(doc,{mode})
   const conflicts:string[]=[]
   for(const [path,refs] of dependencies)if(!paths.has(path)){
    for(const ref of refs)if(paths.has(ref))conflicts.push(ref+' · used by '+path)
   }
   if(conflicts.length)throw Error([mode,...conflicts].filter(Boolean).join('\n'))
  }
  for(const member of removed)if(tokens.has(member))erase(doc,tokens.get(member)!.path)
  break
 }
 case 'path':{
  if(!token)throw Error('Select a token')
  outputPath(command.path)
  const paths=new Map([[token.path,command.path]])
  const consumers=authoredConsumerLookup(doc)
  const users=new Set(consumers(token.path))
  for(const [member,entry] of tokens)if(users.has(entry.path))affected.add(member)
  if(token.path===command.path)break
  // Only the source changes location. Rows in the index are flattened copies.
  // Edit the actual candidate for path references, leaving stable ID operands alone.
  const ids=new Map<string,string>()
  for(const path of consumers.direct(token.path)){
   mapTokenRow(lookup(doc,path.split('.'),path) as Token,paths,ids)
  }
  erase(doc,token.path)
  put(doc,command.path,token.row)
  break
 }
 case 'duplicate':{
  const ids=new Map<string,string>(),paths=new Map<string,string>()
  for(const member of members){
   const copy=fresh(command.ids[member])
   if([...ids.values()].includes(copy))throw Error('Duplicate copy ID')
   ids.set(member,copy)
   const entry=tokens.get(member)
   if(entry){
    outputPath(command.paths[member])
    paths.set(entry.path,command.paths[member])
    if(Object.keys(entry.row.$extensions??{}).some(k=>k!==EXTENSION))throw Error('Review unknown extension before copying '+entry.path)
   }
  }
  if(parent)parent.tokens.splice(at+1,0,ids.get(id)!)
  for(const member of members){
   const copy=ids.get(member)!
   const original=byId.get(member)
   const entry=tokens.get(member)
   affected.add(copy)
   if(original)groups.push({...structuredClone(original),id:copy,label:member===id?label(command.label):original.label,tokens:original.tokens.map(k=>ids.get(k)!)})
   if(entry){
    const row=mapTokenRow(structuredClone(entry.row),paths,ids)
    const info=row.$extensions![EXTENSION] as AuthoringInfo
    info.id=copy
    if(member===id)info.label=label(command.label)
    if(info.stopIds)info.stopIds=info.stopIds.map((_,i)=>copy+'/stop/'+i)
    put(doc,paths.get(entry.path)!,row)
   }
  }
  break
 }
 default:throw Error('Unknown organization command')
 }
}

/** Preview never changes the source. Re-evaluate the same commands at commit. */
export function reviewTokens(project:TokenProject,commands:readonly TokenCommand[]){
 assertCurrentCore(project)
 const next=structuredClone(project)
 const affected=new Set<string>()
 const discarded:DiscardedOverride[]=[]
 // Creating a scale may add thousands of tokens. Index a contiguous run once,
 // write into the isolated candidate and validate the entire graph before review.
 let batch:Index|undefined
 for(const command of structuredClone(commands)){
  if(command.action==='token'){
   batch??=authoringIndex(next)
   const {info,path,parent,value}=command
   const id=key(info.id)
   if(!batch.tokens.has(id)){
    outputPath(path)
    const folder=batch.byId.get(parent)
    if(!folder)throw Error('Unknown destination '+parent)
    if(batch.byId.has(id))throw Error('Duplicate ID '+id)
    const row=makeAuthoredToken(info,value)
    put(next.authoredTokens,path,row)
    folder.tokens.push(id)
    batch.tokens.set(id,{path,info,row})
    affected.add(id)
    continue
   }
  }
  batch=undefined
  perform(next,command,affected,discarded)
 }
 // A reviewed navigation change on a valid project cannot affect the value graph.
 if(commands.every(c=>c.action==='layer'||c.action==='group'||c.action==='rename'||c.action==='ungroup'||
    c.action==='move'&&!next.organization.groups.some(g=>g.rule)))authoringIndex(next)
 else validateTokenProject(next)
 return {before:stableJson(project),after:stableJson(next),commands:structuredClone(commands),affected:[...affected],discarded,next}
}
export function acceptTokens(project:TokenProject,plan:ReturnType<typeof reviewTokens>){
 if(plan.before!==stableJson(project))throw Error('Stale token plan · recalculate. Project changed. Run Preview again before Apply.')
 const checked=reviewTokens(project,plan.commands)
 if(plan.after!==checked.after||stableJson(plan.next)!==checked.after||stableJson(plan.affected)!==stableJson(checked.affected)||stableJson(plan.discarded)!==stableJson(checked.discarded))throw Error('Changed token plan · recalculate')
 return checked.next
}

/** Resolve a consumer selection against one immutable project revision.
 * Keep direct causes in the selected context and compile only its closure. */
export function tokenScope(project:TokenProject,ids:readonly string[],mode=''){
 assertCurrentCore(project)
 if(!Array.isArray(ids)||!ids.length||new Set(ids).size!==ids.length)throw Error('Choose distinct token IDs')
 const {tokens}=authoringIndex(project)
 const roots=ids.map(id=>{
  const token=tokens.get(id)
  if(!token)throw Error('Missing pinned token · '+id)
  return token.path
 })
 const doc=project.authoredTokens
 const {dependencies,resolved}=resolveAuthored(doc,{mode})
 const paths=traceDependencies(new Set(roots),path=>dependencies.get(path)??[])
 const rows=[...paths].map(path=>{
  const value=resolved.get(path)
  if(!value)throw Error('Missing scoped dependency · '+path)
  const info=tokenInfo(path,value)
  return {id:info.id,path,type:info.semanticType,value:value.$value,sources:[...dependencies.get(path)??[]]}
 })
 function css(){
  const profile=webProfile(doc)
  const runtimeTokens=profile?.runtimeTokens.filter(key=>paths.has(tokens.get(key)?.path??key))
  return compileAuthoredWeb(doc,profile&&runtimeTokens?{...profile,runtimeTokens}:undefined,{mode},roots)
 }
 return {rows,css}
}
