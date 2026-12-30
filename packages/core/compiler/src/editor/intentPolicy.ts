import {isClassicVersion} from '@alma-tokens/tokens/recipe-facets'
import {isSparseVersion,itemOnlyCardStates} from '@alma-tokens/tokens/recipe-facets'
import {controlPath,SURFACE_MODEL_ROOT} from '../semanticPath'
import {mergeIntents,selectableMetaRoles} from './archetypeExtensions'
import {cleanRolePath} from './colorRole'
import { moveScaleStep } from '@alma-tokens/colors'
import { canonicalTreatments, actionVariants, buttonDefaults, inputDefaults } from '@alma-tokens/tokens/recipe-facets'
import type { InteractionState, ThemeBuilderConfig } from './domain'
import type { SurfaceStateChannel, SurfaceStateToneOffsets } from './surfaceModel'

export type IntentOwner = 'controlSurface' | 'cardSurface'
export interface IntentRule { enabled?: boolean; generateInverse?: boolean }
export interface IntentSelection { supported?: string[]; defaultIntent?: string }
export interface IntentPattern {
  direction?: 'forward'|'reverse'
  offsets?: Partial<SurfaceStateToneOffsets>
  channels?: Partial<Record<SurfaceStateChannel,Partial<SurfaceStateToneOffsets>>>
}
export interface IntentPolicy {
  controlSurface?: Record<string,IntentRule>
  cardSurface?: Record<string,IntentRule>
  components?: Record<string,IntentSelection>
  patterns?: Partial<Record<'default'|'inverse',IntentPattern>>
}
export type ChannelMapping =
  | {mode:'manual';ref:string;opacityRef?:string}
  | {mode:'basedOn';ref:string;toneShift:number;opacityShift:number}
export {canonicalTreatments} from '@alma-tokens/tokens/recipe-facets'
// Core 46 Card identities are an explicit compatibility list, independent of Meta inventory.
const systemRoles = new Set(['neutral','accent','action','success','danger','warning','info','custom'])
// Core 49 shares the configured state matrix across all CardSurface intents.
export const cardStates = (intent:string,states:InteractionState[],version:ThemeRevision['version']) =>
  !itemOnlyCardStates(version)||intent==='item'?states:['default' as const]
export {actionVariants}
export interface ThemeRevision {
  borderPattern?:import('./borderPattern').BorderPattern
  borderBindings?:import('./borderPattern').BorderBindings
  surfaces?:SurfaceSelections
  input?: import('./validationPattern').InputPattern
  version:45|46|47|48|49|50|53
  manualInverse?:Partial<Record<'light'|'dark',boolean>>
  content?:{base?:string;iconOpacity?:number;icons?:Record<string,number>}
  relative?:Record<string,Partial<Record<'light'|'dark',ChannelMapping>>>
  origin:'new'|'migration'
  generation?:IntentPolicy
  intentReplacements?:Record<string,string>
  /** Sparse, appearance-specific role bindings in the converted recipe. */
  convertedSlots?:string[]
  /** Original provenance, independent of the user protection applied during 45 → 46. */
  unknownOutlineOrigins?: string[]
  appearanceBindings?:Record<string,Record<string,{colorRef:string;opacityRef?:string;local?:true}>>
  actionBackgroundLimit?:Partial<Record<'light'|'dark',string>>
  prominence?:{enabled:false}|{enabled:true;defaultValue:'low'|'high'}
}
export const defaultsByComponent={button:buttonDefaults.prominence,input:inputDefaults.prominence} as const
export function surfaceAxes(owner:IntentOwner, revision:ThemeRevision) {
  if(isSparseVersion(revision.version)){
    if(revision.prominence)throw Error('Core '+revision.version+' has no Surface Prominence')
    return owner==='cardSurface'?['intent','treatment','material','state']:['intent','treatment','state']
  }
  if(owner==='cardSurface')return ['intent','treatment','material','state']
  if (revision.prominence?.enabled && !['low','high'].includes(revision.prominence.defaultValue)) throw Error('Invalid ControlSurface prominence')
  return revision.prominence?.enabled?['intent','treatment','prominence','state']:['intent','treatment','state']
}

