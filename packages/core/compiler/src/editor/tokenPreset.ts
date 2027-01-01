import {latestCoreRevision} from '@alma-tokens/tokens/recipe-facets'
import {authoredTransfer,stageAuthoredTransfer} from './authoredTransfer'
import {checkPortable} from './transferBoundary'
import {assertSafeEditableConfig} from './importSafety'
import {authoringIndex,blankProject,mapTokenRow,validateTokenProject,type TokenProject} from './tokenProject'
import {resolveAuthored,makeAuthoredToken} from './dtcg/authoredModel'
import {declaredAxes,reviewContexts,writeAxes} from './dtcg/authoredContexts'
import {generationRecords,setGeneration,type GenerationRecord} from './dtcg/generation'
import {tokenArchetypes,setTokenArchetype} from './dtcg/authoredTables'
import {put,stableJson} from './dtcg/graph'

export interface TokenPreset {
 version:1
 name:string
 data:ReturnType<typeof authoredTransfer>
 external:string[]
 generators:GenerationRecord[]
}
function safe(data:TokenPreset){
 assertSafeEditableConfig(data)
 if(data.version!==1||!data.name.trim()||data.data.semanticCoreVersion!==latestCoreRevision)throw Error('Incompatible preset')
 checkPortable(data.data.definitions,'definitions',true)
 checkPortable(data.data.tokens,'tokens',true)
 checkPortable(data.generators,'generators',true)
}
export function createTokenPreset(p:TokenProject,name:string,root?:string):TokenPreset{
 const data=structuredClone(authoredTransfer(p))
 const index=authoringIndex(p)
 const result:TokenPreset={version:1,name:name.trim(),data,external:[],generators:structuredClone([...generationRecords(p.authoredTokens)])}
 if(root){
  const selected=index.byId.get(root)
  if(!selected)throw Error('Select a layer or group')
  const members=new Set([root])
  for(const id of members)for(const child of index.byId.get(id)?.tokens??[])members.add(child)
  const dependencies=new Set([...members].filter(id=>index.tokens.has(id)))
  const paths=new Map([...index.tokens].map(([id,item])=>[item.path,id]))
  const scopes=reviewContexts(p.authoredTokens).modes.map(mode=>resolveAuthored(p.authoredTokens,{mode}).dependencies)
  result.generators=result.generators.filter(r=>members.has(r.parent))
  for(const r of result.generators)if(r.keep){
   if(r.outputs.some(o=>!members.has(o.id)))throw Error('Include all managed steps or detach them first · '+r.prefix)
   for(const id of Object.values(r.inputs))dependencies.add(id)
  }
  for(const id of dependencies){
   const path=index.tokens.get(id)!.path
   for(const scope of scopes)for(const source of scope.get(path)??[])dependencies.add(paths.get(source)!)
  }
  result.external=[...dependencies].filter(id=>!members.has(id))
  data.tokens=data.tokens.filter(item=>dependencies.has(item.info.id))
  const def=data.definitions
  def.organization.groups=def.organization.groups.filter(g=>members.has(g.id))
  const group=def.organization.groups.find(g=>g.id===root)!
  group.kind='layer'
  // Enclosing contracts still apply when the selected group leaves its parent.
  let child=root
  for(const ancestor of index.ancestors(root).reverse())if(ancestor.rule){
   def.organization.groups.find(g=>g.id===child)!.kind='group'
   def.organization.groups.unshift({...structuredClone(ancestor),kind:'layer',tokens:[child]})
   child=ancestor.id
  }
  if(result.external.length)def.organization.groups.push({kind:'layer',id:crypto.randomUUID(),label:'Dependencies · '+name,tokens:result.external.slice()})
  def.archetypes=def.archetypes.filter(table=>Object.values(table.elements).some(part=>Object.values(part.channels).some(id=>members.has(id))))
  for(const axis of def.axes)if(axis.kind==='foundation')axis.roles=axis.roles?.filter(id=>dependencies.has(id))
 }
 safe(result)
 return result
}

