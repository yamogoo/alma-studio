import {isSparseVersion,itemOnlyCardStates} from '@alma-tokens/tokens/recipe-facets'
import {SURFACE_MODEL_ROOT} from '../semanticPath'
import {mergeIntents,selectableMetaRoles} from './archetypeExtensions'
import {cleanRolePath} from './colorRole'
import { moveScaleStep } from '@alma-tokens/colors'
import { actionVariants, buttonDefaults, inputDefaults } from '@alma-tokens/tokens/recipe-facets'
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
  input?: import('./validationPattern').InputPattern
  version:45|46|47|48|49|50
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
  appearanceBindings?:Record<string,Record<string,{colorRef:string;opacityRef?:string}>>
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
    if(owner==='controlSurface')list.unshift(make('neutral','action'),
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
  return mergeIntents(config,owner,systemIntents(config,owner,inherited))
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
  if(config.themes.revision?.version===50){
    const fields=['neutral','inverse',...Object.keys(config.themes.revision.input?.intents??{})]
    if(new Set(fields).size!==fields.length || fields.some(k=>!/^[-a-z0-9]+$/.test(k)||['primary','plain'].includes(k)))throw Error('Invalid InputSurface intent')
    const requested=product?.supported??fields
    if(!requested.length||requested.some(id=>!fields.includes(id))||product?.defaultIntent&&!requested.includes(product.defaultIntent))throw Error('Unavailable InputSurface intent')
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
