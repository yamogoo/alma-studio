import {isMetaColor,roleStep} from './keyColorReference'
import {isSparseVersion,supportsMetaBindings} from '@alma-tokens/tokens/recipe-facets'
import {channelInventory} from './namedChannels'
import { ALMA_INTERACTION_STATES,cardAppearanceSeeds } from './domain'
import { moveScaleStep, resolveColorSteps } from './colorScales'
import { canonicalTreatments, patternStep } from './intentPolicy'
import type { SemanticAlias, ThemeBuilderConfig, ThemeMode } from './domain'
import { semanticAxes, SURFACE_MODEL_ROOT } from '../semanticPath'
import { interactiveForegroundSeed, interactiveBackgroundSeed } from './interactiveInheritance'
import { intentDefinitions,systemIntents } from './intentPolicy'

import {COLOR_TREATMENTS as treatments} from '@alma-tokens/tokens/recipe-facets'
import {internalSlot} from './controlSlots'

export function activeControlAliases(config:ThemeBuilderConfig,aliases:SemanticAlias[]) {
  if(config.themes.revision||config.themes.extended?.roles.some(r=>r.channels.some(k=>k.includes('-'))))channelInventory(config)
  if(!config.themes.revision){
    if(config.themes.extended?.archetypes!==undefined)throw Error('Archetype extensions require Core 45')
    return aliases
  }
  if(ALMA_INTERACTION_STATES.join()!==config.themes.states.join())throw Error('Closed Default state matrix')
  for(const field of ['archetypes','controlSurface','cardSurface','intents','states','channels','treatments'])
    if(Object.hasOwn(config.themes.default??{},field))throw Error('Closed Default structure '+field)
  const definitions=systemIntents(config,'controlSurface')
  const active=new Set(definitions.filter(d=>d.active).map(d=>d.name))
  const card=systemIntents(config,'cardSurface')
  const cardNames=new Set(card.filter(row=>row.active).map(row=>row.name))
  const sparse=isSparseVersion(config.themes.revision.version)
  const result=aliases.filter(row=>{
    if(sparse && row.id.includes('/treatment/subtle/') && (row.id.startsWith('card/intent/')||row.id.startsWith(SURFACE_MODEL_ROOT+'/')))return false
    if(row.id.startsWith('card/intent/'))return cardNames.has(semanticAxes(row.id).intent)
    if(!row.id.startsWith(SURFACE_MODEL_ROOT+'/'))return true
    const name=semanticAxes(row.id).intent
    return name && active.has(name==='neutralInverse'?'neutral-inverse':name)
  })
  const ids=new Set(result.map(row=>row.id))
  const steps=resolveColorSteps(config.colors)
  for(const def of card){
    if(!def.active)continue
    const role=sparse&&'roleName' in def?String(def.roleName):card.find(row=>row.roleRef===def.roleRef&&row.pattern==='default')!.name
    for(const row of cardAppearanceSeeds(role,def.name,config.themes.revision)){
      if(ids.has(row.id))continue
      for(const mode of ['light','dark'] as const){
        const step=moveScaleStep(Number(row[mode].split('/').at(-1)),0,steps)
        const direction=config.themes.revision.generation?.patterns?.[def.pattern]?.direction??(def.pattern==='inverse'?'reverse':'forward')
        row[mode]=role+'/'+patternStep(steps,step,0,direction)
      }
      result.push({...row,lightOrigin:'auto',darkOrigin:'auto'})
    }
  }
  for(const def of definitions) {
    if(!def.active)continue
    const role=sparse&&'roleName' in def?String(def.roleName):definitions.find(d=>d.roleRef===def.roleRef&&d.pattern==='default')!.name
    if(role.includes('/'))throw Error('Select a single-segment intent name for '+role)
    const name=def.name==='neutral-inverse' && result.some(a=>semanticAxes(a.id).intent==='neutralInverse')?'neutralInverse':def.name
    for(const treatment of sparse?canonicalTreatments:treatments)for(const channel of ['foreground','background','border']) {
      const id=SURFACE_MODEL_ROOT+'/intent/'+name+'/treatment/'+treatment+'/prominence/low/'+channel
      if(ids.has(id))continue
      const value=(mode:ThemeMode)=>channel==='foreground'?interactiveForegroundSeed(role,treatment,mode):interactiveBackgroundSeed(role,mode)
      result.push({id,label:def.name,light:value('light'),dark:value('dark'),lightOrigin:'auto',darkOrigin:'auto'})
    }
  }
  if(config.themes.extended.archetypes===undefined)return result
  // These are already scoped by resolveThemeAxes. Do not look up the project
  // default again when a nested appearance supplied a different binding.
  const meta=supportsMetaBindings(config.themes.revision.version)
    ? new Map(aliases.filter(row=>isMetaColor(row.id)).map(row=>[row.id,row])) : undefined
  // Inherit configuration before the state resolver. Never alias a sibling's resolved color.
  for(const owner of ['controlSurface','cardSurface'] as const){
    const prefix=(owner==='controlSurface'?SURFACE_MODEL_ROOT:'card')+'/intent/'
    const system=owner==='controlSurface'?definitions:card
    const seeds=result.filter(a=>a.id.startsWith(prefix))
    for(const def of intentDefinitions(config,owner)){
      if(!def.operation)continue
      const source=system.find(d=>d.id===def.sourceId)!
      const original=sparse&&'roleName' in source?source.roleName:system.find(d=>d.id===source.roleRef)!.name
      const template=source.name==='neutral-inverse'&&seeds.some(r=>r.id.startsWith(prefix+'neutralInverse/'))?'neutralInverse':source.name
      const rows=seeds.filter(row=>row.id.startsWith(prefix+template+'/'))
      if(!rows.length)throw Error('Missing intent template '+def.name)
      for(const seed of rows){
        const id=seed.id.replace(prefix+template+'/',prefix+def.name+'/')
        const row={...seed,id,exportId:seed.exportId?.replace('/intent/'+template+'/','/intent/'+def.name+'/')}
        if(def.operation==='add'){delete row.semantic;row.label=def.name}
        const {treatment}=semanticAxes(id)
        for(const mode of ['light','dark'] as const){
          const local=def.bindings[[mode,treatment,id.split('/').at(-1)].join('.')]
          const selected=local?.role??def.roleName
          if(meta && isMetaColor(selected)){
            const key=meta.get(selected)
            if(!key)throw Error('Missing Meta Color '+selected)
            const {roleId}=roleStep(key[mode])
            const base=meta.get(seed[mode])?.[mode]??seed[mode]
            // A channel-specific binding wins. Otherwise only the background
            // takes the key's tone. The recipe still owns the other seed tones.
            const exact=!!local||id.endsWith('/background')
            row[mode]=exact?key[mode]:roleId+'/'+roleStep(base).stepId
            // Preserve the seed origin for inherited tones so contrast policy can adjust them.
            if(exact)row[mode==='light'?'lightOrigin':'darkOrigin']='user'
            continue
          }
          const [role,tone]=seed[mode].split('/')
          if(local||role===original&&role!==def.roleName){
            if(!/^\d+$/.test(tone))throw Error('Select a compatible tone binding for '+id)
            row[mode]=(local?.role??def.roleName)+'/'+tone
            row[mode==='light'?'lightOrigin':'darkOrigin']='user'
          }
        }
        if(def.operation==='add')result.push(row)
        else result[result.indexOf(seed)]=row
      }
    }
  }
  return result
}

export function internalReference(path:string,component:string){
  const {intent,treatment,state}=semanticAxes(path)
  if(intent!=='neutral'||!path.startsWith(SURFACE_MODEL_ROOT+'/'))return path
  if(component==='button')throw Error('ControlSurface.neutral requires explicit activation for public Button selections')
  return internalSlot('input',treatment,state,path.split('/').at(-1)!)
}

export {extensionInputs} from './intentPolicy'