export function systemIntents(config:ThemeBuilderConfig,owner:IntentOwner, inherited?:IntentPolicy) {
  const revision=config.themes.revision
  const local=revision?.generation?.[owner]
  const roles=new Map<string,string>()
  for (const {role,id} of config.colors.sources) {
    const name=cleanRolePath(role)
    if (!name || name==='none')continue
    if (roles.has(name))throw Error('Duplicate color role '+name)
    roles.set(name,id)
  }
  // Frozen revisions also used palette mappings as generation inputs. Never infer
  // a semantic identity from a palette binding in the sparse contract.
  if(!isSparseVersion(revision?.version)){
    for (const name of Object.keys(config.colors.roles??{})) if (!roles.has(name)) roles.set(name,name)
  }
  const known=new Set(roles.values())
  for(const rules of [local,inherited?.[owner]])for(const [id,rule] of Object.entries(rules??{})) {
    if(!known.has(id))throw Error('Unknown color role reference '+id)
    if(!rule || Object.entries(rule).some(([k,v])=>!['enabled','generateInverse'].includes(k)||typeof v!=='boolean'))
      throw Error('Invalid generation rule '+id)
  }
  if(isSparseVersion(revision?.version)){
    for(const name of ['action','neutral'])if(!roles.has(name))throw Error('Missing mandatory role '+name)
    const make=(name:string,role:string,suffix='')=>{
      const roleRef=roles.get(role)!
      const rule=local?.[roleRef]??inherited?.[owner]?.[roleRef]
      if(rule?.enabled===false||rule?.generateInverse)throw Error('Incompatible generation rule '+name)
      return {owner,roleRef,roleName:role,name,id:roleRef+suffix,active:true,pattern:'default' as const,
        rule:{enabled:true,generateInverse:false},provenance:{enabled:'schema',generateInverse:'meta'}}
    }
    const list=[...roles.keys()].filter(name=>systemRoles.has(name) && (owner==='cardSurface'||!['neutral','action'].includes(name))).map(name=>make(name,name))
    if(owner==='controlSurface'&&revision?.version===53){
      list.unshift(make('action','action'),make('neutral','neutral'),make('inverse','action',':inverse'),
        ...actionVariants.filter(key=>key!=='inverse').map(key=>make('action-'+key,'action',':'+key)))
    }else if(owner==='controlSurface')list.unshift(make('neutral','action'),
      ...actionVariants.map(key=>make('action-'+key,'action',':'+key)))
    else list.push(make('panel','neutral',':panel'),make('item','neutral',':item'))
    if(new Set(list.map(d=>d.id)).size!==list.length||new Set(list.map(d=>d.name)).size!==list.length)
      throw Error('Duplicate generated '+owner+' intent')
    return list
  }
  return [...roles].flatMap(([name,roleRef])=>{
    const defaults={enabled:owner==='cardSurface'||name!=='neutral',generateInverse:owner==='controlSurface'&&name==='action'}
    const parent=inherited?.[owner]?.[roleRef],patch=local?.[roleRef]
    const rule={...defaults,...parent,...patch}
    const inverseName=name+'-inverse'
    if(roles.has(inverseName)||roles.has(name+'Inverse'))throw Error('Inverse intent name collision '+name)
    const from=(key:keyof IntentRule)=>patch?.[key]!==undefined?'local':parent?.[key]!==undefined?'inherited':'default'
    const definition={roleRef,owner,rule,provenance:{enabled:from('enabled'),generateInverse:from('generateInverse')}}
    return [
      {...definition,id:roleRef,name,active:rule.enabled,pattern:'default' as const},
      {...definition,id:roleRef+':inverse',name:inverseName,base:roleRef,active:rule.enabled && rule.generateInverse,pattern:'inverse' as const},
    ]
  })
}

// A generated intent ID (for example action:link) is not a role ID.
export function intentRoleOptions(config:ThemeBuilderConfig,owner:IntentOwner){
  if(!isSparseVersion(config.themes.revision?.version))
    return systemIntents(config,owner).filter(row=>row.pattern==='default').map(({id,name})=>({id,name}))
  return selectableMetaRoles(config)
}

export function intentDefinitions(config:ThemeBuilderConfig,owner:IntentOwner,inherited?:IntentPolicy){
  const definitions=mergeIntents(config,owner,systemIntents(config,owner,inherited))
  if(config.themes.revision?.version!==53)return definitions
  const names=availableSurface(config,owner).active
  return definitions.map(row=>({...row,active:row.active&&(owner==='cardSurface'&&row.name==='item'||names.includes(row.name))}))
}

