import {assertCurrentCore} from '@alma-tokens/tokens/recipe-facets'
import {platformEnabled} from './platformScope'
import {getAlmaFoundationProfile} from '@alma-tokens/foundations'
import {minimum,platformInputs,platformProfile,platformTarget,type PlatformContext,type ResolvedPlatformContext} from '@alma-tokens/core-tokens/product'
import {formatTokenPath} from '@alma-tokens/core-tokens/token-path'
import {defaultThemeDimensions,generateTypography,generateFoundations,generateThemeContract,type ThemeBuilderConfig,type FoundationToken} from './domain'
import {resolveThemeAxes,createThemeAxes} from './themeAxes'
import {defaultCardGeometry,CARD_DENSITIES} from './cardGeometry'
import {defaultCompositionConfig} from './composition'
import {recipeGeometryReference} from './componentRecipes'
import {metricSource,isDerived,recipeLength} from './recipeLength'
import {isPixelOverride} from './recipeStyles'
import {CONCRETE_COMPONENTS,RECIPES,generateComponentContracts,geometryResolver,type ComponentToken} from './tokenArchitecture'
import {initialInteraction,projectContext,validateInteraction,problems} from './projectInteraction'
import {foundationPlatform} from './sizingMigration'

const root='component.default.archetypes.'
function profileFor(id:PlatformContext['name']){
  return platformProfile(id,getAlmaFoundationProfile(id)?.version)
}

// Keep authored Core calibrations. Only inherited slots participate in profile adaptation.
function adapt(current:object,previous:object,next:object) {
  for(const [key,value] of Object.entries(next)){
    const before=Reflect.get(previous,key)
    const inherited=Reflect.get(current,key)
    if(!Object.hasOwn(current,key)||inherited===before)Reflect.set(current,key,value)
    else if(value&&before&&inherited&&typeof value==='object'&&typeof inherited==='object'&&typeof before==='object')
      adapt(inherited,before,value)
  }
}

/** Operates on applyConfiguration's working copy only. A preview uses the same entry point. */
export function configurePlatform(config:ThemeBuilderConfig,source:PlatformContext) {
  if(!platformEnabled(config))throw Error('Review and enable Platform before configuring a target')
  if(!config.axes)throw Error('Platform requires initialized theme axes')
  if(source.manifest)assertCurrentCore(config)
  const profile=profileFor(source.name)
  const {target}=platformTarget(profile,source,config.themes.revision?.version,config.platform.adapter)
  const old=config.foundations.profile??'web'
  const next=source.name==='mobile'?'ios':source.name
  if(old!==next){
    const previous=defaultThemeDimensions(old)
    const initial={...config,components:{...config.components,dimensions:previous}}
    const card=defaultCardGeometry(initial)
    const view=defaultCompositionConfig(initial)
    const dimensions=defaultThemeDimensions(next)
    config.foundations.profile=next
    adapt(config.components.dimensions,previous,dimensions)
    adapt(config.axes.density,createThemeAxes(previous,old).density,createThemeAxes(dimensions,next).density)
    if(config.components.card){
      adapt(config.components.card.density,card.density,defaultCardGeometry(config).density)
      config.components.card.profile=next
    }
    if(config.composition){
      adapt(config.composition.view,view.view,defaultCompositionConfig(config).view)
      config.composition.profile=next
    }
  }
  config.axes.selection.platform=source.name
  Object.assign(config.platform,{target:target.context.platform,carrier:target.context.carrier,context:structuredClone(source)})
  const settings=config.settings??={persistLocalConfig:true,syncStyles:true}
  const interaction=settings.interaction??initialInteraction(config)
  const {conflict,outputIds,...inherited}=interaction
  const project=settings.interaction={...inherited,targets:[target],defaultTargetId:target.id,output:'Shared'}
  validateInteraction(project)
  const issues=problems(project)
  if(issues.length)throw Error(source.name+' · '+issues.join(', '))
  projectContext(config,target.id)
  const tokens=generateComponentContracts(config,generateThemeContract(config))
  const foundations=generateFoundations(config.foundations)
  return {context:resolvedPlatform(config,tokens,foundations)!,components:tokens,foundations}
}

