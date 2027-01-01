import {latestCoreRevision} from '@alma-tokens/tokens/recipe-facets'
import {applyAlmaBorderRelationships,canonicalThemeAliases,defaultThemeDimensions,initializeControlGeometry,
 type ThemeBuilderConfig as Config,type GeometryReference,type SemanticAlias} from '../domain'
import {validateTokenProject,type TokenProject} from '../tokenProject'
import {assertSafeEditableConfig} from '../importSafety'
import {createSemanticOpacity} from '../tokenArchitecture'
import {readRegistry} from '../dtcg/registry'
import {initialPlatform} from '../typographyMigration'
import {createThemeAxes} from '../themeAxes'
import {createArchetypeRelationships} from '../archetypeRelationships'
import {initializeCardGeometry} from '../cardGeometry'
import {defaultCompositionConfig} from '../composition'
import {defaultBackgrounds} from '../backgroundEffects'
import {defaultSurfaceModel,defaultSurfaceTreatmentPattern,DEFAULT_SURFACE_STATE_TONES} from '../surfaceModel'
import {initialInteraction} from '../projectInteraction'
import {normalizeEditorConfig} from '../normalizeConfig'
import {newThemeRevision} from '../themeMigration'
import {tokenInputs} from '../consumerScope'
import {stableJson} from '../dtcg/graph'

type DimensionsPatch={path:string;reference:GeometryReference;density?:'compact'|'comfortable'}
type Themes=Config['themes']
type Dimensions=Config['components']['dimensions']
type Override=NonNullable<Themes['stateOverrides']>[string]
type Meta=NonNullable<NonNullable<NonNullable<Themes['default']>['meta']>['color']>
export interface SystemInputs {
 version:1
 platform:Omit<Config['platform'],'enabled'|'starter'|'adapter'> & {adapter:'alma'}
 foundations:Config['foundations']
 typography:Config['typography']
 colors:Config['colors']
 geometry:{dimensions?:DimensionsPatch[];overrides?:Config['components']['overrides']}
 appearance:{
  code:boolean
  backgrounds:Parameters<typeof defaultBackgrounds>[0]
  strictContrast:NonNullable<Themes['strictContrast']>
  states:Themes['states']
  pattern:Themes['statePattern']
  transparency:Themes['transparency']
  opacityStep:number
  opacity?:Record<string,string>
  bindings:Pick<SemanticAlias,'id'|'light'|'dark'|'lightOpacityRef'|'darkOpacityRef'|'lightOrigin'|'darkOrigin'>[]
  exceptions:Record<string,Override>
  applications:NonNullable<Themes['stateApplications']>
  roles:Meta
 }
}
function setDimension(dimensions:Dimensions,{path,reference}:DimensionsPatch){
 const parts=path.split('.')
 const property=parts.pop()!
 let target:Record<string,unknown>=dimensions as unknown as Record<string,unknown>
 for(const key of parts){
  if(!Object.hasOwn(target,key)||!target[key]||typeof target[key]!=='object')throw Error('Unknown geometry path · '+path)
  target=target[key] as Record<string,unknown>
 }
 const previous=target[property]
 if(!Object.hasOwn(target,property)||typeof previous!=='string'||typeof reference!=='string'||
    !reference.startsWith(previous.split('/')[0]+'/')||!reference.split('/')[1])throw Error('Invalid geometry reference · '+path)
 target[property]=reference
}
function fields(value:object,allowed:string[],scope:string){
 if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Expected parameters · '+scope)
 for(const key of Object.keys(value))if(!allowed.includes(key))throw Error('Unknown parameter · '+scope+'.'+key)
}
function check(input:SystemInputs){
 const {geometry,platform,foundations,typography,colors,appearance:a}=input
 fields(geometry,['dimensions','overrides'],'geometry')
 fields(a,['code','backgrounds','strictContrast','states','pattern','transparency','opacityStep','opacity','bindings','exceptions','applications','roles'],'appearance')
 if(!platform||'starter' in platform||'enabled' in platform||platform.adapter!=='alma'||
    !(platform.interaction?.minTargetSize>0))throw Error('Invalid platform parameters')
 if(!['web','desktop','android-material3','ios','hmi','desktop-modern-ide'].includes(foundations?.profile??'web')||
    !foundations.alphaSteps?.includes(a.opacityStep)||a.opacityStep<0||a.opacityStep>100||
    ![foundations.spacingBase,foundations.sizingBase,typography?.baseSize,typography?.scale].every(n=>Number.isFinite(n)&&n>0))
  throw Error('Invalid foundation or typography parameters')
 if(!['linear','perceptual','oklch','material','hct'].includes(colors?.profile)||!Array.isArray(colors.sources)||
    !Array.isArray(a.bindings)||!Array.isArray(a.states)||!['alma','alma-frost'].includes(a.backgrounds)||typeof a.code!=='boolean')
  throw Error('Invalid color or appearance parameters')
 const pair=['light','dark','lightOrigin','darkOrigin','lightOpacityRef','darkOpacityRef']
 for(const binding of a.bindings)fields(binding,['id',...pair],'bindings')
 for(const [id,row] of [...a.bindings.map(row=>[row.id,row] as const),...Object.entries(a.exceptions)]){
  if(!id||!row.light||!row.dark||[row.lightOrigin,row.darkOrigin].some(o=>o!==undefined&&!['auto','preset','user'].includes(o)))
   throw Error('Invalid binding · '+id)
 }
 for(const [id,ref] of Object.entries(a.opacity??{})){
  if(!foundations.alphaSteps.some(step=>ref==='opacity/'+step))throw Error('Unknown opacity reference · '+id)
 }
 const used=new Set<string>()
 for(const row of geometry.overrides??[]){
  fields(row,['id','reference','value','density'],'geometry.overrides')
  if(!row.id.startsWith('component/default/')||used.has(row.id)||(!row.reference&&!Number.isFinite(row.value)))
   throw Error('Invalid geometry override · '+row.id)
  used.add(row.id)
 }
}
function assemble(input:SystemInputs,enabled:boolean){
 const {platform,foundations,typography,colors,geometry,appearance:a}=input
 const dimensions=defaultThemeDimensions(foundations.profile)
 const patches=geometry.dimensions??[]
 for(const patch of patches)if(patch.density===undefined)setDimension(dimensions,patch)
 const axes=createThemeAxes(dimensions,foundations.profile)
 for(const patch of patches)if(patch.density!==undefined){
  if(patch.density!=='compact'&&patch.density!=='comfortable')throw Error('Unsupported density')
  setDimension(axes.density[patch.density],patch)
 }
 axes.selection.platform=platform.carrier==='mobile'?'mobile':platform.carrier==='hmi'?'hmi':'desktop'
 axes.platform[axes.selection.platform].minTargetSize=platform.interaction.minTargetSize
 for(const item of Object.values(axes.appearance))if(!item.inherits)item.backgrounds=defaultBackgrounds(a.backgrounds)
 const ids=new Set<string>()
 const aliases=canonicalThemeAliases(a.bindings.map(row=>{
  if(ids.has(row.id))throw Error('Duplicate binding · '+row.id)
  ids.add(row.id)
  return {lightOrigin:'user' as const,darkOrigin:'user' as const,...row,label:row.id}
 }))
 const opacity=createSemanticOpacity(a.opacityStep)
 for(const [id,reference] of Object.entries(a.opacity??{})){
  const role=opacity.find(r=>r.id===id)
  if(!role)throw Error('Unknown opacity role · '+id)
  role.reference=reference
 }
 const config:Config={
  schemaVersion:49,systemPresetId:'custom',products:[],axes,foundations,typography,colors,opacity,
  platform:{...platform,starter:'custom'},
  settings:{persistLocalConfig:true,syncStyles:true,includeSemanticAxis:true},
  components:{dimensions,enabled:[],overrides:geometry.overrides??[]},
  relationships:createArchetypeRelationships(axes.density,platform.cardContrast??-1,platform.cardBorderContrast??0),
  themes:{aliases,states:a.states,modules:{version:1,code:{enabled:a.code}},extended:{roles:[]},
   statePattern:{disabledSource:'default',toneOffsets:{...DEFAULT_SURFACE_STATE_TONES},
    treatmentPatterns:{solid:defaultSurfaceTreatmentPattern('solid'),subtle:defaultSurfaceTreatmentPattern('subtle')},...a.pattern},
   surfaceModel:defaultSurfaceModel(),strictContrast:a.strictContrast,transparency:a.transparency,
   stateApplications:a.applications,stateOverrides:a.exceptions}
 }
 initializeControlGeometry(config)
 initializeCardGeometry(config)
 config.composition=defaultCompositionConfig(config)
 applyAlmaBorderRelationships(config)
 config.settings!.interaction=initialInteraction(config)
 const prepared=normalizeEditorConfig(config,true,{inferPresetOrigins:false})
 const meta=prepared.themes.default?.meta?.color
 if(!meta)throw Error('Profile requires a color role catalog')
 Object.assign(meta,a.roles)
 const result=newThemeRevision(prepared,latestCoreRevision)
 initialPlatform(result,enabled)
 return result
}

