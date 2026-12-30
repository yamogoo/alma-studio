import type {ThemeBuilderConfig,ResolvedAlias} from './domain'
import {accepts} from './workbench/product/contracts/model'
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
export type VariantAxis=PaintAxis | `variant-${string}`
export interface ThemeAxis {
 display?:string
 initial:string
 choices:string[]
 labels:Record<string,string>
 // Keep the original order and all authored pairs while an option is out of use.
 inactive?:Record<string,'disabled'|'detached'>
}
export type Selection=Record<PaintAxis,string>&Record<`variant-${string}`,string>
export interface Pair extends Selection {
 rowId?:string
 parent:string
 // Local copies keep their authored color sources when the parent is edited.
 copy?:Record<string,Pick<ResolvedAlias,'light'|'dark'|'lightOpacityRef'|'darkOpacityRef'>>
}
export interface ThemeMatrix {
 version?:2
 axes:Partial<Record<VariantAxis,ThemeAxis>>
 pairs:Record<string,Pair>
}
const initial:Selection={intent:'default',treatment:'default'}
export const geometryRoot='component/default/archetypes/'
export function ownerMatrix(config:ThemeBuilderConfig,id:string){
 return id.startsWith(geometryRoot)?config.components.variants?.[id]:facetSchema(config,id)?.matrix
}
export function axisKeys(matrix?:ThemeMatrix){
 return Object.keys(matrix?.axes??{}) as VariantAxis[]
}
const localAxes=(selection:object)=>Object.keys(selection).filter((k):k is `variant-${string}`=>k.startsWith('variant-')).sort()
export function contextKey(selection:Selection){
 return [...paintAxes,...localAxes(selection)].flatMap(axis=>selection[axis]==='default'?[]:[axis,selection[axis]]).join('/')
}
// Scalar defaults remain unqualified. A preset's first named pair stays qualified.
export function initialContext(matrix?:ThemeMatrix){
 const values={...initial}
 for(const name of axisKeys(matrix))values[name]=matrix!.axes[name]!.initial
 return contextKey(values)
}
export function axisLabel(key:VariantAxis,matrix?:ThemeMatrix){
 return matrix?.axes[key]?.display??(key==='intent'?'Intent':key==='treatment'?'Treatment':key.slice(8))
}
export const normalizedName=(text:string)=>text.normalize('NFKC').toLowerCase().replace(/[\s_\-]+/gu,'')
const reserved=['state','states','density','appearance','platform','material','mode','pattern','prototype','constructor','__proto__']
function assertAxisName(owner:string,m:ThemeMatrix,id:VariantAxis,display:string){
 const key=id.replace(/^variant-/,'')
 const names=[key,display].map(normalizedName)
 const geometry=owner.startsWith(geometryRoot)
 if(!validMetaName(key)||key.startsWith('variant-')||key in Object.prototype||!names[1]||[...reserved,...geometry?[]:['size']].some(n=>names.includes(n)))
   throw Error('Empty, reserved or invalid axis name or key')
 for(const other of new Set([...axisKeys(m),...geometry?[]:paintAxes])){
   if(other===id)continue
   if([other,other.replace(/^variant-/,''),axisLabel(other,m)].some(n=>names.includes(normalizedName(n))))throw Error('Duplicate axis name or key')
 }
}
export function geometryContext(owner:string,path:string){
 return path.startsWith(owner+'/')?path.slice(owner.length+1).match(/^(?:variant-[a-z0-9-]+\/[a-z0-9-]+\/)+/)?.[0].slice(0,-1)??'':''
}
export function geometryPath(owner:string,path:string,key:string){
 const old=geometryContext(owner,path)
 return owner+'/'+(key?key+'/':'')+path.slice(owner.length+1+(old?old.length+1:0))
}
export function activeContext(matrix:ThemeMatrix,key:string){
 const pair=matrix.pairs[key]
 return Object.hasOwn(matrix.pairs,key)&&!!pair&&axisKeys(matrix).every(axis=>!matrix.axes[axis]?.inactive?.[pair[axis]])
}
export function inactivePart(matrix:ThemeMatrix|undefined,part:string,parts:Set<string>){
 if(!matrix)return false
 const key=partContext(matrix,part)
 return !!key&&!activeContext(matrix,key)&&parts.has(part.slice(0,-key.length-1)+(initialContext(matrix)?'/'+initialContext(matrix):''))
}
export function contextPath(base:string,key:string){
 if(!key)return base
 base=base.replace(/(?:\/(?:intent|treatment)\/[^/]+)+(?=\/[^/]+$)/,'')
 const index=base.lastIndexOf('/')
 return base.slice(0,index)+'/'+key+base.slice(index)
}
export function contextOf(matrix:ThemeMatrix|undefined,path:string){
 if(!matrix)return ''
 const end=path.replace(/\/state\/[^/]+(?=\/[^/]+$)/,'').split('/').slice(0,-1).join('/')
 return partContext(matrix,end)
}
function partContext(matrix:ThemeMatrix,end:string){
 const suffix=end.match(/(?:\/(?:intent|treatment|variant-[a-z0-9-]+)\/[^/]+)+$/)?.[0].slice(1)
 if(!suffix)return ''
 // A pre-existing element or owner may itself start with variant-.
 let key=suffix
 while(key){
   if(Object.hasOwn(matrix.pairs,key))return key
   key=key.split('/').slice(2).join('/')
 }
 return ''
}
export function withoutContext(path:string,key:string){
 if(!key)return path
 const index=path.lastIndexOf('/'+key+'/')
 return index<0?path:path.slice(0,index)+path.slice(index+key.length+1)
}
export function assertMatrix(owner:string,matrix:ThemeMatrix){
 if(!matrix.axes)throw Error('Missing base pair at '+owner)
 const geometry=owner.startsWith(geometryRoot)
 if((geometry||matrix.version!==undefined)&&matrix.version!==2)throw Error('Unsupported variant matrix revision at '+owner)
 for(const name of axisKeys(matrix)){
   if(!paintAxes.includes(name as PaintAxis)&&(!matrix.version||!name.startsWith('variant-'))||geometry&&!name.startsWith('variant-'))throw Error('Invalid shared axis '+name)
   if(matrix.version&&name.startsWith('variant-')&&matrix.axes[name]?.initial!=='default')throw Error('Local dimensions require Default')
   if(matrix.version)assertAxisName(owner,matrix,name,axisLabel(name,matrix))
 }
 const first=initialContext(matrix)
 if(!matrix.pairs||!Object.hasOwn(matrix.pairs,first))throw Error('Missing base pair at '+owner)
 for(const [name,axis] of Object.entries(matrix.axes)){
  if(!axis||!Array.isArray(axis.choices)||!axis.choices.length||typeof axis.initial!=='string'||!axis.choices.includes(axis.initial)||!matrix.version&&axis.choices[0]!==axis.initial||axis.initial!=='default'&&axis.choices.includes('default')||
     axis.choices.some(key=>!validMetaName(key)||!Object.hasOwn(axis.labels,key)||!axis.labels[key].trim())||
     new Set(axis.choices).size!==axis.choices.length)throw Error('Invalid shared axis '+owner+' '+name)
  if(matrix.version){
    const labels=new Map<string,string>()
    for(const choice of axis.choices)for(const term of [choice,axis.labels[choice]]){
      const id=normalizedName(term)
      if(!id||labels.has(id)&&labels.get(id)!==choice)throw Error('Empty or duplicate label '+term)
      labels.set(id,choice)
    }
  }
  if(axis.inactive&&(!Object.keys(axis.inactive).length||Array.isArray(axis.inactive)))throw Error('Invalid inactive options '+owner)
  for(const [key,status] of Object.entries(axis.inactive??{}))
    if(key===axis.initial||!axis.choices.includes(key)||!['disabled','detached'].includes(status))
      throw Error('Invalid inactive '+name+' '+key)
 }
 const rowIds=new Set<string>()
 for(const [key,pair] of Object.entries(matrix.pairs)){
  const identity=pair.rowId??key
  if(typeof identity!=='string'||rowIds.has(identity))throw Error('Duplicate or invalid combination ID '+key)
  rowIds.add(identity)
  if(geometry&&pair.copy)throw Error('Geometry measurements cannot contain paint')
  if(key!==contextKey(pair)||key===first&&(pair.parent!==first||pair.copy))throw Error('Invalid pair identity '+owner+' '+key)
  if(localAxes(pair).some(k=>!matrix.axes[k]))throw Error('Undeclared variant at '+owner)
  for(const name of new Set([...paintAxes,...axisKeys(matrix)])){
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
 for(const name of axisKeys(matrix))for(const choice of matrix.axes[name]?.choices??[])
   if(!Object.values(matrix.pairs).some(pair=>pair[name]===choice))throw Error('Incomplete '+name+' '+choice)
}
function update(config:ThemeBuilderConfig,id:string,edit:(matrix:ThemeMatrix)=>string){
 if(config.themes.revision?.version!==52)throw Error('Theme axes require Core 52')
 const geometry=id.startsWith(geometryRoot)
 const owner=geometry?id:facetOwner(config,id)
 if(/^theme\/default\/archetypes\/(controlSurface|itemSurface|cardSurface|inputSurface)$/.test(owner))
   throw Error('Duplicate or Extend this preset before editing its axes')
 const matrix:ThemeMatrix=structuredClone(ownerMatrix(config,owner)??{axes:{},pairs:{'':{...initial,parent:''}}})
 if(geometry)matrix.version=2
 const key=edit(matrix)
 assertMatrix(owner,matrix)
 if(geometry){
   ;(config.components.variants??={})[owner]=matrix
   return key
 }
 const facets=config.themes.extended.facets??={}
 ;(facets[owner]??={}).matrix=matrix
 return key
}
export function enableAxis(config:ThemeBuilderConfig,id:string,axis:VariantAxis,display?:string){
 return update(config,id,m=>{
  if(m.axes[axis])throw Error('Axis already attached '+axis)
  if(display!==undefined||axis.startsWith('variant-')){
    m.version=2
    assertAxisName(id,m,axis,display??axisLabel(axis))
  }
  for(const pair of Object.values(m.pairs))pair[axis]='default'
  m.axes[axis]={...display?{display:display.trim()}:{},choices:['default'],labels:{default:'Default'},initial:'default'}
  return ''
 })
}
export function renameAxis(config:ThemeBuilderConfig,id:string,axis:VariantAxis,display:string){
 update(config,id,m=>{
   if(!m.axes[axis])throw Error('Unknown axis')
   assertAxisName(id,m,axis,display)
   m.version=2
   m.axes[axis].display=display.trim()
   return initialContext(m)
 })
}
export function moveOption(config:ThemeBuilderConfig,id:string,name:VariantAxis,value:string,delta:-1|1){
 update(config,id,m=>{
   const choices=m.axes[name]?.choices
   const index=choices?.indexOf(value)??-1
   if(!choices||index<0||index+delta<0||index+delta>=choices.length)throw Error('Invalid option move')
   m.version=2
   choices.splice(index,1)
   choices.splice(index+delta,0,value)
   return initialContext(m)
 })
}
function addPair(matrix:ThemeMatrix,selection:Selection,parent:string,copy?:Pair['copy']){
 const key=contextKey(selection)
 if(Object.hasOwn(matrix.pairs,key))throw Error('Duplicate pair '+key)
 if(!Object.hasOwn(matrix.pairs,parent))throw Error('Missing source pair '+parent)
 const pair:Pair={intent:selection.intent,treatment:selection.treatment,parent,...copy?{copy}:{}}
 for(const name of localAxes(selection))pair[name]=selection[name]
 if(matrix.version&&Object.values(matrix.pairs).some(p=>p.rowId===key))pair.rowId=crypto.randomUUID()
 matrix.pairs[key]=pair
 return key
}
export function attachCoordinate(config:ThemeBuilderConfig,id:string,selection:Selection,parent:string,copy?:Pair['copy']){
 return update(config,id,m=>addPair(m,selection,parent,copy))
}
export function attachPair(config:ThemeBuilderConfig,id:string,intent:string,treatment:string,parent:string,copy?:Pair['copy']){
 return update(config,id,m=>addPair(m,{intent,treatment},parent,copy))
}
function checkLabel(axis:ThemeAxis,id:string,label:string){
 if(!label.trim()||axis.choices.some(key=>key!==id&&[key,axis.labels[key]].some(n=>normalizedName(n)===normalizedName(label))))throw Error('Empty or duplicate label')
}
export function attachOption(config:ThemeBuilderConfig,id:string,name:VariantAxis,label:string,parent:string,key=label.trim().toLowerCase().replace(/\s+/g,'-'),copy?:Pair['copy']){
 return update(config,id,m=>{
  const axis=m.axes[name]
  if(!axis||!m.pairs[parent])throw Error('Missing axis or source pair')
  if(!validMetaName(key)||key in Object.prototype||axis.choices.includes(key)||['state','intent','treatment','prototype'].includes(key))throw Error('Invalid or duplicate key '+key)
  checkLabel(axis,key,label)
  checkLabel(axis,key,key)
  axis.choices.push(key)
  axis.labels[key]=label.trim()
  return addPair(m,{...m.pairs[parent],[name]:key},parent,copy)
 })
}
export function renameOption(config:ThemeBuilderConfig,id:string,name:VariantAxis,key:string,label:string){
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
 return Object.entries(matrix?.pairs??{'':initial}).filter(([key])=>!matrix||activeContext(matrix,key)).flatMap(([key,pair])=>
   states.map(state=>({key,intent:pair.intent,treatment:pair.treatment,...Object.fromEntries(localAxes(pair).map(axis=>[axis,pair[axis]])),state})))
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
