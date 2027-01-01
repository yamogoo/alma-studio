import {generateTokenDocument} from './tokenIo'
import {initialize} from './engine/project'
import {resolveSemanticIdentity,semanticAxes, CONTROL_SURFACE_ROOT, SURFACE_MODEL_ROOT} from '../semanticPath'
import {actionVariants} from './intentPolicy'
import {metaColors,metaColorPath} from './metaColors'
import {reviewControlConsolidation} from './controlMigration'
import {readRegistry} from './dtcg/registry'
import {stableJson} from './dtcg/graph'
import type {ThemeBuilderConfig} from './domain'

const source=/^(theme\/default\/(?:models\/surface|archetypes\/controlSurface|control\/(?:button\/controlSurface|input))\/intent\/)([^/]+)(?=\/|$)/
export function successorPath(path:string) {
  return path.replace(source,(_,prefix,name)=>prefix+(name==='action'?'neutral':name))
}
const retired=(id:string)=>['neutral','neutralInverse','neutral-inverse'].includes(source.exec(id)?.[2]??'')
const subtle=(id:string)=>id.includes('/treatment/subtle/') && (
  id.startsWith('card/intent/')||id.startsWith(SURFACE_MODEL_ROOT+'/')||
  id.startsWith(CONTROL_SURFACE_ROOT+'/')||id.startsWith('theme/default/archetypes/cardSurface/')||
  id.startsWith('theme/default/control/button/controlSurface/')||id.startsWith('theme/default/control/input/')||
  id.startsWith('theme/default/control/button/trigger/'))
const cardSource='theme/default/archetypes/cardSurface/intent/neutral/treatment/subtle/state/default/'
const treeSource=CONTROL_SURFACE_ROOT+'/intent/accent/treatment/subtle/state/selected/'
const treeTarget='theme/default/composed/tree/selected/'
const localCard='theme/default/composed/card/'

// Compare the actual resolved consumer values, including inherited appearances,
// before offering a candidate. The source pin remains the historical inventory.
function inspect(config:ThemeBuilderConfig) {
  const values=new Map<string, (path:string)=>string>()
  const registry=readRegistry(config,'oklch',{onMaterial:(id,material,mode)=>{
    values.set(id,path=>JSON.stringify(material.resolve(path,mode)))
  }})
  return {registry,values}
}

