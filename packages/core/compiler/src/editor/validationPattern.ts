import {offset,scopes,signatures,winningSteps} from './themeSteps'
import {withoutPreset} from './consumerScope'
import {isClassicVersion} from '@alma-tokens/tokens/recipe-facets'
import type {ThemeBuilderConfig,ThemeMode} from './domain'
import {canonicalTreatments} from '@alma-tokens/tokens/recipe-facets'
import {patternStep} from './intentPolicy'
import {resolveColorSteps,moveScaleStep} from './colorScales'

export const feedbackStatuses=['error','warning','success','info'] as const
export const fieldStates=['default','hover','pressed','focused','disabled'] as const
export const feedbackChannels=['background','foreground','border'] as const
export type FeedbackStatus=typeof feedbackStatuses[number]
export type FieldState=typeof fieldStates[number]
export type FeedbackChannel=typeof feedbackChannels[number]
export type FieldPart='fill'|'value'|'message'|'boundary'
type Paint={light:string;dark:string;opacityRef?:string}
type Cells=Partial<Record<Exclude<FieldState,'disabled'>,Paint>>
export type Validation=Partial<Record<FeedbackStatus,Record<FeedbackChannel,Cells>>>
export type AppliedRow={
  source?:'shared'|'local'|'off'|'fill'
  shifts?:Partial<Record<'hover'|'focused'|'pressed',number>>
  channel?:FeedbackChannel
  local?:Cells
  overrides?:Cells
}
export type AppliedGroup=Partial<Record<FieldPart,AppliedRow>>
export type InputPattern={
  intents?:Record<string,string>
  // Sparse recipe overrides, keyed by intent then treatment.
  assignments?:Record<string,Record<string,Partial<Record<FeedbackStatus,AppliedGroup>>>>
  defaults?:Partial<Record<FeedbackStatus,AppliedGroup>>
}
export const fieldChannel={fill:'background',value:'foreground',message:'foreground',boundary:'border'} as const
const owned:Record<FeedbackChannel,readonly Exclude<FieldState,'disabled'>[]>={
  background:['default','hover','pressed'],foreground:['default'],border:['default','hover','focused'],
}
export const feedbackRoot='theme/default/archetypes/feedback/'
export const inputSurfaceRoot='theme/default/archetypes/inputSurface/'
export const feedbackId=(status:FeedbackStatus,channel:FeedbackChannel,state:FieldState)=>
  feedbackRoot+status+'/state/'+state+'/'+channel

/** The editable Meta table also holds named groups. Only the leaves are color rows. */
export function validationPattern(config:ThemeBuilderConfig):Validation {
  const table=config.themes.default?.meta?.color
  const patterns=table?.patterns
  if(!patterns?.validation)throw Error('Missing theme.meta.color.patterns.validation')
  return patterns.validation
}

export function createValidation(config:ThemeBuilderConfig) {
  const meta=config.themes.default!.meta!.color!
  if(Object.hasOwn(meta,'patterns'))throw Error('Protected Meta Color patterns conflicts with Validation')
  const steps=resolveColorSteps(config.colors)
  const validation:Validation={}
  for(const status of feedbackStatuses){
    const role=status==='error'?'danger':status
    const channels=validation[status]={background:{},foreground:{},border:{}} as Record<FeedbackChannel,Cells>
    for(const channel of feedbackChannels)for(const state of owned[channel]){
      const ref=(mode:ThemeMode)=>{
        const direction=mode==='light'?1:-1
        const step=Number(meta[role][mode].split('/').at(-1))
        // The shared Default edge must also contrast with the pressed Outline fill.
        const lightWarning=config.themes.revision?.version===53&&role==='warning'&&mode==='light'
        const offset=channel==='background'?-4:lightWarning?3:channel==='foreground'?2:1
        return role+'/'+moveScaleStep(step,direction*(offset+(state==='default'?0:state==='pressed'?2:1)),steps)
      }
      channels[channel][state]={light:ref('light'),dark:ref('dark')}
    }
  }
  Object.assign(meta,{patterns:{validation}})
  config.themes.revision!.input={defaults:Object.fromEntries(feedbackStatuses.map(status=>[status,{
    boundary:{source:'shared',channel:'border'},message:{source:'shared',channel:'foreground'},
  }]))}
}

