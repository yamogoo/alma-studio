import {canonicalTreatments,latestCoreRevision} from '@alma-tokens/tokens/recipe-facets'
import {remapDocumentVariables} from '../documentVariables'
import {sameValue} from '../valueEquality'
import {authoredTransfer,stageAuthoredTransfer} from './authoredTransfer'
import {isTokenProject,type TokenProject} from './tokenProject'
import {tokenInputs} from './consumerScope'
import {initialize} from './engine/project'
import {internalSlot,inputRoot} from './controlSlots'
import {inputSurfaceRoot,fieldStates,feedbackChannels} from './validationPattern'
import type {SemanticAlias,ThemeBuilderConfig as Config} from './domain'
import {readRegistry} from './dtcg/registry'
import {assertValid} from './dtcg/validator'
import {assertSafeEditableConfig,parseTokenJson} from './importSafety'
import {importTokenDocument} from './tokenIo'

// Classic 53 reads the neutral InputSurface source from legacy authoring
// slots. Only transport the shared channels consumed by classicAppearance.
function surfacePaths(){
  const pairs=new Map<string,string>()
  for(const treatment of canonicalTreatments)for(const state of fieldStates)for(const channel of feedbackChannels){
    pairs.set(internalSlot('input',treatment,state,channel),
      inputSurfaceRoot+'intent/neutral/treatment/'+treatment+'/state/'+state+'/'+channel)
  }
  return pairs
}

function channelRows(rows:SemanticAlias[]|undefined,paths:Map<string,string>){
  const seen=new Set<string>()
  return rows?.flatMap(row=>{
    const id=paths.get(row.id)
    if(!id&&row.id.startsWith(inputRoot))return []
    const key=id??row.id
    if(seen.has(key))throw Error('Duplicate channel source '+key)
    seen.add(key)
    if(!id)return [row]
    const label=row.label===row.id.replaceAll('/','.')?id.replaceAll('/','.'):row.label
    return [{...row,id,label}]
  })
}

function allowed(value:object,keys:string[],path:string){
  for(const name of Object.keys(value)){
    if(!keys.includes(name))throw Error('Unsupported transfer field '+path+'.'+name)
  }
}

// The editable token definitions use the existing configuration schema.
// No project envelope or consumer configuration crosses this boundary.
function definitions(input:Config){
  const config=tokenInputs(input)
  const {foundations,typography,colors,opacity,relationships,components,axes,documentVariables}=config
  if(!axes)throw Error('Missing token contexts')
  allowed(foundations,['cornerGeometry','profile','density','spacingBase','sizingBase','radiusBase','strokeBase',
    'elevation','alphaSteps','values','alphaPreset'],'foundations')
  allowed(typography,['semanticScale','readingProfile','presetId','model','sansFont','displayFont','monoFont',
    'font','headingFont','baseSize','scale','lineHeightMode','enabledRoles','weights','calibration'],'typography')
  allowed(colors,['distribution','profile','steps','supplementalTones','recovery','step','sources','roles','light','dark'],'colors')
  if(relationships)allowed(relationships,['layout','content'],'relationships')
  if(documentVariables){
    allowed(documentVariables,['variables','collections'],'documentVariables')
    for(const collection of documentVariables.collections){
      allowed(collection,['name','id','canonicalName','defaultModeId','modes'],'collections')
      for(const mode of collection.modes)allowed(mode,['name','modeId'],'modes')
    }
    for(const variable of documentVariables.variables)allowed(variable,['id','name','collectionId','resolvedType',
      'valuesByMode','description','scopes','codeSyntax','hiddenFromPublishing','managed','canonicalIdentity','ownership'],'variables')
  }
  const {dimensions,overrides,variants}=components
  const {appearance,density}=axes
  const {default:base,revision,componentOverrides,...themes}=config.themes
  allowed(themes,['surfaceMaterials','gradients','validator','contrast','aliases','metaColors','surfaceBases',
    'surfaceModel','modules','extended','states','statePattern','stateOverrides','stateApplications','strictContrast',
    'strictContrastTarget','enforceWcagAA','transparency'],'themes')
  allowed(themes.extended,['facets','tables','archetypes','organization','roles'],'themes.extended')
  for(const [id,mode] of Object.entries(appearance)){
    if(id!==mode.id)throw Error('Conflicting appearance ID '+id)
    allowed(mode,['id','label','colorMode','colorOverrides','backgrounds','backgroundSources','backgroundLayers',
      'inherits','typographyOverrides'],'appearance.'+id)
  }
  const {bindings,scopes,...content}=base??{}
  allowed(content,['geometry','surfaceEffects','elevationEffects','meta'],'themes.default')
  const {convertedSlots:_convertedSlots,appearanceBindings,generation,...policy}=revision!
  allowed(policy,['borderPattern','borderBindings','surfaces','input','version','manualInverse','content','relative',
    'origin','intentReplacements','unknownOutlineOrigins','actionBackgroundLimit','prominence'],'themes.revision')
  const paths=surfacePaths()
  const generationRules=generation&&{controlSurface:generation.controlSurface,cardSurface:generation.cardSurface,patterns:generation.patterns}
  const appearances=appearanceBindings&&Object.fromEntries(Object.entries(appearanceBindings).map(([key,patch])=>
    [key,Object.fromEntries(Object.entries(patch).filter(([id])=>!id.startsWith(inputRoot)||paths.has(id))
      .map(([id,value])=>[paths.get(id)??id,value]))]))

  let next=0
  return {
    foundations,typography,colors,opacity,relationships,
    geometry:{dimensions,overrides,variants},
    axes:{appearance,density,selection:{appearance:axes.selection.appearance,density:axes.selection.density}},
    themes:{...themes,revision:{...policy,generation:generationRules},
      sources:channelRows(bindings,paths),overrides:channelRows(componentOverrides,paths),appearances,
      default:base&&{...content,scopes:scopes&&{
      definitions:scopes.definitions,rootThemes:scopes.rootThemes,
    }}},
    documentVariables:documentVariables&&remapDocumentVariables(documentVariables,kind=>kind+'-'+ ++next),
  }
}

