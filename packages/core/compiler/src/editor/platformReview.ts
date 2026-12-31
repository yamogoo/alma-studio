import {assertCurrentCore} from '@alma-tokens/tokens/recipe-facets'
import {CARD_DENSITIES} from './cardContract'
import {generateFoundations, generateThemeContract, type ThemeBuilderConfig} from './domain'
import {generateComponentContracts, geometryResolver, type ComponentToken} from './tokenArchitecture'
import {platformSettings} from '@alma-tokens/core-tokens/product'
import {platformEnabled} from './platformScope'
import {resolvedPlatform} from './platformContext'
import {readingProfile} from './typographyMigration'
import {readRegistry} from './dtcg/registry'
import {stableJson} from './dtcg/graph'
import {dependencyIndex, traceDependencies} from './dtcg/tokenClosure'
import {recipeDependencyIds} from './dtcg/recipes'
import {assertValid} from './dtcg/validator'
import {problems, validateInteraction} from './projectInteraction'

type Recovery = NonNullable<ThemeBuilderConfig['platformRecovery']>
type Resolution = 'keep' | 'relink' | 'materialize'
type Density = typeof CARD_DENSITIES[number]
export interface PlatformReview {
  candidate?: ThemeBuilderConfig
  conflicts: string[]
  changes: {
    path:string
    density:Density
    source?:string
    proposed?:string
    value:number
    next:number
    unit:'px'
    kind:'independent'|'rebind'|'materialize'|'relink'|'conflict'
    consumers:string[]
  }[]
  appearances:string[]
  minimum?:number
}
interface Options {
  /** Set pinned when this operation would rewrite the consumer's bound release. */
  consumers?: {id:string; pinned?:boolean; bindings:unknown}[]
  decisions?: Record<string,Resolution>
}

function geometry(config:ThemeBuilderConfig) {
  const tokens = generateComponentContracts(config,generateThemeContract(config))
  const foundations = generateFoundations(config.foundations)
  const resolve = geometryResolver(tokens,foundations)
  const profile = platformEnabled(config) && resolvedPlatform(config,tokens,foundations)
  const rows = new Map(tokens.map(row=>[row.id,row]))
  return {rows,resolve,profile}
}

function replace(rows: ComponentToken[], id: string, value?: ComponentToken) {
  const index = rows.findIndex(row=>row.id === id)
  if (value) {
    if (index >= 0) rows[index] = value
    else rows.push(value)
  } else if (index >= 0) rows.splice(index,1)
}

function users(config:ThemeBuilderConfig, consumers:Options['consumers']) {
  const registry=readRegistry(config)
  assertValid(registry.diagnostics)
  const index=dependencyIndex(registry.tokens)
  const connect=(path:string,owner:string)=>{
    const entries=index.reverse.get(path)??new Set<string>()
    index.reverse.set(path,entries.add(owner))
  }
  for(const recipe of registry.componentRecipes??[]){
    for(const id of recipeDependencyIds({...registry,componentRecipes:[recipe]},{prefix:'alma'},registry.tokens))
      connect(id,'recipe/'+recipe.id)
  }
  const link=(value:unknown,owner:string)=>{
    if(typeof value==='string'){
      const id=value.replaceAll('.','/')
      if(index.forward.has(id))connect(id,owner)
    }else if(value && typeof value==='object'){
      for(const [key,child] of Object.entries(value)){
        link(key,owner)
        link(child,owner)
      }
    }
  }
  for(const consumer of consumers??[])link(consumer.bindings,'ProductDS/'+consumer.id)
  return (id:string)=>{
    const targets=new Set([id])
    traceDependencies(targets,path=>index.reverse.get(path)??[])
    targets.delete(id)
    return [...targets].sort()
  }
}

/** A review owns a detached draft. Cancel discards it. Apply it in the same
 * history transaction as the choice, after checking the source is unchanged. */
