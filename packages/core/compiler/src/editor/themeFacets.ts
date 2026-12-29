import type {ThemeBuilderConfig,ResolvedAlias} from './domain'
import {accepts,type Axis} from './workbench/product/contracts/model'
import {validMetaName} from './keyColorReference'
export const scrollRoot='theme/default/archetypes/scrollbar'
export function facetOwner(config:ThemeBuilderConfig,id:string){
  if(id===scrollRoot+'/track'||id===scrollRoot+'/thumb')return scrollRoot
  const facets=config.themes.extended.facets??{}
  // A moved element retains its original storage address, including its
  // former owner's prefix. Explicit membership also owns its coordinates.
  return Object.keys(facets).find(key=>facets[key].elements?.some(part=>
    id===part||id.startsWith('themes/extends/')&&id.startsWith(part+'/')))??id
}
export function ownsFacetPath(config:ThemeBuilderConfig,owner:string,path:string){
  const elements=owner.startsWith('themes/extends/')&&config.themes.extended.facets?.[owner]?.elements
  if(elements)return elements.some(id=>path===id||path.startsWith(id+'/'))
  return path.startsWith(owner+'/')
}
// Inherited parts match by key within the declared parent, including parts
// whose technical addresses remain in a previously occupied namespace.
export function baseElement(config:ThemeBuilderConfig,owner:string,id:string){
 const parent=config.themes.extended.facets?.[owner]?.parent
 if(!parent)return
 if(id===owner)return parent
 if(parent.startsWith('theme/default/archetypes/'))return parent+id.slice(owner.length)
 const key=id.split('/').at(-1)
 return authoredParts(config,parent)?.find(part=>part.split('/').at(-1)===key)
}
// A standalone definition owns its own table. Only multipart owners list children.
export function authoredParts(config:ThemeBuilderConfig,owner:string){
  const {facets,tables}=config.themes.extended
  const schema=facets?.[owner]
  if(!schema)return
  if(schema.elements)return schema.elements
  if(owner.startsWith('themes/extends/')&&tables?.[owner]?.channels)return [owner]
}
export function facetSchema(config:ThemeBuilderConfig,id:string){
  return config.themes.extended.facets?.[facetOwner(config,id)]
}