/** Explicit generation from domain parameters, independent of the host's starter list.
 * The caller selects the projection from its fixed project metadata. */
export function reviewSystemInputs(project:TokenProject,inputs:SystemInputs,includeConsumers=false){
 validateTokenProject(project)
 if(project.organization.groups.length||Object.keys(project.authoredTokens).length)
  throw Error('Choose a blank destination. Existing tokens and groups are preserved.')
 assertSafeEditableConfig(inputs)
 const required=['version','platform','foundations','typography','colors','geometry','appearance']
 if(!inputs||inputs.version!==1||Object.keys(inputs).some(k=>!required.includes(k))||required.some(k=>!Object.hasOwn(inputs,k)))
  throw Error('Expected system input parameters version 1')
 if(typeof includeConsumers!=='boolean')throw Error('Invalid consumer selection')
 check(inputs)
 const before=stableJson(project)
 const profile=assemble(structuredClone(inputs),project.platform.enabled)
 const config=includeConsumers?profile:tokenInputs(profile)
 const snapshot=structuredClone(config)
 const registry=readRegistry(config)
 const summary={profile:config.foundations.profile,colors:config.colors.sources.length,
  appearances:registry.axes.appearance.contexts,densities:registry.axes.density.contexts,
  tokens:registry.tokens.length,bindings:inputs.appearance.bindings.length,exceptions:Object.keys(inputs.appearance.exceptions).length,
  dimensions:inputs.geometry.dimensions?.length??0,font:config.typography.sansFont}
 return {config,summary,apply(current:TokenProject){
  if(stableJson(current)!==before)throw Error('Stale system input review')
  return structuredClone(snapshot)
 }}
}
