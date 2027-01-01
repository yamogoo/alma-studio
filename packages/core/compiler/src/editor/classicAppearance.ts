import {applySteps} from './themeSteps'
import {withoutPreset} from './consumerScope'
import {addVisualStates} from './visualStates'
import {resolveSemanticIdentity,semanticAxes,CARD_SURFACE_ROOT} from '../semanticPath'
import {fieldSeeds,activeTreatments,inputIntents} from './intentPolicy'
import type {ThemeBuilderConfig,ResolvedAlias} from './domain'
import {applyChannelMappings} from './sparseAppearance'
import {createColorMaterializer} from '../colorMaterialization'
import {contrastMath} from '@alma-tokens/colors'
import {createContrastEvaluator,contrastRegistry,threshold,type ContrastGraph} from './contrast'
import {internalSlot,inputRoot} from './controlSlots'
import {fieldStates,fieldChannel,feedbackId,feedbackStatuses,feedbackChannels,inputSurfaceRoot,appliedField,validationPattern,validatePattern,type FieldPart} from './validationPattern'

const item=CARD_SURFACE_ROOT+'/intent/item/'
export const itemRoot='theme/default/archetypes/itemSurface/intent/item/'
export function classicPath(path:string){
  return path.startsWith(item)?itemRoot+path.slice(item.length):path
}
const modes=['light','dark'] as const
function alias(id:string,light:string,dark=light,opacityRef?:string):ResolvedAlias {
  return {id,exportId:id,canonicalIdentity:id,label:id.split('/').at(-1)!,semantic:resolveSemanticIdentity(id),semanticAxes:semanticAxes(id),
    light,dark,lightOrigin:'inherited',darkOrigin:'inherited',...(opacityRef?{lightOpacityRef:opacityRef,darkOpacityRef:opacityRef}:{})}
}