export function validatePattern(config:ThemeBuilderConfig){
  if(!isClassicVersion(config.themes.revision?.version))return
  const inputs=config.themes.revision.input
  if(withoutPreset(config)&&!inputs&&!config.themes.default?.meta?.color?.patterns)return
  const pattern=validationPattern(config)
  const check=(path:string,data:object,allowed:readonly string[])=>{
    if(!data||Array.isArray(data)||typeof data!=='object')throw Error('Missing '+path)
    for(const key of Object.keys(data))if(!allowed.includes(key))throw Error('Invalid '+path+'.'+key)
  }
  const cells=(path:string,rows:Cells,states:readonly string[])=>{
    check(path,rows,states)
    for(const [state,paint] of Object.entries(rows)){
      check(path+'.'+state,paint,['light','dark','opacityRef'])
      if(config.themes.revision!.version>=53&&paint.opacityRef!==undefined&&
         !config.foundations.alphaSteps.some(step=>paint.opacityRef==='opacity/'+step))
        throw Error('Invalid Validation opacity '+path+'.'+state+'.opacityRef')
      for(const mode of ['light','dark'] as const)
        if(typeof paint[mode]!=='string'||!/^([a-z][a-z0-9-]*\/\d+|#[\da-fA-F]{6}(?:[\da-fA-F]{2})?)$/.test(paint[mode]))throw Error('Invalid Validation source '+path+'.'+state+'.'+mode)
    }
  }
  check('validation',pattern,feedbackStatuses)
  for(const status of feedbackStatuses){
    const group=pattern[status]
    if(group===undefined)continue
    check(status,group,feedbackChannels)
    for(const channel of feedbackChannels){
      cells(status+'.'+channel,group[channel],owned[channel])
      for(const state of owned[channel])if(!group[channel][state])throw Error('Missing '+feedbackId(status,channel,state))
    }
  }
  const groups=(assignments:InputPattern['defaults'])=>{
    if(!assignments)return
    check('assignments',assignments,feedbackStatuses)
    for(const status of feedbackStatuses){
      const parts=assignments[status]
      if(!parts)continue
      check(status,parts,Object.keys(fieldChannel))
      for(const [part,row] of Object.entries(parts)){
        const key=status+'.'+part
        check(key,row,['source','channel','overrides','local','shifts'])
        if(row.source!==undefined&&!['off','shared','local','fill'].includes(row.source))throw Error('Invalid binding '+key)
        if(row.channel!==undefined&&row.channel!==fieldChannel[part as FieldPart])throw Error('Incompatible feedback channel '+key)
        if(row.source==='shared'&&!pattern[status])throw Error('Missing Validation group '+status)
        if(row.source==='local'&&!row.local?.default)throw Error('Missing local Default '+key)
        if(row.source==='fill'&&part!=='boundary')throw Error('Fill can only supply a boundary '+key)
        if(row.shifts){
          check(key+'.shifts',row.shifts,['hover','pressed','focused'])
          if(Object.values(row.shifts).some(n=>!Number.isSafeInteger(n)))throw Error('Invalid state shift '+key)
        }
        if(row.local)cells(key,row.local,fieldStates.slice(0,-1))
        if(row.overrides)cells(key,row.overrides,fieldStates.slice(0,-1))
      }
    }
  }
  if(inputs)check('input',inputs,['intents','defaults','assignments'])
  groups(inputs?.defaults)
  for(const [intent,treatments] of Object.entries(inputs?.assignments??{})){
    if(!['neutral','inverse'].includes(intent)&&!Object.hasOwn(inputs?.intents??{},intent))throw Error('Unknown Input intent '+intent)
    check(intent,treatments,canonicalTreatments)
    for(const [treatment,map] of Object.entries(treatments)){
      groups(map)
      for(const status of feedbackStatuses){
        if(map[status]?.boundary?.source==='fill'||inputs?.defaults?.[status]?.boundary?.source==='fill')
          for(const state of fieldStates)appliedField(config,intent,treatment,status,'boundary',state)
      }
    }
  }
}

/** Used by recipe generation and the editor. No runtime pattern lookup. */
export function appliedField(config:ThemeBuilderConfig,intent:string,treatment:string,status:FeedbackStatus,part:FieldPart,state:FieldState):{origin:'base'|'disabled'|'off'|'fill'|'overridden'|'local'|'assigned'|'inherited';id?:string;paint?:Paint}{
  if(state==='disabled')return {origin:'disabled'} as const
  const input=config.themes.revision!.input
  const own=input?.assignments?.[intent]?.[treatment]?.[status]?.[part]
  const inherited=input?.defaults?.[status]?.[part]
  const row=own?.source?own:inherited
  if(row?.source==='off')return {origin:'off'} as const
  const override=own?.overrides?.[state]??(!own?.source?inherited?.overrides?.[state]:undefined)
  if(!override&&row?.source==='fill'){
    if(part!=='boundary')throw Error('Invalid fill binding')
    const fill=appliedField(config,intent,treatment,status,'fill',state)
    if(!fill.id)throw Error('Unresolved feedback fill '+[intent,treatment,status,state].join('.'))
    return {...fill,origin:'fill'}
  }
  let shift=state==='default'?undefined:row?.shifts?.[state]
  let local=override??row?.local?.[state]??row?.local?.default
  const source=config.themeDefinition
  if(source&&!override&&row?.source==='local'&&local&&!row.local?.[state]&&shift===undefined){
    const at=['recipes.input',intent,treatment,status,part,state].join('.')
    const order=signatures.input,index=order.indexOf(state)
    const generated={...local}
    const opacity=new Set<string|undefined>()
    for(const mode of ['light','dark'] as const){
      const levels=scopes(source,source.modes?.[mode],'input',intent,treatment)
      const tone=winningSteps(levels,fieldChannel[part],'tone',order)
      const alpha=winningSteps(levels,fieldChannel[part],'alpha',order)
      if(tone||alpha)shift=0
      if(tone)generated[mode]=offset(resolveColorSteps(config.colors),local[mode],tone[index],at+'.'+mode)
      opacity.add(alpha?offset(config.foundations.alphaSteps,local.opacityRef??'opacity/100',alpha[index],at+'.alpha'):local.opacityRef)
    }
    if(opacity.size>1)throw Error(at+' requires a shared opacity step for both appearances')
    generated.opacityRef=[...opacity][0]
    local=generated
  }
  if(!override&&row?.source==='local'&&local&&!row.local?.[state]&&shift!==undefined){
    const steps=resolveColorSteps(config.colors)
    const shifted=(reference:string,amount:number)=>{
      if(amount===0)return reference
      const [role,anchor]=reference.split('/')
      return role+'/'+patternStep(steps,Number(anchor),amount,'forward')
    }
    local={...local,light:shifted(local.light,shift),dark:shifted(local.dark,-shift)}
  }
  const channel=fieldChannel[part]
  if(override||row?.source==='local'){
    if(!local)throw Error('Missing Input source '+[intent,treatment,status,part,state].join('.'))
    const column=override||row?.local?.[state]||shift!==undefined?state:'default'
    const scope=own?.source||own?.overrides?.[state]?'/intent/'+intent+'/treatment/'+treatment:''
    const id='theme/default/control/input/feedback/'+status+scope+'/'+part+'/state/'+column+'/'+channel
    return {origin:override?'overridden':'local',id,paint:local} as const
  }
  if(!row?.source)return {origin:'base'} as const
  const column=owned[channel].includes(state)?state:'default'
  return {origin:own?.source?'assigned':'inherited',id:feedbackId(status,channel,column)} as const
}