export function effectiveIntents(definitions:ReturnType<typeof intentDefinitions>, ui:IntentSelection, product?:IntentSelection, optional=false) {
  const active=definitions.filter(d=>d.active).map(d=>d.id)
  const supported=ui.supported??active
  const requested=product?.supported??supported
  for(const list of [supported,requested]){
    if(!Array.isArray(list)||new Set(list).size!==list.length)throw Error('Invalid intent selection')
    for(const id of list) if(!definitions.some(d=>d.id===id))throw Error('Missing intent '+id)
  }
  if(requested.some(id=>!supported.includes(id)))throw Error('ProductDS cannot expand UIKit intents')
  const values=active.filter(id=>requested.includes(id))
  if(!values.length)throw Error('Empty effective intent selection')
  for(const [id,set] of [[ui.defaultIntent,active.filter(v=>supported.includes(v))],[product?.defaultIntent??ui.defaultIntent,values]] as const){
    if(optional && id===undefined)continue
    if(!id || !set.includes(id))throw Error('Unavailable default intent '+id)
  }
  return {values,defaultIntent:product?.defaultIntent??ui.defaultIntent,excluded:definitions.filter(d=>!values.includes(d.id)).map(d=>({
    id:d.id,reason:!d.active?'theme':!supported.includes(d.id)?'uikit':'product'
  }))}
}

/** State offsets address actual ordered stops, regardless of the scale's distribution. */
export function patternStep(steps:readonly number[],anchor:number,shift:number,direction:'forward'|'reverse'){
  if(!steps.includes(anchor)||!Number.isSafeInteger(shift)||!['forward','reverse'].includes(direction))
    throw Error('Invalid state pattern anchor, shift or direction')
  const start=direction==='reverse'?steps[steps.length-1-steps.indexOf(anchor)]:anchor
  return moveScaleStep(start,direction==='reverse'?-shift:shift,steps)
}
export function stateShift(pattern:IntentPattern|undefined,channel:SurfaceStateChannel,state:InteractionState,offset:number) {
  return state==='default'?0:pattern?.channels?.[channel]?.[state]??pattern?.offsets?.[state]??offset
}

/** Filter a component's active public domain before emitting variants or colors. */
export function buttonIntents(config:ThemeBuilderConfig,product?:IntentSelection) {
  const definitions=intentDefinitions(config,'controlSurface')
  const ui=config.themes.revision?.generation?.components?.button
  const domain=effectiveIntents(definitions,{
    defaultIntent:definitions.find(row=>row.name===(isSparseVersion(config.themes.revision?.version)?'neutral':buttonDefaults.intent))?.id,...ui,
  },product)
  const names=definitions.filter(row=>domain.values.includes(row.id)).map(row=>row.name)
  return {...domain,defaultIntent:domain.defaultIntent!,names,defaultName:definitions.find(row=>row.id===domain.defaultIntent)!.name}
}

/** Input exposes a semantic choice only when requested. Presentation stays local. */
export function inputIntents(config:ThemeBuilderConfig,product?:IntentSelection) {
  if(isClassicVersion(config.themes.revision?.version)){
    const fields=config.themes.revision.version===53?availableSurface(config,'inputSurface').active:['neutral','inverse',...Object.keys(config.themes.revision.input?.intents??{})]
    if(new Set(fields).size!==fields.length || fields.some(k=>!/^[-a-z0-9]+$/.test(k)||['primary','plain'].includes(k)))throw Error('Invalid InputSurface intent')
    const requested=product?.supported??fields
    if(!requested.length||config.themes.revision.version===53&&new Set(requested).size!==requested.length||requested.some(id=>!fields.includes(id))||product?.defaultIntent&&!requested.includes(product.defaultIntent))throw Error('Unavailable InputSurface intent')
    return {names:requested,values:requested,defaultName:product?.defaultIntent,defaultIntent:product?.defaultIntent,
      excluded:fields.filter(id=>!requested.includes(id)).map(id=>({id,reason:'product'}))}
  }
  const definitions=intentDefinitions(config,'controlSurface')
  const ui=config.themes.revision?.generation?.components?.input??{}
  const domain=effectiveIntents(definitions,ui,product,true)
  const names=definitions.filter(row=>domain.values.includes(row.id)).map(row=>row.name)
  if(names.some(name=>name==='primary'||name==='plain'))throw Error('Input intent conflicts with a local presentation')
  return {...domain,names,defaultName:definitions.find(row=>row.id===domain.defaultIntent)?.name}
}