function typedTokens(config:Config){
  const registry=readRegistry(tokenInputs(config),'oklch',{includeRecipes:false})
  assertValid(registry.diagnostics)
  const ids=new Set<string>()
  return registry.tokens.filter(row=>!row.metadata.id.startsWith('platform/')).map(row=>{
    const {id,layer}=row.metadata
    if(layer==='component'||layer==='product')throw Error('Non-token dependency '+id)
    if(ids.has(id))throw Error('Duplicate token '+id)
    ids.add(id)
    return {id,type:row.type,semanticType:row.semanticType,value:row.value,variants:row.variants}
  }).sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0)
}

type Definitions=ReturnType<typeof definitions>
interface CoreTokens {
  format:'core.tokens'
  version:1
  schemaVersion:Config['schemaVersion']
  semanticCoreVersion:number
  definitions:Definitions
  tokens:ReturnType<typeof typedTokens>
}

const privateFields=new Set([
  '$extensions','extensions','uiKit','libraryId','projectId','projectSettings','settings','products','productDS',
  'uiKitBindings','rendererId','consumerScope','recipe','recipes','project','library','productId','providerId',
  'convertedSlots','componentOverrides','iconProvider','iconPack','productPins','projectHistory',
  'componentRecipes','recipeOverrides','renderer','history','snapshots','assetFiles','glyph','glyphId',
])
export function checkPortable(value:unknown,path:string,authored=false){
  if(typeof value==='string'&&/^theme[/.]default[/.](?:control|composed)[/.]/.test(value))
    throw Error('Component dependency at '+path+' · '+value)
  if(typeof value==='string'&&/^\s*(?:(?:url\(\s*['"]?)?(?:https?|assets?|module|file|blob|data):|<svg\b)/i.test(value))
    throw Error('Unavailable external resource at '+path)
  if(!value||typeof value!=='object')return
  if('type' in value&&value.type==='VARIABLE_ALIAS'&&(!('id' in value)||typeof value.id!=='string'))
    throw Error('Invalid variable alias at '+path)
  for(const [key,item] of Object.entries(value)){
    if(privateFields.has(key)&&!(authored&&key==='settings'&&/^definitions\.axes\.\d+\.options\.\d+$/.test(path))||/^theme[/.]default[/.](?:control|composed)[/.]/.test(key))throw Error('Unsupported transfer field '+path+'.'+key)
    checkPortable(item,path+'.'+key,authored)
  }
}

function checkValues(config:Config,tokens:CoreTokens['tokens']){
  const actual=typedTokens(config)
  if(!Array.isArray(tokens))throw Error('Missing typed tokens')
  for(let i=0;i<Math.max(actual.length,tokens.length);i++){
    if(!sameValue(tokens[i],actual[i]))
      throw Error('Token transfer would change '+(tokens[i]?.id??actual[i]?.id)+'. Check the source, resources and destination contexts.')
  }
}

function project(source:Definitions,destination:Config):Config{
  const {geometry,axes,themes,documentVariables,foundations,typography,colors,opacity,relationships}=source
  if(!destination.axes)throw Error('Missing destination contexts')
  const {sources,overrides,appearances,...content}=themes
  const paths=new Map(Array.from(surfacePaths(),([slot,path])=>[path,slot]))
  const appearanceBindings=appearances&&Object.fromEntries(Object.entries(appearances).map(([key,patch])=>
    [key,Object.fromEntries(Object.entries(patch).map(([id,value])=>[paths.get(id)??id,value]))]))
  const base=content.default
  const scopes=base?.scopes
  return {
    ...destination,foundations,typography,colors,opacity,relationships,
    systemPresetId:'custom',
    components:{...destination.components,dimensions:geometry.dimensions,overrides:geometry.overrides,variants:geometry.variants},
    axes:{...destination.axes,appearance:axes.appearance,density:axes.density,
      selection:{...destination.axes.selection,appearance:axes.selection.appearance,density:axes.selection.density}},
    themes:{...content,revision:{...content.revision,appearanceBindings},componentOverrides:channelRows(overrides,paths),
      default:base&&{...base,bindings:channelRows(sources,paths),scopes:scopes&&{...scopes,instances:{}}}},
    documentVariables:documentVariables&&remapDocumentVariables(documentVariables,()=>crypto.randomUUID()),
  }
}

export function exportCoreTokens(config:Config|TokenProject):string{
  assertSafeEditableConfig(config)
  if(isTokenProject(config)){
    const source=authoredTransfer(config)
    const raw=JSON.stringify(source)
    stageCoreTokens(raw,{platformEnabled:config.platform.enabled})
    return raw
  }
  const source=definitions(config)
  assertSafeEditableConfig(source)
  checkPortable(source,'definitions')
  const tokens=typedTokens(config)
  checkPortable(tokens,'tokens')
  const file:CoreTokens={format:'core.tokens',version:1,schemaVersion:config.schemaVersion,
    semanticCoreVersion:latestCoreRevision,definitions:source,tokens}
  // Verify a projection without source-only resources before offering a download.
  const empty=initialize({starter:'empty',platformEnabled:config.platform.enabled!==false}).config
  checkValues(project(source,empty),tokens)
  const raw=JSON.stringify(file)
  parseTokenJson(raw)
  return raw
}

/** Always stage into a new unsaved system. The caller owns persistence and the UIKit choice. */
export function stageCoreTokens(raw:string,options:{platformEnabled:boolean}){
  if(typeof options?.platformEnabled!=='boolean'||Object.keys(options).length!==1)
    throw Error('Import requires a new empty token system')
  const input=parseTokenJson(raw)
  if(input&&typeof input==='object'&&'definitions' in input&&input.definitions&&typeof input.definitions==='object'&&'organization' in input.definitions){
    assertSafeEditableConfig(input)
    checkPortable(input.definitions,'definitions',true)
    const transfer=input as ReturnType<typeof authoredTransfer>
    checkPortable(transfer.tokens,'tokens',true)
    return stageAuthoredTransfer(transfer,options.platformEnabled)
  }
  const file=input as CoreTokens
  const destination=initialize({starter:'empty',platformEnabled:options.platformEnabled}).config
  if(file?.format!=='core.tokens'||file.version!==1||file.semanticCoreVersion!==latestCoreRevision||
    file.schemaVersion!==destination.schemaVersion||!file.definitions||!Array.isArray(file.tokens))
    throw Error('Expected core.tokens v1 for Core '+latestCoreRevision)
  assertSafeEditableConfig(file)
  if(Object.keys(file).some(key=>!['format','version','semanticCoreVersion','schemaVersion','tokens','definitions'].includes(key)))
    throw Error('Unexpected core.tokens payload')
  checkPortable(file.definitions,'definitions')
  checkPortable(file.tokens,'tokens')
  const candidate=project(file.definitions,destination)
  if(!sameValue(definitions(candidate),file.definitions))throw Error('Unsupported or conflicting token definitions')
  const config=importTokenDocument(JSON.stringify({config:candidate}),{preserveFoundationProfile:true})
  checkValues(config,file.tokens)
  return {config,count:file.tokens.length}
}