function reviewSubtle(source:ThemeBuilderConfig, conflicts:Set<string>){
  const reference=initialize({revision:46}).config
  const preset=reference.themes
  const theme=source.themes
  // The source preset's converted slots belong to Input and Button. Neither
  // those records nor Surface state overrides are ComposeCard color channels.
  const bindings=(theme.default?.bindings??[]).filter(row=>subtle(row.id))
  const states=Object.entries(theme.stateOverrides??{}).filter(([id])=>subtle(id))
  const compare=(id:string,value:unknown,expected:unknown)=>{
    if(!expected||stableJson(value)!==stableJson(expected))conflicts.add('Review authored Subtle mapping: '+id)
  }
  for(const role of source.opacity)if(role.id.startsWith('opacity/surface/treatment/subtle/'))
    compare(role.id,role,reference.opacity.find(entry=>entry.id===role.id))
  for(const [id,mode] of Object.entries(source.axes?.appearance??{})){
    const key='effect/background/surface/treatment/subtle/blur'
    const effect=mode.backgrounds?.[key]
    if(effect)compare(id+'.'+key,effect,reference.axes?.appearance[id]?.backgrounds?.[key])
  }
  for(const [id,value] of Object.entries(theme.surfaceBases?.defaults??{})){
    if(retired(id)&&value!==preset.surfaceBases?.defaults?.[id])conflicts.add('Review retired Neutral base '+id)
  }
  const pattern=theme.statePattern.treatmentPatterns?.subtle
  if(pattern)compare('Subtle state pattern',pattern,preset.statePattern.treatmentPatterns?.subtle)
  for(const [rows,defaults] of [[bindings,preset.default?.bindings??[]],[theme.aliases,preset.aliases]] as const){
    const standard=new Map(defaults.map(row=>[row.id,row]))
    for(const row of rows)if(subtle(row.id))compare(row.id,row,standard.get(row.id))
  }
  for(const [id,row] of states)compare(id,row,preset.stateOverrides?.[id])
  for(const [appearance,entries] of Object.entries(theme.revision?.appearanceBindings??{}))
    for(const [id,row] of Object.entries(entries))if(subtle(id))compare(id,row,preset.revision?.appearanceBindings?.[appearance]?.[id])
  for(const layer of [theme.default?.surfaceEffects,theme.surfaceBases?.branches,theme.surfaceBases?.offsets,
    theme.transparency.overrides,theme.stateApplications])
    for(const id of Object.keys(layer??{}))if(subtle(id))conflicts.add('Review authored Subtle mapping: '+id)
  for(const mappings of [source.composition?.mappings,...Object.values(source.composition?.themes??{})])
    for(const [owner,mapping] of Object.entries(mappings??{})){
      if(mapping?.surface?.includes('/treatment/subtle') && !(owner==='card'&&mapping.surface==='card/intent/neutral/treatment/subtle'))
        conflicts.add('Choose a local Subtle binding for '+owner)
    }
  return {bindings:bindings.map(row=>row.id),states:states.map(([id])=>id)}
}
/** Project typed slots from the historical source exactly once, never arbitrary metadata. */
export function upgradeSurfaces(input:ThemeBuilderConfig,origin:'new'|'migration'){
  const config=structuredClone(input)
  const t=config.themes, revision=t.revision
  if(revision?.version!==46)throw Error('Expected Core 46')
  const keys=metaColors(config)
  const parent=keys.find(row=>row.name==='action')
  if(!parent)throw Error('Missing Meta Action')
  for(const key of actionVariants){
    const name='action-'+key
    if(!keys.some(row=>row.name===name))keys.push({name,light:parent.light,dark:parent.dark})
  }
  const meta=t.default!.meta!
  meta.color=Object.fromEntries(keys.map(({name,...row})=>[name,row]))
  const local=t.default!.bindings??=[]
  const project=<T>(values:Record<string,T>)=>{
    const rows:Record<string,T>=Object.create(null)
    for(const [path,value] of Object.entries(values)){
      if(retired(path)||subtle(path))continue
      const next=successorPath(path)
      if(Object.hasOwn(rows,next))throw Error('Conflicting source '+path)
      rows[next]=value
    }
    return rows
  }
  // Tree selected consumes the state result, not the treatment seed.
  // Project the actual references once, retaining appearance-specific deltas.
  const axes=input.axes!
  const opacity=new Map(input.opacity.map(row=>[row.id,row.reference]))
  const patches=revision.appearanceBindings??={}
  for(const appearance of ['light','dark',...Object.keys(axes.appearance).filter(id=>id!=='light'&&id!=='dark')]){
    const mode=axes.appearance[appearance].colorMode
    const doc=generateTokenDocument({...input,axes:{...axes,selection:{...axes.selection,appearance}}},false)
    for(const channel of ['background','foreground']){
      const id=treeTarget+channel
      const value=doc.theme.find(row=>row.id===treeSource+channel)?.[mode]
      if(!value)throw Error('Review missing Tree selection '+channel)
      const {colorRef}=value
      const opacityRef=value.opacityRef&&opacity.get(value.opacityRef)||value.opacityRef
      let row=local.find(row=>row.id===id)
      if(appearance==='light'){
        if(row)throw Error('Review local Tree binding '+id)
        row={id,label:'Tree / Selected / '+channel,light:colorRef,dark:colorRef}
        local.push(row)
      }
      if(!row)throw Error('Missing Tree selection '+id)
      if(appearance===mode){
        row[mode]=colorRef
        row[`${mode}OpacityRef`]=opacityRef
      }else if(row[mode]!==colorRef||row[`${mode}OpacityRef`]!==opacityRef){
        (patches[appearance]??={})[id]={colorRef,opacityRef}
      }
    }
  }
  for(const row of t.aliases){
    if(row.id.startsWith('card/intent/neutral/treatment/subtle/')){
      const id=localCard+row.id.split('/').at(-1)
      if(local.some(binding=>binding.id===id))throw Error('Review local binding '+id)
      local.push({...row,id,exportId:id,semantic:resolveSemanticIdentity(id)})
    }
  }
  // A retained slot can refer to an opacity owner which does not survive
  // projection. Preserve its direct foundation source before retiring the role.
  function retainedOpacity(id:string){
    if(!id.startsWith('opacity/surface/treatment/subtle/'))return id
    const source=opacity.get(id)
    if(!source)throw Error('Missing opacity source · '+id)
    return source
  }
  function bindings(rows:typeof t.aliases){
    return rows.filter(row=>!retired(row.id)&&!subtle(row.id)).map(row=>{
      row.id=successorPath(row.id)
      if(row.exportId)row.exportId=successorPath(row.exportId)
      for(const mode of ['light','dark'] as const){
        row[mode]=successorPath(row[mode])
        const key=`${mode}OpacityRef` as const
        const ref=row[key]
        if(ref)row[key]=retainedOpacity(ref)
      }
      return row
    })
  }
  t.aliases=bindings(t.aliases)
  t.default!.bindings=bindings(local)
  if(t.componentOverrides)t.componentOverrides=bindings(t.componentOverrides)
  revision.convertedSlots=revision.convertedSlots?.filter(id=>!retired(id)&&!subtle(id)).map(successorPath)
  for(const [id,values] of Object.entries(revision.appearanceBindings??{})){
    revision.appearanceBindings![id]=project(values)
    for(const value of Object.values(revision.appearanceBindings![id])){
      value.colorRef=successorPath(value.colorRef)
      if(value.opacityRef)value.opacityRef=retainedOpacity(value.opacityRef)
    }
  }
  if(t.default!.surfaceEffects)t.default!.surfaceEffects=project(t.default!.surfaceEffects)
  if(t.stateOverrides)t.stateOverrides=project(t.stateOverrides)
  if(t.stateApplications)t.stateApplications=project(t.stateApplications)
  t.transparency.overrides=project(t.transparency.overrides)
  const bases=t.surfaceBases??={version:1,branches:{}}
  bases.branches=project(bases.branches)
  if(bases.offsets)bases.offsets=project(bases.offsets)
  const defaults=bases.defaults=project(bases.defaults??{})
  defaults[SURFACE_MODEL_ROOT+'/intent/neutral']??=metaColorPath('action')
  for(const key of actionVariants)defaults[SURFACE_MODEL_ROOT+'/intent/action-'+key]??=metaColorPath('action-'+key)
  for(const appearance of Object.values(config.axes!.appearance)){
    appearance.colorOverrides=project(appearance.colorOverrides)
    if(appearance.backgroundSources)appearance.backgroundSources=project(appearance.backgroundSources)
    for(const source of Object.values(appearance.backgroundSources??{}))
      if(source.type==='color')source.ref=successorPath(source.ref)
    for(const [id,value] of Object.entries(appearance.colorOverrides))appearance.colorOverrides[id]=successorPath(value)
  }
  for(const entries of Object.values(config.components.recipeOverrides?.appearances??{}))
    for(const [owner,rules] of Object.entries(entries))for(const rule of rules){
      if(['Button','Input'].includes(owner)&&rule.when.intent==='action')rule.when.intent='neutral'
      for(const fields of Object.values(rule.set))for(const value of Object.values(fields))
        if(value&&typeof value==='object'&&'token' in value)value.token=successorPath(value.token)
    }
  for(const product of config.products)for(const token of product.tokens)
    for(const mode of ['light','dark'] as const)token[mode].ref=successorPath(token[mode].ref)
  config.opacity=config.opacity.filter(row=>!row.id.startsWith('opacity/surface/treatment/subtle/'))
  delete t.statePattern.treatmentPatterns?.subtle
  for(const mode of Object.values(config.axes!.appearance))
    delete mode.backgrounds?.['effect/background/surface/treatment/subtle/blur']
  const controls=revision.generation?.controlSurface
  if(controls){
    const action=config.colors.sources.find(row=>row.role.toLowerCase()==='action')
    if(action&&controls[action.id])delete controls[action.id].generateInverse
  }
  for(const layer of [config.composition?.mappings,...Object.values(config.composition?.themes??{})]){
    if(layer?.item?.surface==='surface/intent/action/treatment/transparent/prominence/high')
      layer.item.surface='cardSurface/intent/item/treatment/transparent'
    if(layer?.control?.surface==='surface/intent/action/treatment/solid/prominence/high')
      layer.control.surface='controlSurface/intent/neutral/treatment/solid'
    if(layer?.card?.surface==='card/intent/neutral/treatment/subtle')
      layer.card.surface='cardSurface/intent/neutral/treatment/solid/state/default'
  }
  delete revision.prominence
  revision.version=47
  revision.origin=origin
  return config
}