/** Project sparse state and pattern inputs once, before resolving any appearance. */
export function extensionInputs(config:ThemeBuilderConfig):ThemeBuilderConfig['themes']&{inverseNames?:string[]}{
 const t=config.themes
 if(!t.extended?.archetypes?.controlSurface?.length)return t
 const definitions=intentDefinitions(config,'controlSurface')
 const children=definitions.filter(d=>d.operation==='add').map(d=>({
   child:d,source:definitions.find(parent=>parent.id===d.sourceId)!
 }))
 function inherit<T>(input:Record<string,T>={}){
   const entries={...input}
   for(const {source,child} of children){
     const segment='/intent/'+source.name+'/'
     for(const [key,value] of Object.entries(input)){
       if(!key.startsWith(SURFACE_MODEL_ROOT+'/')||!key.includes(segment))continue
       const next=key.replace(segment,'/intent/'+child.name+'/')
       if(!Object.hasOwn(entries,next))entries[next]=value
     }
   }
   return entries
 }
 return {...t,stateOverrides:inherit(t.stateOverrides),stateApplications:inherit(t.stateApplications),
   transparency:{...t.transparency,overrides:inherit(t.transparency.overrides)},
   surfaceBases:t.surfaceBases&&{...t.surfaceBases,branches:inherit(t.surfaceBases.branches),offsets:inherit(t.surfaceBases.offsets)},
   inverseNames:children.filter(({child})=>child.pattern==='inverse').map(({child})=>child.name)}
}

export type SurfaceOwner=IntentOwner|'itemSurface'|'inputSurface'
export type SurfaceTreatment=typeof canonicalTreatments[number]
export type ControlState='default'|'hover'|'pressed'|'selected'|'focused'|'disabled'
export interface PaintRow {
  initialized?:boolean
  independent:boolean
  source?:ControlState
}
export interface SurfaceSelection {
  intents?:string[]
  treatments?:SurfaceTreatment[]
}
export type ControlRows=Partial<Record<Exclude<ControlState,'default'>,PaintRow>>
export type SurfaceSelections=Partial<Record<SurfaceOwner,SurfaceSelection>> & {
  controlSurface?:SurfaceSelection & {
    selectionIntent?:string
    states?:ControlRows
    rows?:Record<string,Partial<Record<SurfaceTreatment,ControlRows>>>
  }
}

export const controlPreset=['action','neutral','accent','danger','success','warning','info','inverse'] as const
function selected<T extends string>(owner:SurfaceOwner,axis:string,requested:readonly T[],supported:readonly T[]){
  if(!Array.isArray(requested)||!requested.length)throw Error(owner+'.'+axis+' cannot be empty')
  const seen=new Set<string>()
  for(const id of requested){
    if(!supported.includes(id))throw Error('Unknown '+owner+'.'+axis+' '+id)
    if(seen.has(id))throw Error('Duplicate '+owner+'.'+axis+' '+id)
    seen.add(id)
  }
  return [...requested]
}
export function activeTreatments(revision:ThemeRevision,owner:SurfaceOwner):readonly SurfaceTreatment[]{
  if(revision.version!==53)return canonicalTreatments
  const defaults:readonly SurfaceTreatment[]=owner==='controlSurface'?['solid','outline']:canonicalTreatments
  return selected(owner,'treatments',revision.surfaces?.[owner]?.treatments??defaults,canonicalTreatments)
}

export function availableSurface(config:ThemeBuilderConfig,owner:SurfaceOwner){
  const rev=config.themes.revision!
  const definitions=owner==='inputSurface'||owner==='itemSurface'?[]:mergeIntents(config,owner,systemIntents(config,owner))
  const supported=owner==='itemSurface'?['item']:owner==='inputSurface'?['neutral','inverse',...Object.keys(rev.input?.intents??{})]:
    definitions.filter(d=>d.active&&!(owner==='cardSurface'&&d.name==='item')).map(d=>d.name)
  const defaults=owner==='controlSurface'&&rev.version===53?[...controlPreset,...definitions.filter(d=>d.active&&d.operation==='add').map(d=>d.name)]:supported
  const active=selected(owner,'intents',rev.surfaces?.[owner]?.intents??defaults,supported)
  if(new Set(supported).size!==supported.length)throw Error('Conflicting '+owner+' intent definitions')
  return {supported,active,treatments:activeTreatments(rev,owner)}
}