export function classicAppearance(config:ThemeBuilderConfig,graph:ContrastGraph){
  validatePattern(config)
  const map=new Map<string,ResolvedAlias>()
  for(const row of graph.theme){
    const id=classicPath(row.id)
    const next={...row}
    if(id!==row.id){
      Object.assign(next,{id,exportId:id,canonicalIdentity:id,semantic:resolveSemanticIdentity(id),semanticAxes:semanticAxes(id)})
      if(row.borderDerivation)next.borderDerivation={...row.borderDerivation,source:classicPath(row.borderDerivation.source)}
    }
    for(const mode of modes){
      next[mode]=classicPath(row[mode])
      const value=row[`${mode}ColorValue`]
      if(value)next[`${mode}ColorValue`]={...value,colorRef:classicPath(value.colorRef)}
    }
    if(map.has(id))throw Error('Duplicate Classic source '+id)
    map.set(id,next)
  }
  if(withoutPreset(config))return finishAppearance(config,graph,[...map.values()])
  const kept=new Set<string>()
  for(const {id,lightOrigin,darkOrigin} of config.themes.default?.bindings??[])
    if(lightOrigin==='user'||darkOrigin==='user')kept.add(id)
  for(const row of config.themes.componentOverrides??[])kept.add(row.id)
  const fields=fieldSeeds(config)
  const validation=validationPattern(config)
  for(const status of feedbackStatuses){
    const group=validation[status]
    if(!group)continue
    for(const channel of feedbackChannels)for(const state of fieldStates){
      if(state==='disabled')continue
      const paint=group[channel][state]
      if(!paint)continue
      const id=feedbackId(status,channel,state)
      map.set(id,alias(id,paint.light,paint.dark,paint.opacityRef))
    }
  }
  for(const intent of inputIntents(config).names)for(const treatment of activeTreatments(config.themes.revision!,'inputSurface'))for(const state of fieldStates){
    const path=inputSurfaceRoot+'intent/'+intent+'/treatment/'+treatment+'/state/'+state+'/'
    const role=config.themes.revision!.input?.intents?.[intent]
    const inverse=intent==='inverse'
    for(const channel of ['background','foreground','border','borderContrast','foregroundPlaceholder','foregroundSubtle']){
      if(channel.startsWith('foreground')&&state!=='default'&&state!=='disabled')continue
      const id=path+channel
      const base=channel==='borderContrast'?'border':channel
      const slot=internalSlot('input',treatment,state,base)
      const field=fields.get(intent)
      const source=map.get(field
        ? 'theme/default/archetypes/controlSurface/intent/'+field.key+'/treatment/'+treatment+'/state/'+state+'/'+base
        : slot)

      if(base==='foregroundPlaceholder'||base==='foregroundSubtle'){
        if(state==='disabled'){
          map.set(id,alias(id,'theme/default/archetypes/text/disabled/foreground'))
          continue
        }
        // In Core 53 the supporting text sits on the page, outside the field.
        const placeholder=base==='foregroundPlaceholder'
        const reversed=inverse&&treatment==='solid'&&(placeholder||config.themes.revision?.version!==53)
        const light=placeholder?'neutral/700':'neutral/800'
        const dark=placeholder?'neutral/200':'neutral/100'
        map.set(id,alias(id,reversed?dark:light,reversed?light:dark))
      }else if(source&&(field||!inverse&&!role)){
        const token=alias(id,source.light,source.dark)
        for(const mode of modes){
          if(config.themes.revision?.version===53&&(kept.has(source.id)||config.themes.revision.relative?.[source.id]?.[mode]))
            token[`${mode}Origin`]='user'
          token[`${mode}ColorValue`]=source[`${mode}ColorValue`]
          token[`${mode}OpacityRef`]=source[`${mode}OpacityRef`]
        }
        map.set(id,token)
      }else{
        const parent='theme/default/archetypes/controlSurface/intent/'+(role??'action-inverse')+'/treatment/'+treatment+'/state/'+state+'/'+base
        if(!map.has(parent))throw Error('Missing InputSurface source '+parent)
        map.set(id,alias(id,parent))
      }
    }
    for(const status of feedbackStatuses)for(const part of Object.keys(fieldChannel) as FieldPart[]){
      const binding=appliedField(config,intent,treatment,status,part,state)
      if(!binding.paint||!binding.id)continue
      const {id,paint}=binding
      if(!map.has(id))map.set(id,alias(id,paint.light,paint.dark,paint.opacityRef))
    }
  }
  for(const {key} of fields.values()){
    const prefix='theme/default/archetypes/controlSurface/intent/'+key+'/'
    for(const id of map.keys())if(id.startsWith(prefix))map.delete(id)
  }
  const context=contrastRegistry(graph.theme,config.themes.contrast)
  const measure=createContrastEvaluator(graph,context)
  const palette=new Map(graph.colors.map(t=>[t.name,t]))
  const scales=new Map<string,typeof graph.colors>()
  for(const tone of palette.values()){
    const family=tone.name.slice(0,tone.name.lastIndexOf('/'))
    if(!scales.has(family))scales.set(family,[])
    if(!tone.supplemental)scales.get(family)!.push(tone)
  }
  for(const scale of scales.values())scale.sort((a,b)=>a.step-b.step)
  const target=threshold('text',config.themes.strictContrast==='AAA'?'AAA':'AA')
  for(const [path,primary] of map){
    if(!path.startsWith(CARD_SURFACE_ROOT+'/')||!path.endsWith('/foreground'))continue
    const low=alias(path+'Low',path)
    map.set(low.id,low)
    if(semanticAxes(path).state==='disabled'||config.themes.revision?.origin==='migration')continue
    const fill=path.slice(0,-10)+'background'
    for(const mode of modes){
      const bg=measure.surface(fill,mode,context.backdrops[fill])
      const ink=measure.color(path,mode)
      if(!bg||!ink||map.get(fill)?.backgroundSource?.type==='gradient')continue
      const contrast=(color:typeof ink)=>contrastMath.ratio(contrastMath.over(color,bg),bg)
      const original=contrast(ink)
      const ref=primary[`${mode}ColorValue`]?.colorRef??primary[mode]
      const scale=scales.get(ref.slice(0,ref.lastIndexOf('/')))
      const center=scale?.findIndex(t=>t.name===ref)??-1
      if(!scale||center<0)continue
      search:for(let d=1;d<scale.length;d++)for(const i of [center-d,center+d]){
        const tone=scale[i]
        if(!tone)continue
        const rgb=contrastMath.parse(tone.hex)
        if(!rgb)continue
        const score=contrast({...rgb,a:ink.a})
        if(score>=target&&score<original){
          low[mode]=tone.name
          low[`${mode}OpacityRef`]=primary[`${mode}ColorValue`]?.opacityRef??primary[`${mode}OpacityRef`]
          break search
        }
      }
    }
  }
  // Legacy field slots are authoring inputs only. Retain published user decisions.
  for(const row of map.values())for(const mode of modes)kept.add(row[mode])
  const excluded=new Set(config.themes.extended.organization?.excluded)
  const result=[...map.values()].filter(row=>!excluded.size||!excluded.has(row.id.split('/').slice(0,4).join('/'))).filter(({id})=>!id.startsWith(inputRoot)||id.startsWith(inputRoot+'feedback/')||kept.has(id))
  return finishAppearance(config,graph,result)
}

function finishAppearance(config:ThemeBuilderConfig,graph:ContrastGraph,result:ResolvedAlias[]){
  applyChannelMappings(config,{...graph,theme:result},'classic')
  applySteps(config,result)
  addVisualStates(config,{...graph,theme:result},alias)
  if(config.themes.revision?.version===53){
    // Use the owning state's ink until the author supplies a local separator.
    // Only actual control states have public paints. Linked states reuse them.
    const separators=result.filter(row=>row.id.startsWith('theme/default/archetypes/controlSurface/')&&
      row.id.endsWith('/foreground')&&!row.extension)
    for(const {id} of separators)result.push(alias(id.slice(0,-10)+'borderSeparator',id))
    applyChannelMappings(config,{...graph,theme:result},'links')
  }
  return result
}

// Extensions may inherit a derived emphasis paint. Resolve their display
// values only after the corrected base border and all of its siblings exist.
export function materializeClassic(config:ThemeBuilderConfig,graph:ContrastGraph){
  const result=graph.theme
  applyChannelMappings(config,graph,'borders')
  const material=createColorMaterializer(result,graph.colors,graph.foundations,graph.opacity)
  for(const row of result)for(const mode of modes){
    if(row[`${mode}Hex`]&&!(config.themes.revision?.version===53&&config.themes.revision.relative))continue
    const {r,g,b}=material.resolve(row.id,mode)
    const hex='#'+[r,g,b].map(c=>Math.round(c*255).toString(16).padStart(2,'0')).join('')
    if(row[`${mode}Hex`]?.toLowerCase()!==hex)row[`${mode}Hex`]=hex
  }
  return result
}
