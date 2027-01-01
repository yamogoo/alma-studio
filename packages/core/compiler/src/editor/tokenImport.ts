import {assertCurrentCore} from '@alma-tokens/tokens/recipe-facets'
import type {TokenLevel} from './dtcg/authoredModel'
import {assertSafeEditableConfig,parseTokenJson} from './importSafety'
import {authoringIndex,validateTokenProject,type TokenProject} from './tokenProject'
import {readAuthoredDocument} from './dtcg/manualExport'
import {assertValid,expandGroups,validateDocument} from './dtcg/validator'
import {flatten,mergeDocuments,resolveGraph,stableJson} from './dtcg/graph'
import {EXTENSION,isObject,type Document} from './dtcg/types'

// The pinned schema accepts pointers to $root but disallows a dollar-prefixed
// segment in a curly reference. Normalize only value positions before validation.
function rootAliases(node:Document,warnings:string[],path:string[]=[]){
 function convert(value:unknown):unknown{
  if(typeof value==='string'&&/^\{(?:[^.$\{\}][^.\{\}]*\.)+\$root\}$/.test(value)){
   const keys=value.slice(1,-1).split('.')
   warnings.push(path.join('.')+' · '+value+' represented as JSON Pointer')
   return {$ref:'#/'+[...keys,'$value'].map(k=>encodeURIComponent(k.replaceAll('~','~0').replaceAll('/','~1'))).join('/')}
  }
  if(Array.isArray(value))return value.map(convert)
  if(isObject(value))for(const [key,child] of Object.entries(value))if(!key.startsWith('$'))value[key]=convert(child)
  return value
 }
 if('$value' in node)node.$value=convert(node.$value)
 else for(const [name,child] of Object.entries(node))if((!name.startsWith('$')||name==='$root')&&isObject(child))
  rootAliases(child,warnings,[...path,name])
}
function incoming(raw:string,warnings:string[]){
 const doc=parseTokenJson(raw)
 assertSafeEditableConfig(doc)
 if(!isObject(doc))throw Error('Expected a DTCG document')
 if('starter' in doc&&typeof doc.starter==='string'||typeof doc.format==='string'||typeof doc.schemaVersion==='number')
  throw Error('Open the project with its original version instead of importing tokens')
 rootAliases(doc,warnings)
 assertValid(validateDocument(doc))
 const source=readAuthoredDocument(doc)
 if(isObject(doc.$extensions)&&isObject(doc.$extensions[EXTENSION])&&'authored' in doc.$extensions[EXTENSION])
  throw Error('Use core.tokens for editable Alma definitions or export a portable DTCG snapshot')
 return source
}

export interface ImportTarget {
 parent?:string
 layer?:string
 merge?:boolean
 layers?:Record<string,TokenLevel>
}

const metadataKey=(name:string)=>name.startsWith('$')&&name!=='$root'
const isToken=(item:Document)=>'$value' in item||'$ref' in item

/** Compare only public paths. Organizational labels and portable IDs have no
 * authority to overwrite a destination entry or decide its semantic level. */
function inspectImport(project:TokenProject,raw:string,target:ImportTarget){
 assertCurrentCore(project)
 const warnings:string[]=[]
 const source=incoming(raw,warnings)
 const data=expandGroups(source)
 const shared:string[]=[],protectedPaths:string[]=[],additions:string[]=[],conflicts:string[]=[]
 const groups=new Map<string,number>()
 const levels=new Map<string,TokenLevel>()
 const layers=new Map(Object.entries(target.layers??{}))
 const destination=project.authoredTokens
 const occupied=Object.keys(destination).length>0
 if(target.merge!==undefined&&typeof target.merge!=='boolean')throw Error('Expected explicit merge approval')
 if(target.layers!==undefined&&!isObject(target.layers))throw Error('Invalid subtree mapping')
 function scan(group:Document,current:Document|undefined,prefix:string,level:TokenLevel){
  let count=0
  for(const [name,item] of Object.entries(group)){
   const path=prefix?prefix+'.'+name:name
   if(metadataKey(name)){
    if(!prefix&&occupied)conflicts.push(path+' · Root group metadata requires an empty destination. A layer shares the project root. Open a separate Blank to keep the source metadata.')
    else if(current&&stableJson(current[name])!==stableJson(item)){
     const existing=current[name]
     if(name==='$extensions'&&isObject(item)){
      for(const key of Object.keys(item))if(!isObject(existing)||stableJson(existing[key])!==stableJson(item[key]))
       conflicts.push(path+'.'+key+' · extension conflict')
     }else conflicts.push(path+' · '+(name==='$type'?'inherited type':'group metadata')+' conflict')
    }
    continue
   }
   if(!isObject(item))throw Error('Invalid segment at '+path)
   const prior=current&&Object.hasOwn(current,name)?current[name]:undefined
   if(isObject(prior)){
    if(isToken(prior)!==isToken(item))conflicts.push(path+' · token/group conflict')
    else if(isToken(item))conflicts.push(path+' · occupied token')
    else shared.push(path)
   }else additions.push(path)
   if(isToken(item)){
    levels.set(path,level)
    count++
   }else{
    groups.set(path,0)
    const size=scan(item,isObject(prior)&&!isToken(prior)?prior:undefined,path,layers.get(path)??level)
    groups.set(path,size)
    count+=size
   }
  }
  return count
 }
 scan(data,occupied?destination:undefined,'','primitive')
 if(occupied)for(const path of flatten(destination).keys())protectedPaths.push(path)
 for(const [path,level] of layers){
  if(!groups.has(path)||!['primitive','semantic','component'].includes(level))conflicts.push(path+' · invalid subtree or token level')
 }
 if(shared.length&&!additions.length&&!conflicts.length)conflicts.push('No new entries under '+shared.join(', '))
 const summary={shared,protectedPaths,additions,conflicts,groups,levels,warnings}
 return {summary,data,source}
}