/** Paint links never change the interaction state used by recipe conditions. */
export function controlPaintState(rev:ThemeRevision,intent:string,treatment:string,state:string){
  if(rev.version!==53)return state
  const policy=rev.surfaces?.controlSurface
  const rows=policy?.rows?.[intent]?.[treatment as SurfaceTreatment]
  const visited=new Set<string>()
  let current=state
  while(current!=='default'){
    const key=current as Exclude<ControlState,'default'>
    if(!['focused','pressed','selected','hover','disabled'].includes(key))throw Error('Unknown paint state '+current)
    if(visited.has(key))throw Error('Cyclic ControlSurface paint link '+intent+'.'+treatment+'.'+[...visited,key].join(' → '))
    visited.add(key)
    const row=rows?.[key]??policy?.states?.[key]
    if(row?.independent||(!row&&key!=='focused'))break
    current=row?.source??(key==='focused'?'selected':'default')
  }
  return current
}

// Private inputs to the existing state generator. A field has no Selected
// interaction, even when a control using the same Meta role inherits it.
const fieldKey=(name:string)=>name==='inverse'?'action-inverse':'input-'+name
export function isFieldSeed(rev:ThemeRevision,key:string){
  return rev.version===53&&(key===fieldKey('inverse')||
    Object.keys(rev.input?.intents??{}).some(name=>fieldKey(name)===key))
}
export function fieldSeeds(config:ThemeBuilderConfig){
  const revision=config.themes.revision!
  const result=new Map<string,{key:string;role:string}>()
  if(revision.version!==53)return result
  const controls=availableSurface(config,'controlSurface')
  for(const name of inputIntents(config).names){
    if(name==='neutral')continue
    const role=name==='inverse'?'action':revision.input?.intents?.[name]
    const key=fieldKey(name)
    if(!role||!controls.supported.includes(role))throw Error('Missing InputSurface role '+name+' → '+role)
    if(controls.supported.includes(key))throw Error('Conflicting field source '+key)
    result.set(name,{key,role})
  }
  return result
}

export function validateSurfaces(config:ThemeBuilderConfig){
  const rev=config.themes.revision!
  if(rev.version!==53){
    if(rev.surfaces!==undefined)throw Error('Surface selection requires Core 53')
    return
  }
  const all=rev.surfaces
  for(const key of Object.keys(all??{})){
    if(!['controlSurface','cardSurface','itemSurface','inputSurface'].includes(key))throw Error('Unknown Surface '+key)
    const owner=key as SurfaceOwner
    const settings=all![owner]
    if(!settings||typeof settings!=='object'||Array.isArray(settings))throw Error('Invalid Surface '+owner)
    for(const axis of ['intents','treatments'] as const)
      if(settings[axis]!==undefined&&!Array.isArray(settings[axis]))throw Error('Invalid '+owner+'.'+axis)
    for(const prop of Object.keys(settings))
      if(!['intents','treatments'].includes(prop)&&!(owner==='controlSurface'&&['states','rows','selectionIntent'].includes(prop)))throw Error('Unsupported '+key+'.'+prop)
  }
  const controls=availableSurface(config,'controlSurface')
  const policy=all?.controlSurface
  const check=(rows:ControlRows,intent:string,treatment:string)=>{
    for(const [state,row] of Object.entries(rows)){
      if(state==='default'||!config.themes.states.some(key=>key===state)||typeof row?.independent!=='boolean'||row.source===state||
          row.source!==undefined&&!config.themes.states.includes(row.source))throw Error('Invalid ControlSurface state link '+state+' → '+row?.source)
      if(Object.keys(row).some(key=>!['source','independent','initialized'].includes(key))||
          row.initialized!==undefined&&typeof row.initialized!=='boolean')throw Error('Invalid ControlSurface row '+state)
      controlPaintState(rev,intent,treatment,state)
    }
  }
  check(policy?.states??{},'','')
  for(const [intent,byTreatment] of Object.entries(policy?.rows??{})){
    if(!controls.supported.includes(intent))throw Error('Missing ControlSurface intent '+intent)
    for(const [t,rows] of Object.entries(byTreatment)){
      if(!canonicalTreatments.some(value=>value===t))throw Error('Missing ControlSurface treatment '+t)
      check(rows!,intent,t)
    }
  }
  for(const owner of ['inputSurface','cardSurface','itemSurface','controlSurface'] as const){
    const {active,treatments}=owner==='controlSurface'?controls:availableSurface(config,owner)
    if(owner==='controlSurface'){
      const replacement=policy?.selectionIntent
      if(replacement!==undefined&&!active.includes(replacement))throw Error('Inactive Menu and Select replacement '+replacement)
      if(!replacement&&!active.includes('accent'))throw Error('Menu and Select require accent or an explicit selection replacement')
      const definitions=intentDefinitions(config,owner)
      for(const def of definitions){
        if(def.active&&def.operation==='add'&&!definitions.some(parent=>parent.id===def.sourceId&&parent.active))
          throw Error('Inactive template for '+def.name)
      }
    }
    if(owner!=='itemSurface'&&!active.includes('neutral'))throw Error(owner+' requires the neutral default')
    if(owner==='cardSurface'&&!treatments.includes('transparent'))throw Error('ListGroup requires cardSurface.transparent')
    if(owner==='cardSurface'&&!active.includes('panel'))throw Error('Panel requires cardSurface.panel')
    if(owner!=='itemSurface'&&!treatments.includes('solid'))throw Error(owner+' requires the solid default')
    if(owner==='itemSurface'&&!treatments.includes('solid'))throw Error('Select requires itemSurface.solid')
    if(owner==='itemSurface'&&!treatments.includes('transparent'))throw Error('Menu and Tree require itemSurface.transparent')
    if(owner==='inputSurface'&&!treatments.includes('outline'))throw Error('SearchInput requires inputSurface.outline')
  }
}