export interface PresetInsertion {
 prefix?:string
 parent?:string
 /** External source ID to existing token ID. Unmapped entries are imported. */
 use?:ReadonlyMap<string,string>
}
export function reviewTokenPreset(p:TokenProject,preset:TokenPreset,options:PresetInsertion={}){
 safe(preset)
 const source=structuredClone(preset.data)
 const ids=new Map<string,string>()
 const {config}=stageAuthoredTransfer(source,p.platform.enabled,ids)
 const original=authoringIndex(config)
 const next=structuredClone(p)
 const target=authoringIndex(next)
 if(options.parent&&!target.byId.has(options.parent))throw Error('Unknown preset destination')
 const prefix=options.prefix?.trim()
 const replace=new Map<string,string>()
 const paths=new Map<string,string>()
 for(const [external,id] of options.use??[]){
  const local=ids.get(external)
  const token=local&&original.tokens.get(local)
  const existing=target.tokens.get(id)
  if(!preset.external.includes(external)||!token||!existing||token.info.semanticType!==existing.info.semanticType)
   throw Error('Missing or incompatible preset mapping '+external+' → '+id)
  replace.set(token.info.id,id)
 }
 const occupied=new Set([...target.tokens.values()].map(t=>t.path))
 const conflicts:string[]=[]
 for(const [id,item] of original.tokens){
  const path=replace.has(id)?target.tokens.get(replace.get(id)!)!.path:prefix?prefix+'.'+item.path:item.path
  if(!replace.has(id)&&occupied.has(path))conflicts.push(path)
  paths.set(item.path,path)
 }
 if(conflicts.length)throw Error('Occupied paths · '+conflicts.join(', ')+'. Choose a distinct prefix.')
 for(const group of config.organization.groups){
  const filtered=group.tokens.filter(id=>!replace.has(id))
  if(group.tokens.length&&!filtered.length)continue
  group.tokens=filtered
  if(group.kind==='layer'){
   if(prefix)group.label=prefix+' / '+group.label
   if(options.parent){
    group.kind='group'
    target.byId.get(options.parent)!.tokens.push(group.id)
   }
  }
  next.organization.groups.push(group)
 }
 for(const [id,item] of original.tokens){
  if(replace.has(id))continue
  const row=mapTokenRow(item.row,paths,replace)
  put(next.authoredTokens,paths.get(item.path)!,row)
 }
 const axes=declaredAxes(config.authoredTokens)
 for(const axis of axes)if(axis.kind==='foundation')axis.roles=axis.roles?.map(id=>replace.get(id)??id)
 writeAxes(next.authoredTokens,[...declaredAxes(next.authoredTokens),...axes])
 for(const table of tokenArchetypes(config.authoredTokens)){
  for(const item of Object.values(table.elements))for(const [key,id] of Object.entries(item.channels))item.channels[key]=replace.get(id)??id
  setTokenArchetype(next.authoredTokens,table)
 }
 for(const [id,fresh] of ids)if(replace.has(fresh))ids.set(id,replace.get(fresh)!)
 for(const generator of structuredClone(preset.generators)){
  generator.id=crypto.randomUUID()
  generator.parent=ids.get(generator.parent)!
  if(prefix)generator.prefix=prefix+'.'+generator.prefix
  for(const [name,id] of Object.entries(generator.inputs))generator.inputs[name]=ids.get(id)!
  for(const o of generator.outputs){
   o.id=ids.get(o.id)!
   o.base=mapTokenRow(makeAuthoredToken({id:o.id,layer:'primitive',semanticType:o.type},o.base),paths,ids).$value
  }
  setGeneration(next.authoredTokens,generator)
 }
 validateTokenProject(next)
 const before=stableJson(p)
 const values=resolveAuthored(next.authoredTokens).resolved
 const preview=[...paths].map(([from,to])=>({from,to,value:values.get(to)!.$value}))
 return {preview,ids,apply(current:TokenProject){
  if(stableJson(current)!==before)throw Error('Stale preset plan · recalculate')
  return structuredClone(next)
 }}
}