function prepareImport(project:TokenProject,target:ImportTarget,inspection:ReturnType<typeof inspectImport>,allocate=()=>crypto.randomUUID() as string){
 const {data,source,summary:{warnings,levels,shared,conflicts}}=inspection
 if(conflicts.length||shared.length&&target.merge!==true)
  throw Error('Review occupied root paths · '+(conflicts.length?conflicts:shared).join(', ')+'. Use a separate Blank or resolve the public paths before retrying.')
 const next=structuredClone(project)
 const index=authoringIndex(next)
 const types=resolveGraph(data)
 const rows=flatten(data)
 const ids=new Map<string,string>()
 const root=target.parent??allocate()
 if(!target.parent){
  if(!target.layer?.trim())throw Error('Choose a layer name')
  next.organization.groups.push({kind:'layer',id:root,label:target.layer.trim(),tokens:[]})
 }else if(!index.byId.has(root))throw Error('Unknown import target '+root)
 const groups=new Map(next.organization.groups.map(g=>[g.id,g]))
 const sharedGroups=new Set(shared)
 function visit(group:Document,parent:string,segments:string[]){
  const children=groups.get(parent)!.tokens
  // Reuse a matching organizational group only inside the chosen container
  // and only for a public group the caller explicitly agreed to merge.
  const existing=new Map<string,string>()
  if(sharedGroups.size)for(const id of children){
   const child=groups.get(id)
   if(child?.kind==='group')existing.set(child.label,id)
  }
  if(isObject(group.$extensions)&&Object.hasOwn(group.$extensions,EXTENSION))
   throw Error('Reserved Alma metadata at '+(segments.join('.')||'document')+' · use core.tokens')
  for(const [name,item] of Object.entries(group)){
   if(name.startsWith('$')&&name!=='$root')continue
   const keys=[...segments,name],path=keys.join('.')
   if(!isObject(item)||/[.{}]/.test(name))throw Error('Invalid segment at '+path)
   const groupId=sharedGroups.has(path)&&existing.get(name)
   if(groupId){
    ids.set(path,groupId)
    visit(item,groupId,keys)
    continue
   }
   const id=allocate()
   ids.set(path,id)
   children.push(id)
   if(!rows.has(path)){
    if(!segments.length&&index.byId.has(id))throw Error('Duplicate group '+id)
    const child={kind:'group' as const,id,label:name,tokens:[]}
    next.organization.groups.push(child)
    groups.set(id,child)
    visit(item,id,keys)
    continue
   }
   const type=types.get(path)!.$type
   const ext=isObject(item.$extensions)?item.$extensions:{}
   if(Object.hasOwn(ext,EXTENSION))throw Error('Untrusted Alma identity at '+path+' · use core.tokens')
   item.$extensions={...ext,[EXTENSION]:{id,semanticType:type,layer:levels.get(path)!}}
   // Materialize the inherited wire type so an explicit public path change
   // cannot sever the type previously supplied by a group.
   item.$type=type
   if('$ref' in item){
    item.$value={$ref:item.$ref}
    delete item.$ref
   }
  }
 }
 if(JSON.stringify(source).includes('"$extends"'))warnings.push('Inherited groups are expanded into independent definitions. Keep the source to edit $extends.')
 visit(data,root,[])
 if(shared.length)next.authoredTokens=mergeDocuments(next.authoredTokens,data)
 else for(const [key,value] of Object.entries(data))next.authoredTokens[key]=value
 validateTokenProject(next)
 const before=stableJson(project)
 return {root,ids,count:rows.size,warnings,apply(current:TokenProject){
  if(before!==stableJson(current))throw Error('Stale import plan · recalculate')
  return structuredClone(next)
 }}
}

/** Preserve the throwing API for callers that cannot resolve conflicts. */
export function stageTokenImport(project:TokenProject,raw:string,target:ImportTarget,allocate?:()=>string){
 return prepareImport(project,target,inspectImport(project,raw,target),allocate)
}

export function previewTokenImport(project:TokenProject,raw:string,target:ImportTarget){
 const inspection=inspectImport(project,raw,target)
 const summary=inspection.summary
 if(summary.conflicts.length||summary.shared.length&&!target.merge)return {...summary,plan:undefined}
 try{
  return {...summary,plan:prepareImport(project,target,inspection)}
 }catch(error){
  if(!(error instanceof Error))throw error
  return {...summary,plan:undefined,conflicts:[error.message]}
 }
}