/** Review on a detached project. Studio applies the returned config in one command. */
export function previewControlRow(config:ThemeBuilderConfig,intent:string,treatment:SurfaceTreatment,
  state:ControlState,change:'inherit'|'independent'|'reset'|ControlState,
  resolved:readonly import('./domain').ResolvedAlias[]){
  if(config.themes.revision?.version!==53||state==='default')throw Error('Default must remain independent')
  const {active,treatments}=availableSurface(config,'controlSurface')
  if(!active.includes(intent)||!treatments.includes(treatment))throw Error('Inactive ControlSurface '+intent+'.'+treatment)
  const root='theme/default/archetypes/controlSurface/intent/'+intent+'/treatment/'+treatment+'/state/'
  const prefix=root+state+'/'
  for(const [key,modes] of Object.entries(config.themes.surfaceModel?.protectedSources??{})){
    const canonical=controlPath(key,config.themes.revision)
    if(canonical.startsWith(prefix)&&(modes.light||modes.dark))throw Error('Protected paint '+key)
  }
  const next=structuredClone(config)
  const rev=next.themes.revision!
  const policy=(rev.surfaces??={}).controlSurface??={}
  const byIntent=(policy.rows??={})[intent]??={}
  const rows=byIntent[treatment]??={}
  const prior=rows[state]??policy.states?.[state]
  const priorState=controlPaintState(rev,intent,treatment,state)
  if(change==='reset'){
    delete rows[state]
    if(!Object.keys(rows).length)delete byIntent[treatment]
    if(!Object.keys(byIntent).length)delete policy.rows![intent]
    if(!Object.keys(policy.rows!).length)delete policy.rows
  }else{
    const independent=change==='independent'
    const source=change==='inherit'||independent?prior?.source??(state==='focused'?'selected':'default'):change
    rows[state]={independent,source}
    if(independent&&priorState!==state){
      // Keep existing edits dormant while linked. Initialize a previously
      // inherited Focus from the current source binding, never its RGB sample.
      const initial=state==='focused'&&!prior?.initialized
      for(const channel of ['background','border','foreground','borderSeparator']){
        const id=prefix+channel
        const binding=resolved.find(row=>row.id===root+priorState+'/'+channel)
        if(!binding)throw Error('Missing source channel '+root+priorState+'/'+channel)
        if(!initial)continue
        const old=Object.entries(next.themes.stateOverrides??{}).filter(([key])=>controlPath(key,rev)===id)
        for(const mode of ['light','dark'] as const){
          if(old.some(([,value])=>value[`${mode}Origin`]==='user'))continue
          const mappings=rev.relative??={}
          const target=mappings[id]??={}
          const paint=binding[`${mode}ColorValue`]
          const ref=paint?.colorRef??binding[mode]
          const opacityRef=paint?.opacityRef??binding[`${mode}OpacityRef`]
          target[mode]??=structuredClone(mappings[binding.id]?.[mode]??{mode:'manual',ref,...(opacityRef?{opacityRef}:{})})
        }
      }
    }
    if(independent||prior?.initialized||priorState===state)rows[state]!.initialized=true
  }
  validateSurfaces(next)
  const target=controlPaintState(rev,intent,treatment,state)
  if(target!==state)for(const channel of ['background','foreground','border','borderSeparator'])
    if(!resolved.some(row=>row.id===root+target+'/'+channel))throw Error('Missing source '+root+target+'/'+channel)
  return next
}
