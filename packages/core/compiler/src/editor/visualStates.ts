import {contextOf,initialContext,authoredParts,ownsFacetPath,baseElement,facetOwner,scrollRoot,assertMatrix,inactivePart,matrixChannels,type ThemeMatrix} from './themeFacets'
import type {ControlState, PaintRow} from './intentPolicy'
import type {ThemeBuilderConfig,ThemeMode,ResolvedAlias} from './domain'
import type {ContrastGraph} from './contrast'
import {effectiveSurfaceStateTones,shiftSurfaceTone} from './surfaceModel'
import {archetypeColorPath,isMetaColor} from './keyColorReference'
import {semanticAxes} from '../semanticPath'

export const visualOrder=['default','hover','pressed','selected','focused','disabled'] as const
export type Variant=Exclude<ControlState,'default'>
export interface VariantPaint extends PaintRow {
  targets?:string[]
  pattern?:boolean
  locked?:boolean
  values?:Record<string,Partial<Record<ThemeMode,string>>>
  // Independent initial paint for a copied state. Reset removes the local
  // exception only, preserving the original per-appearance composition.
  copy?:Record<string,Pick<ResolvedAlias,'light'|'dark'|'lightOpacityRef'|'darkOpacityRef'>>
}
export interface ThemeTable {
  label?:string
  names?:Record<string,string>
  channels?:Record<string,string>
}
export function editDefinition(config:ThemeBuilderConfig,id:string){
  if(config.themes.revision?.version!==53)throw Error('Editable definitions require Core 53')
  return (config.themes.extended.tables??={})[id]??={}
}
// Follow the same element suffix as the linked paint coordinates. Omitting
// the local name gives Reset its current fallback without copying a parent.
export function authoredChannelName(config:ThemeBuilderConfig,id:string,channel:string,inheritedOnly=false){
  const {tables}=config.themes.extended
  const seen=new Set<string>()
  while(!seen.has(id)){
    seen.add(id)
    const names=tables?.[id]?.names
    if(!inheritedOnly&&names&&Object.hasOwn(names,channel))return names[channel]
    const owner=facetOwner(config,id)
    const parent=baseElement(config,owner,id)
    if(!parent)return
    id=parent
    inheritedOnly=false
  }
  throw Error('Cyclic archetype inheritance '+id)
}
export function renameChannel(table:ThemeTable,channel:string,label:string|undefined,defaults:Record<string,string>){
  if(!Object.hasOwn(defaults,channel))throw Error('Missing channel '+channel)
  const next=label??defaults[channel]
  if(!next.trim())throw Error('Enter a channel name')
  for(const key of Object.keys(defaults))if(key!==channel&&
    (table.names?.[key]??defaults[key]).trim().toLowerCase()===next.trim().toLowerCase())throw Error('Channel name already used')
  if(label===undefined){if(table.names)delete table.names[channel]}
  else (table.names??={})[channel]=label
}
export interface VisualStates {
  enabled:boolean
  active:Variant[]
  rows?:Record<string,Partial<Record<Variant,VariantPaint>>>
}
export function visualId(base:string,state:ControlState){
  if(state==='default')return base
  const end=base.lastIndexOf('/')
  return base.slice(0,end)+'/state/'+state+base.slice(end)
}
export function visualBase(path:string){
  return path.replace(/\/state\/[^/]+(?=\/[^/]+$)/,'')
}
export interface ArchetypeFacets {
  parent?:string
  matrix?:ThemeMatrix
  states?:VisualStates
  elements?:string[]
  label?:string
}
export {scrollRoot,facetOwner,facetSchema} from './themeFacets'
export function assertFacetOwners(config:ThemeBuilderConfig){
 const {tables,facets}=config.themes.extended
 if(!tables&&!facets)return
 if(config.themes.revision?.version!==53)throw Error('Editable definitions require Core 53')
 const seen=new Set<string>()
 for(const [key,entry] of Object.entries(tables??{})){
   if(Object.keys(entry).some(field=>!['names','channels','label'].includes(field)))
     throw Error('Unexpected element schema at '+key+' · edit facets on its archetype')
 }
 for(const [owner,entry] of Object.entries(facets??{})){
   const chain=new Set([owner])
   let parent=entry.parent
   while(parent!==undefined){
     if(chain.has(parent))throw Error('Cyclic archetype inheritance '+owner)
     if(owner.startsWith('themes/extends/')&&parent.startsWith('theme/default/archetypes/'))break
     if(!owner.startsWith('themes/extends/')||!parent.startsWith('themes/extends/')||!facets?.[parent]||!authoredParts(config,parent))
       throw Error('Missing archetype parent '+parent)
     chain.add(parent)
     parent=facets[parent].parent
   }
   if(facetOwner(config,owner)!==owner)throw Error('Divergent element facets at '+owner)
   for(const key of entry.elements??[]){
     if(key===owner||seen.has(key)||facetOwner(config,key)!==owner)throw Error('Duplicate element '+key)
     seen.add(key)
   }
   if(entry.matrix)assertMatrix(owner,entry.matrix)
   const policy=entry.states
   if(!policy)continue
   if(typeof policy.enabled!=='boolean'||!Array.isArray(policy.active)||new Set(policy.active).size!==policy.active.length||
      policy.active.some(s=>!visualOrder.slice(1).includes(s)))throw Error('Invalid visual states '+owner)
   for(const part of Object.keys(policy.rows??{}))for(const state of policy.active)visualSource(policy,part,state)
 }
}
// Only typed extension tables and Meta color variants use this adapter.
// Arbitrary user paths remain opaque to semanticAxes.
export function tableAxes(path:string):Record<string,string>{
 const axes=semanticAxes(path)
 if(axes.state||!(path.startsWith('themes/extends/')||path.startsWith('theme/default/meta/color/')))return axes
 const match=path.match(/\/state\/(hover|pressed|selected|focused|disabled)\/[^/]+$/)
 return match?{...axes,state:match[1]}:axes
}
export function visualRow(config:ThemeBuilderConfig,path:string){
  const state=tableAxes(path).state as Variant
  if(!state)return
  const base=visualBase(path)
  const {tables,facets}=config.themes.extended
  if(!facets)return
  const part=Object.keys(tables??{}).find(id=>Object.values(tables![id].channels??{}).includes(base))??visualPart(base)
  const owner=Object.keys(facets).find(id=>part===id||ownsFacetPath(config,id,part)||facets[id].elements?.includes(part))
  if(!owner)return
  const initial=initialContext(facets[owner].matrix)
  const coordinate=initial&&tables?.[part]?.channels?part+'/'+initial:part
  return facets[owner].states?.rows?.[coordinate]?.[state]
}
export function visualPart(path:string){
  if(path.startsWith('themes/extends/'))return path.slice(0,path.lastIndexOf('/'))
  return /\/(background|foreground|border|icon|foregroundLow|foregroundPlaceholder|foregroundSubtle|borderContrast)$/.test(path)
    ?path.slice(0,path.lastIndexOf('/')):path
}
export function setVariantValue(config:ThemeBuilderConfig,path:string,mode:ThemeMode,value?:string){
  const row=visualRow(config,path)
  if(!row?.independent||row.locked)throw Error('Read-only visual state '+path)
  const base=visualBase(path)
  if(value)((row.values??={})[base]??={})[mode]=value
  else if(row.values?.[base])delete row.values[base][mode]
}
export function visualSource(policy:VisualStates,part:string,state:Variant):ControlState{
  const seen=new Set<string>()
  let current:ControlState=state
  while(current!=='default'){
    if(seen.has(current))throw Error('Cyclic visual state '+part+' · '+current)
    if(!policy.active.includes(current))throw Error('Missing visual source '+part+' · '+current)
    seen.add(current)
    const row:VariantPaint|undefined=policy.rows?.[part]?.[current]
    if(row?.independent)return current
    current=row?.source??'default'
  }
  return current
}