export function previewSparseMigration(source:ThemeBuilderConfig){
  const conflicts=new Set<string>()
  if(source.themes.revision?.version!==46)return {conflicts:['Expected a Core 46 source pin']}
  try{
    const before=inspect(source)
    const impact=reviewControlConsolidation(source,before.registry)
    const original=source.themes.revision
    const known=original?.generation?.controlSurface?.[impact.successor.roleRef]
    if(known?.generateInverse===false)conflicts.add('Review disabled Action inverse before migrating')
    if(original?.generation?.patterns?.inverse)conflicts.add('Review authored inverse state pattern before migrating')
    if(original?.intentReplacements?.action||original?.intentReplacements?.neutral)
      conflicts.add('Review previous ControlSurface intent replacements')
    for(const layer of [source.composition?.mappings,...Object.values(source.composition?.themes??{})]){
      const item=layer?.item?.surface
      if(item && item!=='surface/intent/action/treatment/transparent/prominence/high')
        conflicts.add('Review custom item binding '+item)
      const control=layer?.control?.surface
      if(control && control!=='surface/intent/action/treatment/solid/prominence/high')
        conflicts.add('Review custom control binding '+control)
    }
    const inventory=reviewSubtle(source,conflicts)
    for(const message of impact.conflicts)conflicts.add(message)
    const theme=source.themes
    const review=(id:string)=>{
      if(subtle(id))conflicts.add('Choose a local recipe binding for Subtle: '+id)
      if(id.startsWith(CONTROL_SURFACE_ROOT+'/')&&semanticAxes(id).prominence)conflicts.add('Resolve Prominence: '+id)
    }
    for(const row of [...theme.aliases,...theme.default?.bindings??[],...theme.componentOverrides??[]]){
      if(row.lightOrigin==='user'||row.darkOrigin==='user'||theme.componentOverrides?.includes(row))review(row.id)
      review(row.light)
      review(row.dark)
    }
    for(const [id,row] of Object.entries(theme.stateOverrides??{}))
      if(row.lightOrigin==='user'||row.darkOrigin==='user')review(id)
    for(const entries of Object.values(source.components.recipeOverrides?.appearances??{}))
      for(const [owner,rules] of Object.entries(entries))for(const rule of rules)
        if(rule.when.treatment==='subtle')conflicts.add('Choose a local Subtle binding for '+owner)
    for(const appearance of Object.values(source.axes!.appearance))
      for(const key of [...Object.keys(appearance.colorOverrides),...Object.keys(appearance.backgroundSources??{})])review(key)
    if(!conflicts.size){
      const candidate=upgradeSurfaces(source,'migration')
      const inverse=source.themes.default?.meta?.color?.['action-inverse']
      if(inverse)for(const mode of ['light','dark'] as const)
        if(inverse[mode]!==metaColors(candidate).find(row=>row.name==='action-inverse')?.[mode])
          (candidate.themes.revision!.manualInverse??={})[mode]=true
      const {registry,values}=inspect(candidate)
      const paths=new Set(before.registry.tokens.map(token=>token.metadata.id))
      const pairs=new Map([...impact.moves].filter(([id])=>paths.has(id)&&!subtle(id)))
      for(const channel of ['background','foreground','border'])pairs.set(cardSource+channel,localCard+channel)
      for(const channel of ['background','foreground'])pairs.set(treeSource+channel,treeTarget+channel)
      for(const [appearance,resolve] of before.values){
        const next=values.get(appearance)
        for(const [from,to] of pairs)if(resolve(from)!==next?.(to))
          conflicts.add('Visual change requires review in '+appearance+' at '+from)
      }
      for(const issue of registry.diagnostics)if(issue.severity==='error')conflicts.add(issue.message)
      if(!conflicts.size)return {candidate,impact,inventory,conflicts:[],source:stableJson(source)}
    }
  }catch(error){conflicts.add((error as Error).message)}
  return {conflicts:[...conflicts]}
}