export function reviewPlatformChange(config:ThemeBuilderConfig, enabled:boolean, options:Options={}):PlatformReview {
  const result:PlatformReview={conflicts:[],changes:[],appearances:Object.keys(config.axes?.appearance??{})}
  try {
    assertCurrentCore(config)
    if (platformEnabled(config) === enabled) throw Error('Platform is already '+(enabled?'enabled':'disabled'))
    if (!config.axes) throw Error('Review requires initialized Geometry axes')
    for(const product of options.consumers??[])if(product.pinned)
      result.conflicts.push('Pinned ProductDS '+product.id+' requires its original Platform')
    if(result.conflicts.length)return result

    const before=geometry(config)
    const candidate:ThemeBuilderConfig=JSON.parse(JSON.stringify(config))
    const overrides=candidate.components.overrides
    const affected=users(config,options.consumers)
    const minimum='platform/interaction/minTargetSize'
    const links=(config.platform.context?platformSettings(config.platform.context).settings.geometry??{}:{})
    const contested=new Set<string>()
    if(!enabled){
      result.minimum=before.profile?before.profile.interaction.minTargetSize:config.platform.interaction.minTargetSize
      for(const owner of affected(minimum))result.conflicts.push(owner+' requires '+minimum)
      const restore:Recovery={version:1,rows:[],readingProfile:config.typography.readingProfile}
      candidate.typography.readingProfile=readingProfile(config)
      for(const path of Object.keys(links)){
        const id=path.replaceAll('.','/')
        const row=before.rows.get(id)
        if(!row)throw Error('Missing platform geometry '+path)
        const previous=overrides.find(item=>item.id===id)
        // Keep density-specific aliases intact. Never round-trip a px value
        // through a nearest Foundation step.
        const materialize=options.decisions?.[path]==='materialize'
        const values=CARD_DENSITIES.map(density=>before.resolve(id,density))
        if(materialize && new Set(values).size>1){
          result.conflicts.push(path+' varies by density. Keep its references to preserve all three values.')
        }
        const baseline:ComponentToken=materialize && new Set(values).size===1
          ? {id,origin:'user',value:values[0]}
          : {...previous,id,reference:row.reference,value:row.value,density:row.density}
        restore.rows.push({previous,baseline})
        replace(overrides,id,structuredClone(baseline))
      }
      candidate.platformRecovery=structuredClone(restore)
    }else{
      const restore=candidate.platformRecovery
      if(restore?.version!==1)throw Error('Missing Platform recovery data')
      if(candidate.settings?.interaction){
        validateInteraction(candidate.settings.interaction)
        result.conflicts.push(...problems(candidate.settings.interaction))
      }
      if(!candidate.axes?.platform[candidate.axes.selection.platform])
        throw Error('The previous Platform profile is unavailable')
      const saved=new Set(restore.rows.map(row=>row.baseline.id))
      if(saved.size!==restore.rows.length || saved.size!==Object.keys(links).length ||
         Object.keys(links).some(path=>!saved.has(path.replaceAll('.','/'))))
        throw Error('Platform source bindings changed while disabled')
      for(const {previous,baseline} of restore.rows){
        const id=baseline.id
        const path=id.replaceAll('/','.')
        const current=overrides.find(item=>item.id===id)
        if(stableJson(current)!==stableJson(baseline)){
          const decision=options.decisions?.[path]
          if(decision==='keep'){
            const context=candidate.platform.context!
            if(context.manifest&&platformSettings({...context,geometry:undefined}).settings.geometry?.[path]){
              if(!current?.reference&&!current?.density)throw Error('Profile geometry requires a reference or explicit relink · '+path)
              ;(context.geometry??={})[path]={reference:current.reference?.replaceAll('/','.'),density:Object.fromEntries(Object.entries(current.density??{}).map(([k,v])=>[k,v.replaceAll('/','.')]))}
            }else if(context.geometry)delete context.geometry[path]
            continue
          }
          if(decision!=='relink'){
            result.conflicts.push('Geometry changed while Platform was disabled · '+path)
            contested.add(id)
          }
        }
        replace(overrides,id,previous)
      }
      if(candidate.typography.readingProfile===readingProfile({...candidate,platform:{...candidate.platform,enabled:true}}))
        candidate.typography.readingProfile=restore.readingProfile
      delete candidate.platformRecovery
    }
    candidate.platform.enabled=enabled
    const after=geometry(candidate)
    for(const path of Object.keys(links)){
      const id=path.replaceAll('.','/')
      const original=before.rows.get(id)
      const proposed=after.rows.get(id)
      if(!original||!proposed)throw Error('Unresolved Geometry '+path)
      const consumers=affected(id)
      for(const density of CARD_DENSITIES){
        const source=original.density?.[density]??original.reference
        const target=proposed.density?.[density]??proposed.reference
        const value=before.resolve(id,density), next=after.resolve(id,density)
        if(!enabled && value!==next)result.conflicts.push(path+' · '+density+' would change from '+value+' to '+next+' px')
        const direct=links[path].density?.[density]??links[path].reference
        const kind=contested.has(id)?'conflict':
          enabled && !candidate.platform.context?.geometry?.[path]?'independent':
          !enabled && !target && options.decisions?.[path]==='materialize'?'materialize':
          !direct?'independent':enabled?'relink':'rebind'
        result.changes.push({path,density,source,proposed:target,value,next,unit:'px',consumers,kind})
      }
    }
    if (enabled) result.minimum=after.profile?after.profile.interaction.minTargetSize:candidate.platform.interaction.minTargetSize
    if (!result.conflicts.length) {
      assertValid(readRegistry(candidate).diagnostics)
      result.candidate=candidate
    }
  } catch(error) {
    result.conflicts.push(error instanceof Error ? error.message : String(error))
  }
  return result
}