/** Extend the resolved Classic graph only after the authored Default has been generated. */
export function addVisualStates(config:ThemeBuilderConfig,graph:ContrastGraph,alias:(id:string,light:string)=>ResolvedAlias){
  const {tables,facets}=config.themes.extended
  assertFacetOwners(config)
  if(!facets)return
  const byId=new Map(graph.theme.map(row=>[row.id,row]))
  const references=new Set<string>()
  const palette=new Set(graph.colors.map(row=>row.name))
  for(const [owner,facet] of Object.entries(facets)){
    const policy=facet.states
    if(!policy&&!facet.matrix)continue
    const extra=new Map<string,string>()
    for(const element of facet.elements??definitionPaths(owner,[...byId.keys()]))
      for(const id of Object.values(tables?.[element]?.channels??{}))extra.set(id,element)
    const bases=graph.theme.filter(({id})=>id===owner||ownsFacetPath(config,owner,id)||extra.has(id))
    if((!bases.length&&!facet.elements)||bases.some(base=>semanticAxes(base.id).state))
      throw Error('Missing or stateful visual owner '+owner)
    const partOf=(base:string)=>extra.get(base)??visualPart(base)
    if(facet.matrix){
      const mode=config.axes?.appearance[config.axes.selection.appearance]
      const firstPair=initialContext(facet.matrix)
      const contextual=matrixChannels(facet.matrix,bases.filter(row=>{
        if(mode?.colorSelections?.[row.id])return false
        const context=contextOf(facet.matrix,row.id)
        return !context||context===firstPair
      }),extra,partOf,alias)
      const first=initialContext(facet.matrix)
      if(first)for(const base of bases)extra.set(base.id,partOf(base.id)+'/'+first)
      for(const token of contextual){
        if(byId.has(token.id))throw Error('Duplicate context channel '+token.id)
        graph.theme.push(token)
        byId.set(token.id,token)
        bases.push(token)
      }
    }
    if(!policy?.enabled)continue
    const parts=new Set(bases.map(base=>partOf(base.id)))
    for(const part of Object.keys(policy.rows??{}))if(!parts.has(part)&&!inactivePart(facet.matrix,part,parts))throw Error('Missing visual part '+part)
    for(const base of bases)for(const state of policy.active){
      const part=partOf(base.id)
      const source=visualSource(policy,part,state)
      if(source!==state)continue // Project inherited variants directly from their source.
      const id=visualId(base.id,state)
      if(byId.has(id))throw Error('Duplicate visual variant '+id)
      const row=policy.rows?.[part]?.[state]
      if(row?.targets&&!row.targets.includes(base.id)&&!row.values?.[base.id])continue
      const token=alias(id,base.id)
      if(row?.independent)for(const mode of ['light','dark'] as const){
        const snapshot=row.copy?.[base.id]
        const value=row.values?.[base.id]?.[mode]??snapshot?.[mode]
        if(snapshot)token[`${mode}OpacityRef`]=snapshot[`${mode}OpacityRef`]
        if(value!==undefined){
          if(archetypeColorPath(value))references.add(value)
          else if(!palette.has(value)&&!(isMetaColor(value)&&byId.has(value))&&!/^#[a-f0-9]{6}([a-f0-9]{2})?$/i.test(value))throw Error('Missing visual reference '+id+' → '+value)
          token[mode]=value
          token[`${mode}Origin`]='user'
        }else if(row.pattern){
          const channel=base.id.endsWith('/border')?'border':base.id.endsWith('/foreground')?'foreground':'background'
          const tones=effectiveSurfaceStateTones(config.themes.statePattern,config.themes.transparency,channel)
          let ref=base.id
          const visited=new Set<string>()
          while(byId.has(ref)){
            if(visited.has(ref))throw Error('Cyclic visual reference '+ref)
            visited.add(ref)
            const next=byId.get(ref)!
            token[`${mode}OpacityRef`]??=next[`${mode}ColorValue`]?.opacityRef??next[`${mode}OpacityRef`]
            ref=next[`${mode}ColorValue`]?.colorRef??next[mode]
          }
          if(palette.has(ref))token[mode]=shiftSurfaceTone(graph.colors.filter(c=>c.name.slice(0,c.name.lastIndexOf('/'))===ref.slice(0,ref.lastIndexOf('/'))&&(!c.supplemental||c.name===ref)),ref,tones[state],mode).reference
          else delete token[`${mode}OpacityRef`]
        }
        const opacity=config.themes.transparency.overrides[id]?.[mode]
        if(opacity)token[`${mode}OpacityRef`]=opacity
      }
      graph.theme.push(token)
      byId.set(id,token)
    }
  }
  const appearance=config.axes?.selection.appearance
  const patches=appearance&&config.themes.revision?.appearanceBindings?.[appearance]
  if(appearance&&patches){
    const mode=config.axes!.appearance[appearance].colorMode
    for(const [path,value] of Object.entries(patches)){
      if(!path.startsWith('themes/extends/'))continue
      const token=byId.get(path)
      if(!token)continue
      const local=visualRow(config,path)?.values?.[visualBase(path)]?.[mode]
      const opacity=config.themes.transparency.overrides[path]?.[mode]
      const opacityRef=opacity&&opacity!=='inherit'?opacity:value.opacityRef
      token[mode]=local??value.colorRef
      token[`${mode}ColorValue`]={colorRef:token[mode],opacityRef}
      token[`${mode}OpacityRef`]=opacityRef
      delete token[`${mode}Hex`]
    }
  }
  // A derived definition links matching generated coordinates to the parent.
  // Local state edits win per mode. Unshared coordinates keep their own rules.
  for(const [owner,facet] of Object.entries(facets)){
    if(!facet.parent)continue
    if(facet.parent.startsWith('theme/default/archetypes/')&&!graph.theme.some(t=>t.id.startsWith(facet.parent+'/')))
      throw Error('Missing archetype parent '+facet.parent)
    for(const row of graph.theme){
      if(!ownsFacetPath(config,owner,row.id)||!row.id.match(/\/(state|intent|treatment|variant-[a-z0-9-]+)\//))continue
      const element=facet.elements?.find(part=>row.id.startsWith(part+'/'))??owner
      const origin=baseElement(config,owner,element)
      if(!origin)continue
      let source=origin+row.id.slice(element.length)
      if(origin.startsWith('theme/default/archetypes/')){
        const state=tableAxes(row.id).state
        if(!state)continue
        const base=byId.get(visualBase(row.id))?.light
        if(!base?.startsWith(origin+'/'))continue
        source=base.replace('/state/default/','/state/'+state+'/')
        if(source===base)source=visualId(base,state as Variant)
      }
      if(!byId.has(source))continue
      const local=visualRow(config,row.id)?.values?.[visualBase(row.id)]
      for(const mode of ['light','dark'] as const){
        if(local?.[mode]!==undefined)continue
        row[mode]=source
        row[`${mode}Origin`]='inherited'
        row[`${mode}OpacityRef`]=config.themes.transparency.overrides[row.id]?.[mode]
      }
    }
  }
  for(const id of references){
    const row=byId.get(id)
    if(!row)throw Error('Missing visual reference '+id)
    if(row.backgroundSource?.type==='gradient')throw Error('Incompatible color reference '+id)
  }
}

/** Multipart preset membership is a view over the original contract, not additional tokens. */
export function definitionPaths(owner:string,paths:readonly string[]){
  const prefix=owner+'/'
  if(owner===scrollRoot)
    return ['track','thumb'].map(key=>prefix+key).filter(id=>paths.some(path=>path.startsWith(id+'/')))
  return [owner]
}

export function updateVisualPolicy(config:ThemeBuilderConfig,owner:string,change:(p:VisualStates)=>void){
  if(config.themes.revision?.version!==53)throw Error('Editable definitions require Core 53')
  const root=facetOwner(config,owner)
  const schema=(config.themes.extended.facets??={})[root]??={}
  const policy:VisualStates=structuredClone(schema.states??{enabled:false,active:[]})
  change(policy)
  if(policy.enabled)for(const part of Object.keys(policy.rows??{}))for(const state of policy.active)visualSource(policy,part,state)
  schema.states=policy
}