export function resolvedPlatform(config:ThemeBuilderConfig,tokens:ComponentToken[],foundations:FoundationToken[]):ResolvedPlatformContext|undefined {
  if(!platformEnabled(config))return
  const source=config.platform.context
  if(!source)return
  const profile=profileFor(source.name)
  if(source.name!==foundationPlatform(config.foundations.profile)||config.axes?.selection.platform!==source.name)
    throw Error('Inconsistent platform and Foundation. Rebuild the selected profile.')
  const {capabilities,interaction,provenance,manifest,target:expected}=platformTarget(profile,source,config.themes.revision?.version,config.platform.adapter)
  const limits=manifest?.restrictions
  if(limits?.density&&!limits.density.includes(config.axes.selection.density))throw Error('Unsupported profile density '+config.axes.selection.density)
  if(manifest){
    assertCurrentCore(config)
    const target=config.settings?.interaction?.targets.find(t=>t.id===config.settings?.interaction?.defaultTargetId)
    if(!target||target.context.axis!==profile.id||!target.enabled)throw Error('Incompatible active profile target')
    const inputs=(t:typeof target)=>platformInputs(t).map(i=>i.device).sort().join(',')
    if(inputs(target)!==inputs(expected)||minimum(target)?.value!==interaction.minTargetSize)
      throw Error('Incompatible active profile inputs or minimum')
    if(limits?.minTargetSize!==undefined&&config.axes.platform[profile.id].minTargetSize<limits.minTargetSize)throw Error('Mandatory minimum target '+limits.minTargetSize+'px')
  }
  const resolve=geometryResolver(tokens,foundations)
  const geometry:Record<string,ResolvedPlatformContext['geometry'][string]>={}
  for(const token of tokens){
    const path=formatTokenPath(token.id)
    if(!path.startsWith(root))continue
    const local=source.geometry?.[path]
    const values=CARD_DENSITIES.map(density=>{
      const ref=token.density?.[density]??token.reference
      const key=path+'.'+density
      const origin=local?.density?.[density]?'product.density':local?.reference?'product':
        config.components.overrides.some(item=>item.id===token.id)?'core':'profile'
      provenance[key]??=origin
      try{
        const value=resolve(token.id,density)
        if(value<0)throw Error('Negative geometry '+value)
        return [density,Object.freeze({value,...(ref?{reference:formatTokenPath(ref)}:{})})]
      }catch(error){throw Error([source.name,key,origin,ref,error].join(' · '))}
    })
    geometry[path]=Object.freeze(Object.fromEntries(values)) as ResolvedPlatformContext['geometry'][string]
  }
  for(const [path,min] of Object.entries(limits?.minimumGeometry??{})){
    if(!Object.hasOwn(geometry,path))throw Error('Unknown mandatory geometry '+path)
    for(const density of limits?.density??CARD_DENSITIES)if(geometry[path][density].value<min)
      throw Error('Mandatory geometry '+path+'.'+density+' requires at least '+min+'px')
    const id=path.replaceAll('.','/')
    const available=new Set(tokens.map(t=>t.id))
    for(const recipe of RECIPES){
      const owner=CONCRETE_COMPONENTS.find(c=>c.recipe===recipe.id)
      const local=owner?recipeGeometryReference(owner,id,available):id
      for(const density of limits?.density??CARD_DENSITIES){
        if(local!==id&&resolve(local,density)<min)throw Error('Mandatory geometry '+local+' requires '+min+'px')
        for(const [size,slots] of Object.entries(recipe.styles.size)){
          for(const [slot,fields] of Object.entries(slots))for(const [field,binding] of Object.entries(fields)){
            if(typeof binding!=='object'||!('token' in binding)||binding.token!==id)continue
            for(const [appearance,entries] of Object.entries(config.components.recipeOverrides?.appearances??{})){
              for(const rule of entries[recipe.id]??[]){
                if(rule.when.size&&rule.when.size!==size||rule.when.density&&rule.when.density!==density)continue
                const value=rule.set[slot]?.[field]
                if(value===undefined)continue
                const actual=isDerived(value)?recipeLength(value,ref=>{
                  if(!ref.endsWith('/line-height')&&!ref.endsWith('/font-size'))return resolve(ref,density)
                  const axes=config.axes!
                  const rows=generateTypography(resolveThemeAxes(config,{...axes,selection:{...axes.selection,appearance}},[]).typography)
                  return metricSource(ref,rows,id=>resolve(id,density))
                },field).value:isPixelOverride(field,value)?Number.parseFloat(value):
                  typeof value==='object'&&'token' in value?resolve(value.token,density):NaN
                if(!(actual>=min))throw Error('Mandatory geometry '+[recipe.id,size,slot,field].join('.')+' requires '+min+'px')
              }
            }
          }
        }
      }
    }
  }
  return Object.freeze({...manifest&&{manifest},profileId:profile.id,profileVersion:profile.version,capabilities:Object.freeze(capabilities),
    interaction:Object.freeze(interaction),geometry:Object.freeze(geometry),provenance:Object.freeze(provenance)})
}
