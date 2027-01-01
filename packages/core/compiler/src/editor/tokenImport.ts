import {assertSafeEditableConfig,parseTokenJson} from './importSafety'
import {authoringIndex,validateTokenProject,type TokenProject} from './tokenProject'
import {readAuthoredDocument} from './dtcg/manualExport'
import {assertValid,expandGroups,validateDocument} from './dtcg/validator'
import {flatten,resolveGraph,stableJson} from './dtcg/graph'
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

/** Portable imports have no authority to claim local IDs. Stage an independent
 * namespace, preserving public paths, nested metadata and empty groups. */
export function stageTokenImport(project:TokenProject,raw:string,target:{parent?:string;layer?:string},allocate=()=>crypto.randomUUID() as string){
 const warnings:string[]=[]
 const source=incoming(raw,warnings)
 const next=structuredClone(project)
 const index=authoringIndex(next)
 const conflict=Object.keys(source).filter(key=>Object.hasOwn(next.authoredTokens,key))
 if(conflict.length)throw Error('Review occupied root paths · '+conflict.join(', ')+'. Use a separate Blank or resolve the public paths before retrying.')
 if(Object.keys(next.authoredTokens).length&&Object.keys(source).some(k=>k.startsWith('$')&&k!=='$root'))
  throw Error('Root group metadata requires an empty destination. A layer shares the project root. Open a separate Blank to keep the source metadata.')
 const data=expandGroups(source)
 const types=resolveGraph(data)
 const rows=flatten(data)
 const ids=new Map<string,string>()
 const root=target.parent??allocate()
 if(!target.parent){
  if(!target.layer?.trim())throw Error('Choose a layer name')
  next.organization.groups.push({kind:'layer',id:root,label:target.layer.trim(),tokens:[]})
 }else if(!index.byId.has(root))throw Error('Unknown import target '+root)
 const groups=new Map(next.organization.groups.map(g=>[g.id,g]))
 function visit(group:Document,parent:string,segments:string[]){
  const children=groups.get(parent)!.tokens
  if(isObject(group.$extensions)&&Object.hasOwn(group.$extensions,EXTENSION))
   throw Error('Reserved Alma metadata at '+(segments.join('.')||'document')+' · use core.tokens')
  for(const [name,item] of Object.entries(group)){
   if(name.startsWith('$')&&name!=='$root')continue
   const keys=[...segments,name],path=keys.join('.')
   if(!isObject(item)||/[.{}]/.test(name))throw Error('Invalid segment at '+path)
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
   item.$extensions={...ext,[EXTENSION]:{id,semanticType:type,layer:'primitive'}}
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
 for(const [key,value] of Object.entries(data))next.authoredTokens[key]=value
 validateTokenProject(next)
 const before=stableJson(project)
 return {root,ids,count:rows.size,warnings,apply(current:TokenProject){
  if(before!==stableJson(current))throw Error('Stale import plan · recalculate')
  return structuredClone(next)
 }}
}