export const paintAxes=['intent','treatment'] as const
export type PaintAxis=typeof paintAxes[number]
type ThemeAxis=Pick<Axis,'display'|'initial'>&{
 choices:string[]
 labels:Record<string,string>
 // Keep the original order and all authored pairs while an option is out of use.
 inactive?:Record<string,'disabled'|'detached'>
}
type Selection=Record<PaintAxis,string>
interface Pair extends Selection {
 parent:string
 // Local copies keep their authored color sources when the parent is edited.
 copy?:Record<string,Pick<ResolvedAlias,'light'|'dark'|'lightOpacityRef'|'darkOpacityRef'>>
}
export interface ThemeMatrix {
 axes:Partial<Record<PaintAxis,ThemeAxis>>
 pairs:Record<string,Pair>
}
const initial:Selection={intent:'default',treatment:'default'}
export function contextKey({intent,treatment}:Selection){
 return paintAxes.flatMap(axis=>{
   const value=axis==='intent'?intent:treatment
   return value==='default'?[]:[axis,value]
 }).join('/')
}
// Existing authored matrices keep the unqualified scalar. Preset copies
// keep all named pairs, including the first one, at qualified addresses.
export function initialContext(matrix?:ThemeMatrix){
 return matrix?contextKey({intent:String(matrix.axes.intent?.initial??'default'),treatment:String(matrix.axes.treatment?.initial??'default')}):''
}
export function activeContext(matrix:ThemeMatrix,key:string){
 const pair=matrix.pairs[key]
 return Object.hasOwn(matrix.pairs,key)&&!!pair&&paintAxes.every(axis=>!matrix.axes[axis]?.inactive?.[pair[axis]])
}
export function inactivePart(matrix:ThemeMatrix|undefined,part:string,parts:Set<string>){
 if(!matrix)return false
 const key=partContext(matrix,part)
 return !!key&&!activeContext(matrix,key)&&parts.has(part.slice(0,-key.length-1)+(initialContext(matrix)?'/'+initialContext(matrix):''))
}
export function contextPath(base:string,key:string){
 if(!key)return base
 base=base.replace(/\/intent\/[^/]+(?:\/treatment\/[^/]+)?(?=\/[^/]+$)|\/treatment\/[^/]+(?=\/[^/]+$)/,'')
 const index=base.lastIndexOf('/')
 return base.slice(0,index)+'/'+key+base.slice(index)
}
export function contextOf(matrix:ThemeMatrix|undefined,path:string){
 if(!matrix)return ''
 const end=path.replace(/\/state\/[^/]+(?=\/[^/]+$)/,'').split('/').slice(0,-1).join('/')
 return partContext(matrix,end)
}
function partContext(matrix:ThemeMatrix,end:string){
 const suffix=end.match(/(?:\/intent\/[^/]+(?:\/treatment\/[^/]+)?|\/treatment\/[^/]+)$/)?.[0].slice(1)
 return suffix&&Object.hasOwn(matrix.pairs,suffix)?suffix:''
}
export function withoutContext(path:string,key:string){
 return key?path.replace('/'+key+'/','/'):path
}
export function assertMatrix(owner:string,matrix:ThemeMatrix){
 if(!matrix.axes)throw Error('Missing base pair at '+owner)
 const first=initialContext(matrix)
 if(!matrix.pairs||!Object.hasOwn(matrix.pairs,first))throw Error('Missing base pair at '+owner)
 for(const [name,axis] of Object.entries(matrix.axes)){
  if(!paintAxes.some(a=>a===name)||!Array.isArray(axis.choices)||!axis.choices.length||typeof axis.initial!=='string'||axis.choices[0]!==axis.initial||axis.choices.slice(1).includes('default')||
     axis.choices.some(key=>!validMetaName(key)||!Object.hasOwn(axis.labels,key)||!axis.labels[key].trim())||
     new Set(axis.choices).size!==axis.choices.length)throw Error('Invalid shared axis '+owner+' '+name)
  if(axis.inactive&&(!Object.keys(axis.inactive).length||Array.isArray(axis.inactive)))throw Error('Invalid inactive options '+owner)
  for(const [key,status] of Object.entries(axis.inactive??{}))
    if(key===axis.initial||!axis.choices.includes(key)||!['disabled','detached'].includes(status))
      throw Error('Invalid inactive '+name+' '+key)
 }
 for(const [key,pair] of Object.entries(matrix.pairs)){
  if(key!==contextKey(pair)||key===first&&(pair.parent!==first||pair.copy))throw Error('Invalid pair identity '+owner+' '+key)
  for(const name of paintAxes){
    const axis=matrix.axes[name]
    if(axis?!accepts(axis,pair[name]):pair[name]!=='default')throw Error('Unknown '+name+' '+pair[name])
  }
  for(const [id,copy] of Object.entries(pair.copy??{})){
    if(!copy||Object.keys(copy).some(k=>!['light','dark','lightOpacityRef','darkOpacityRef'].includes(k))||
       !(['light','dark'] as const).every(k=>typeof copy[k]==='string'&&copy[k]))
      throw Error('Invalid copied paint '+owner+' '+key+' '+id)
  }
  if(activeContext(matrix,key)&&!activeContext(matrix,pair.parent))
    throw Error('Unavailable source pair '+pair.parent+' for '+key)
  const seen=new Set<string>()
  let parent=key
  while(parent!==first){
   if(seen.has(parent))throw Error('Cyclic pair inheritance '+owner+' '+parent)
   seen.add(parent)
   if(!Object.hasOwn(matrix.pairs,parent))throw Error('Missing source pair '+owner+' '+parent)
   parent=matrix.pairs[parent].parent
   if(typeof parent!=='string')throw Error('Missing pair parent '+owner+' '+key)
  }
 }
 for(const name of paintAxes)for(const choice of matrix.axes[name]?.choices??[])
   if(!Object.values(matrix.pairs).some(pair=>pair[name]===choice))throw Error('Incomplete '+name+' '+choice)
}
function update(config:ThemeBuilderConfig,id:string,edit:(matrix:ThemeMatrix)=>string){
 if(config.themes.revision?.version!==51)throw Error('Theme axes require Core 51')
 const owner=facetOwner(config,id)
 const schema=facetSchema(config,owner)
 const matrix:ThemeMatrix=structuredClone(schema?.matrix??{axes:{},pairs:{'':{...initial,parent:''}}})
 const key=edit(matrix)
 assertMatrix(owner,matrix)
 const facets=config.themes.extended.facets??={}
 ;(facets[owner]??={}).matrix=matrix
 return key
}
export function enableAxis(config:ThemeBuilderConfig,id:string,axis:PaintAxis){
 return update(config,id,m=>{
  if(m.axes[axis])throw Error('Axis already attached '+axis)
  m.axes[axis]={choices:['default'],labels:{default:'Default'},initial:'default'}
  return ''
 })
}
function addPair(matrix:ThemeMatrix,selection:Selection,parent:string,copy?:Pair['copy']){
 const key=contextKey(selection)
 if(Object.hasOwn(matrix.pairs,key))throw Error('Duplicate pair '+key)
 if(!Object.hasOwn(matrix.pairs,parent))throw Error('Missing source pair '+parent)
 matrix.pairs[key]={intent:selection.intent,treatment:selection.treatment,parent,...copy?{copy}:{}}
 return key
}
export function attachPair(config:ThemeBuilderConfig,id:string,intent:string,treatment:string,parent:string,copy?:Pair['copy']){
 return update(config,id,m=>addPair(m,{intent,treatment},parent,copy))
}
function checkLabel(axis:ThemeAxis,id:string,label:string){
 if(!label.trim()||axis.choices.some(key=>key!==id&&axis.labels[key].toLowerCase()===label.trim().toLowerCase()))throw Error('Empty or duplicate label')
}
export function attachOption(config:ThemeBuilderConfig,id:string,name:PaintAxis,label:string,parent:string,key=label.trim().toLowerCase().replace(/\s+/g,'-'),copy?:Pair['copy']){
 return update(config,id,m=>{
  const axis=m.axes[name]
  if(!axis||!m.pairs[parent])throw Error('Missing axis or source pair')
  if(!validMetaName(key)||key in Object.prototype||axis.choices.includes(key)||['state','intent','treatment','prototype'].includes(key))throw Error('Invalid or duplicate key '+key)
  checkLabel(axis,key,label)
  axis.choices.push(key)
  axis.labels[key]=label.trim()
  return addPair(m,{...m.pairs[parent],[name]:key},parent,copy)
 })
}
export function renameOption(config:ThemeBuilderConfig,id:string,name:PaintAxis,key:string,label:string){
 update(config,id,m=>{
  const axis=m.axes[name]
  if(!axis||!accepts(axis,key))throw Error('Missing option '+key)
  checkLabel(axis,key,label)
  axis.labels[key]=label.trim()
  return ''
 })
}
export function facetCoordinates(config:ThemeBuilderConfig,id:string){
 const schema=facetSchema(config,id)
 const states=['default',...(schema?.states?.enabled?schema.states.active:[])]
 const matrix=schema?.matrix
 return Object.entries(matrix?.pairs??{'':initial}).filter(([key])=>!matrix||activeContext(matrix,key)).flatMap(([key,{intent,treatment}])=>
   states.map(state=>({key,intent,treatment,state})))
}
/** Project only attached combinations, preserving the original ID of every base. */
export function matrixChannels(matrix:ThemeMatrix,bases:ResolvedAlias[],extra:Map<string,string>,partOf:(path:string)=>string,alias:(id:string,ref:string)=>ResolvedAlias){
 const channels:ResolvedAlias[]=[]
 for(const [key,pair] of Object.entries(matrix.pairs)){
   if(key===initialContext(matrix)||!activeContext(matrix,key))continue
   for(const base of bases){
     const id=contextPath(base.id,key)
     const token=alias(id,contextPath(base.id,pair.parent))
     const copied=pair.copy?.[base.id]
     if(copied)Object.assign(token,copied)
     const part=partOf(base.id)
     extra.set(id,part+'/'+key)
     channels.push(token)
   }
 }
 return channels
}
