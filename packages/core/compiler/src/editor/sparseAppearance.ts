import {initialContext,contextPath,ownsFacetPath,activeContext,contextOf,withoutContext} from './themeFacets'
import {isClassicVersion} from '@alma-tokens/tokens/recipe-facets'
import {availableSurface,controlPaintState,type SurfaceOwner} from './intentPolicy'
import {resolveSemanticIdentity,semanticAxes,CARD_SURFACE_ROOT} from '../semanticPath'
import type {ResolvedAlias,ThemeBuilderConfig} from './domain'
import {shiftSurfaceTone} from './surfaceModel'
import {archetypeColorPath,isClassicChannel,metaColorPath} from './keyColorReference'
import {createColorMaterializer} from '../colorMaterialization'
import type {ContrastGraph} from './contrast'

const root='theme/default/archetypes/'
const panel=CARD_SURFACE_ROOT+'/intent/panel/treatment/solid/state/default/'
export function sparsePath(path:string){
  if(!path.startsWith(root))return path
  const suffix=path.slice(root.length)
  if(/^(page|view|canvas|sidebar)\//.test(suffix))return root+'layout/'+suffix
  if(suffix.startsWith('panel/treatment/subtle/'))return 'theme/default/composed/panel/subtle/'+suffix.split('/').at(-1)
  if(suffix.startsWith('panel/'))return panel+suffix.split('/').at(-1)
  return path
}

function identify(row:ResolvedAlias,id:string):ResolvedAlias {
  return {...row,id,exportId:id,canonicalIdentity:id,semanticAxes:semanticAxes(id),semantic:resolveSemanticIdentity(id)}
}
const modes=['light','dark'] as const
export function bind(row:ResolvedAlias,mode:typeof modes[number],colorRef:string,opacityRef?:string){
  row[mode]=colorRef
  delete row[`${mode}Hex`]
  row[`${mode}ColorValue`]=opacityRef?{colorRef,opacityRef}:undefined
  row[`${mode}OpacityRef`]=opacityRef
  delete row[`${mode}AlphaRef`]
  delete row[`${mode}Alpha`]
  delete row[`${mode}Materialized`]
}

export function sparseAppearance(config:ThemeBuilderConfig,rows:ResolvedAlias[]){
  const revision=config.themes.revision!
  const result=new Map<string,ResolvedAlias>()
  const content=revision.content
  for(const row of rows){
    if(row.id.startsWith(panel)&&!row.id.endsWith('/foreground')&&row.lightOrigin!=='user'&&row.darkOrigin!=='user')continue
    const id=sparsePath(row.id)
    const token=identify(row,id)
    for(const mode of modes){
      token[mode]=sparsePath(row[mode])
      const value=token[`${mode}ColorValue`]
      if(value)token[`${mode}ColorValue`]={...value,colorRef:sparsePath(value.colorRef)}
      if(content?.base&&id.startsWith(root+'text/')&&token[`${mode}Origin`]!=='user'&&token[mode].startsWith('neutral/'))
        bind(token,mode,content.base+token[mode].slice(7),value?.opacityRef)
    }
    if(result.has(id))throw Error('Conflicting channel '+id)
    result.set(id,token)
  }
  for(const role of ['success','danger','warning','info','debug']){
    const id=root+'text/'+role+'/foreground'
    if(result.has(id))continue
    const ref=metaColorPath(role==='debug'?'neutral':role)
    const anchor=result.get(ref)
    if(!anchor)throw Error('Missing text source '+ref)
    result.set(id,identify({id,light:anchor.light,dark:anchor.dark,label:'Text / '+role,lightOrigin:'inherited',darkOrigin:'inherited'},id))
  }
  for(const [id,row] of result){
    if(!id.startsWith(root+'text/')||!id.endsWith('/foreground'))continue
    const role=id.slice((root+'text/').length).split('/')[0]
    const multiplier=content?.icons?.[role]??content?.iconOpacity??1
    if(!Number.isFinite(multiplier)||multiplier<0||multiplier>1)throw Error('Invalid icon opacity '+role)
    const opacityRef=multiplier===1?undefined:'opacity/'+Number((100*multiplier).toFixed(8))
    const key=id.replace('/text/','/icon/')
    const token=identify(row,key)
    for(const mode of modes)bind(token,mode,id,opacityRef)
    result.set(key,token)
  }
  return [...result.values()]
}

/** Apply only declared relationships on the existing, appearance-specific graph.
 * The materializer owns alias traversal and effective opacity. */
export function applyChannelMappings(config:ThemeBuilderConfig, graph:ContrastGraph, stage:'base'|'classic'|'links'|'borders'='base'){
  const mappings=config.themes.revision?.relative
  if(!mappings)return
  const byId=new Map(graph.theme.map(row=>[row.id,row]))
  const color=new Map(graph.colors.map(row=>[row.name,row]))
  const material=createColorMaterializer(graph.theme,graph.colors,graph.foundations,graph.opacity)
  const available=graph.foundations.filter(t=>t.kind==='opacity').sort((a,b)=>a.value-b.value)
  const classic=isClassicVersion(config.themes.revision?.version)
  const rev=config.themes.revision
  const domains=new Map<SurfaceOwner,ReturnType<typeof availableSurface>>()
  function dormant(path:string){
    if(rev?.version!==53)return false
    for(const [owner,facet] of Object.entries(config.themes.extended.facets??{})){
      const matrix=facet.matrix
      if(!matrix)continue
      const key=contextOf(matrix,path)
      if(!key||activeContext(matrix,key))continue
      const base=contextPath(withoutContext(path,key),initialContext(matrix))
      if(byId.has(base)&&(ownsFacetPath(config,owner,base)||Object.entries(config.themes.extended.tables??{}).some(
        ([id,table])=>(id===owner||ownsFacetPath(config,owner,id))&&Object.values(table.channels??{}).includes(base))))return true
    }
    if(!path.startsWith(root))return false
    const owner=path.split('/')[3] as SurfaceOwner
    if(!['controlSurface','inputSurface','itemSurface','cardSurface'].includes(owner))return false
    if(!domains.has(owner))domains.set(owner,availableSurface(config,owner))
    const domain=domains.get(owner)!
    const {intent,treatment,state}=semanticAxes(path)
    return domain.supported.includes(intent)&&(!domain.active.includes(intent)||
      ['solid','outline','transparent'].includes(treatment)&&!domain.treatments.some(t=>t===treatment)||
      owner==='controlSurface'&&controlPaintState(rev,intent,treatment,state)!==state)
  }
  const late=(path:string)=>classic&&isClassicChannel(path)
  const compatible=(path:string)=>classic&&late(path)?
    /^theme\/default\/archetypes\/(inputSurface|itemSurface|cardSurface)\/.+\/(background|foreground|foregroundLow|foregroundSubtle|foregroundPlaceholder|border|borderContrast)$/.test(path):/^theme\/default\/archetypes\/(layout|controlSurface|cardSurface)\/.+\/(background|foreground|border)$/.test(path)
  for(const mode of modes){
    const visiting=new Set<string>(),done=new Set<string>()
    function apply(path:string){
      const mapping=mappings![path]?.[mode]
      if(!mapping||done.has(path))return
      // An authored edge may point at a channel created later in the same graph.
      const link=rev?.version===53&&mapping.mode==='manual'&&archetypeColorPath(path)&&
        (!compatible(path)||archetypeColorPath(mapping.ref))
      const emphasis=link&&/\/border(?:Low|Medium|High)$/.test(mapping.ref)
      if((emphasis?'borders':link?'links':late(path)?'classic':'base')!==stage)return
      if(emphasis&&path.endsWith('/border'))throw Error('A base border cannot depend on derived emphasis '+path)
      if(visiting.has(path))throw Error('Cyclic relative channel '+path)
      visiting.add(path)
      const row=byId.get(path)
      if(!row&&dormant(path)){visiting.delete(path);return}
      if(!row||(!link&&!compatible(path))||(link&&row.borderDerivation)||row.backgroundSource?.type==='gradient')throw Error('Invalid channel target '+path)
      const {ref}=mapping
      if(mapping.mode==='manual'){
        if(link&&archetypeColorPath(ref)){
          const source=byId.get(ref)
          if(!source)throw Error('Missing channel reference '+path+' → '+ref)
          if(source.backgroundSource?.type==='gradient')throw Error('Incompatible color reference '+ref)
        }else if(!color.has(ref)&&!(classic&&(/^#[a-f0-9]{6}$/i.test(ref)||rev?.version===53&&/^#[a-f0-9]{8}$/i.test(ref)))&&!(ref.startsWith(metaColorPath(''))&&byId.has(ref)))throw Error('Invalid manual reference '+ref)
        const opacity=link?config.themes.transparency.overrides[path]?.[mode]:undefined
        bind(row,mode,ref,opacity&&opacity!=='inherit'?opacity:mapping.opacityRef??(link?row[`${mode}ColorValue`]?.opacityRef??row[`${mode}OpacityRef`]:undefined))
        if(link&&row.stateSource){
          row.stateSource={...row.stateSource}
          delete row.stateSource[mode]
        }
      }else{
        const {toneShift,opacityShift}=mapping
        if(mapping.mode!=='basedOn'||!compatible(ref)||!byId.has(ref)||!Number.isSafeInteger(toneShift)||!Number.isSafeInteger(opacityShift))throw Error('Invalid channel reference '+ref)
        if(classic){
          const family=(path:string)=>path.split('/').at(-1)!.replace(/(Contrast|Low|Subtle|Placeholder)$/,'')
          if(family(path)!==family(ref)||ref.endsWith('/foregroundLow')&&!path.endsWith('/foregroundLow'))
            throw Error('Incompatible channel reference '+path+' → '+ref)
        }
        apply(ref)
        if(byId.get(ref)?.backgroundSource?.type==='gradient')throw Error('Cannot shift gradient '+ref)
        if(!toneShift&&!opacityShift)bind(row,mode,ref)
        else{
          const value=material.resolve(ref,mode)
          let anchor=ref
          while(byId.has(anchor)){
            const source=byId.get(anchor)!
            anchor=source[`${mode}ColorValue`]?.colorRef??source[mode]
          }
          if(!color.has(anchor))throw Error('Missing palette scale '+anchor)
          const family=anchor.slice(0,anchor.lastIndexOf('/'))
          const scale=graph.colors.filter(t=>t.name.slice(0,t.name.lastIndexOf('/'))===family&&(!t.supplemental||t.name===anchor))
          const shifted=shiftSurfaceTone(scale,anchor,toneShift,mode)
          const index=available.findIndex(t=>Math.abs(t.value-value.a)<1e-8)
          if(index<0)throw Error('No compatible opacity step for '+ref)
          const alpha=available[Math.min(available.length-1,Math.max(0,index+opacityShift))]
          bind(row,mode,shifted.reference,alpha.value===1?undefined:alpha.name)
        }
      }
      row[`${mode}Origin`]='user'
      visiting.delete(path)
      done.add(path)
    }
    for(const id of Object.keys(mappings!))apply(id)
  }
}
