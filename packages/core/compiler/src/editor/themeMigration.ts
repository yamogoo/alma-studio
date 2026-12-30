import {isClassicVersion} from '@alma-tokens/tokens/recipe-facets'
import {createValidation} from './validationPattern'
import {upgradeSurfaces} from './sparseMigration'
import {migrateTypography} from './typographyMigration'
import {initializeControlGeometry} from './domain'
import {migrateGradients} from './gradientRegistry'
import {ensureOutline} from './outline'
import type { SemanticAlias, ThemeBuilderConfig, ThemeMode } from './domain'
import {migrateRecipePadding} from './recipeStyles'
import { controlPath,appearanceReference, canonicalSemanticPath, semanticAxes, SURFACE_MODEL_ROOT } from '../semanticPath'
import { internalSlot, inputRoot, controlRoot, treatments } from './controlSlots'
import {inputSelection,isSparseVersion} from '@alma-tokens/tokens/recipe-facets'
import { archetypePath } from './archetypeRevision'
import { concreteAppearanceSlots } from './tokenArchitecture'
import { exportAppearances, generateTokenDocument } from './tokenIo'
import { defaultsByComponent, intentDefinitions } from './intentPolicy'

const modes=['light','dark'] as const

/**
 * Resolve legacy source aliases once, during preset conversion. Preserve role and opacity
 * references separately so a palette change is still observed by every consuming slot.
 */
export function migrateInternalSlots(legacy:ThemeBuilderConfig,buttonDifferences?:Set<string>) {
  if (legacy.themes.revision) throw Error('Expected the original Core revision for binding conversion')
  const document=generateTokenDocument(legacy,false)
  const rows=new Map(document.theme.map(row=>[row.id,row]))
  const roles=new Set(document.colorRoles.map(token=>token.name))
  const result=new Map<string,SemanticAlias>()
  function binding(source:string,mode:ThemeMode){
    const visited=new Set<string>()
    let opacityRef:string|undefined
    while (!roles.has(source)) {
      const row=rows.get(source)
      if (!row || visited.has(source))throw Error('Activate neutral or resolve the internal binding '+source)
      visited.add(source)
      const value=row[mode]
      if (opacityRef && value.opacityRef)throw Error('Nested opacity requires explicit neutral activation at '+source)
      opacityRef??=value.opacityRef
      source=value.colorRef
    }
    return {role:source,opacityRef}
  }
  function add(id:string,source:string) {
    const row:SemanticAlias={id,label:id.replaceAll('/','.'),light:'',dark:'',required:true}
    for(const mode of modes) {
      const {role,opacityRef}=binding(source,mode)
      row[mode]=role
      if(opacityRef)row[`${mode}OpacityRef`]=opacityRef
    }
    result.set(id,row)
  }
  for(const {slot,source} of concreteAppearanceSlots('input')){
    const path=appearanceReference(source)
    if(semanticAxes(path).intent==='neutral') add(canonicalSemanticPath(inputRoot+slot),path)
  }
  for (const treatment of treatments)for (const state of legacy.themes.states) {
    for(const channel of ['background','foreground','border']){
      const root=SURFACE_MODEL_ROOT+'/intent/neutral/treatment/'+treatment+'/prominence/'
      const tail='/state/'+state+'/'+channel
      const input=internalSlot('input',treatment,state,channel)
      if(!result.has(input))add(input,root+'low'+tail)
      // Only the solid menu/date triggers and transparent copy action use this binding.
      if(treatment!=='subtle')add(internalSlot('button',treatment,state,channel),root+'high'+tail)
    }
  }
  if(buttonDifferences)for(const path of rows.keys()){
    if(!path.startsWith(SURFACE_MODEL_ROOT+'/'))continue
    const {prominence}=semanticAxes(path)
    if(prominence!==defaultsByComponent.button)continue
    const suffix=path.slice(SURFACE_MODEL_ROOT.length)
      .replace('/prominence/'+prominence+'/','/').replace('/intent/neutralInverse/','/intent/neutral-inverse/')
    const base=path.replace('/prominence/'+prominence+'/','/prominence/'+defaultsByComponent.input+'/')
    const differs=modes.some(mode=>{
      const from=binding(path,mode),to=binding(base,mode)
      return from.role!==to.role || from.opacityRef!==to.opacityRef
    })
    const slot=controlRoot+'controlSurface'+suffix
    if(differs)buttonDifferences.add(slot)
    add(slot,path)
  }
  return [...result.values()]
}

/** A new theme takes over compatible channel bindings from the original preset once.
 * A migrated project's authored intent availability stays on its own revision. */
export function newThemeRevision(legacy:ThemeBuilderConfig,version:45|46|47|48|49|50|53=45){
  if(isSparseVersion(version)){
    if(legacy.themes.revision)throw Error('Use previewSparseMigration for existing projects')
    const result=upgradeSurfaces(convertTheme(legacy,'new',46),'new')
    result.themes.revision!.version=version
    if(isClassicVersion(version)){
      const colors=result.themes.default!.meta!.color!
      if(!legacy.themes.default?.meta?.color?.['action-link']){
        delete colors['action-link']
        result.themes.surfaceBases!.defaults!['theme/default/models/surface/intent/action-link']='theme/default/meta/color/action'
      }
      if(version===53){
        const bases=result.themes.surfaceBases!.defaults!
        const root='theme/default/models/surface/intent/'
        bases[root+'action']='theme/default/meta/color/action'
        bases[root+'neutral']='theme/default/meta/color/neutral'
        bases[root+'inverse']='theme/default/meta/color/action-inverse'
      }
      createValidation(result)
    }
    return result
  }
  return convertTheme(legacy,'new',version)
}
export function convertPreset(legacy:ThemeBuilderConfig,origin:'new'|'migration'){
  return convertTheme(legacy,origin,45)
}
function convertTheme(legacy:ThemeBuilderConfig,origin:'new'|'migration',version:45|46){
  if(legacy.themes.revision)return structuredClone(legacy)
  const config=structuredClone(legacy)
  const theme=config.themes.default??={}
  const bindings=theme.bindings??=[]
  // Upgrade only canonical bindings. Keep source aliases in the historical vocabulary.
  for(const binding of [...bindings,...config.themes.componentOverrides??[]]){
    if(!binding.id.startsWith('theme/default/archetypes/icon/'))binding.id=archetypePath(binding.id)
    binding.light=archetypePath(binding.light)
    binding.dark=archetypePath(binding.dark)
  }
  for(const entries of Object.values(config.components.recipeOverrides?.appearances??{})){
    for(const {when} of entries.Input??[]){
      if(when.intent!=='primary' && when.intent!=='plain')continue
      when.presentation=inputSelection(when.intent,when.presentation).presentation
      delete when.intent
    }
  }
  const authored=new Set([...bindings,...config.themes.componentOverrides??[]].map(t=>t.id))
  const axes=legacy.axes
  if(!axes)throw Error('Normalize the preset before converting recipe bindings')
  const converted=new Map<string,SemanticAlias[]>()
  // A difference in even one appearance requires the correct original binding
  // for every mode. The opposite mode in a single generated document may have
  // different contrast adjustments from the selected appearance.
  const differences=new Set<string>()
  for(const id of Object.keys(axes.appearance)){
    const context={...legacy,axes:{...axes,selection:{...axes.selection,appearance:id}}}
    converted.set(id,migrateInternalSlots(context,differences))
  }
  const defaults=new Map<string,SemanticAlias>()
  for(const mode of modes){
    const rows=converted.get(mode)
    if(!rows)throw Error('Missing base appearance '+mode)
    for(const row of rows){
      if(authored.has(row.id))continue
      if(row.id.startsWith(controlRoot+'controlSurface/')&&!differences.has(row.id))continue
      const target=defaults.get(row.id)??{...row}
      target[mode]=row[mode]
      target[`${mode}OpacityRef`]=row[`${mode}OpacityRef`]
      defaults.set(row.id,target)
    }
  }
  const revision:NonNullable<ThemeBuilderConfig['themes']['revision']>={version,origin,appearanceBindings:{}}
  for(const [id,rows] of converted){
    const {colorMode:mode}=axes.appearance[id]
    for(const row of rows){
      const source=defaults.get(row.id)
      if(!source)continue
      const opacityRef=row[`${mode}OpacityRef`]
      // Background ceilings belong to applyBackgroundAppearance, including Frost.
      if(row[mode]!==source[mode] || (!row.id.endsWith('/background') && opacityRef!==source[`${mode}OpacityRef`])){
        const patch=revision.appearanceBindings![id]??={}
        patch[row.id]={colorRef:row[mode],opacityRef}
      }
    }
  }
  if(origin==='migration'){
    const neutral=intentDefinitions(legacy,'controlSurface').find(def=>def.name==='neutral')
    if(neutral)revision.generation={controlSurface:{[neutral.roleRef]:{enabled:true,generateInverse:true}}}
  }
  revision.convertedSlots=[...defaults.keys()]
  bindings.push(...defaults.values())
  if(theme.surfaceEffects){
    const effects:typeof theme.surfaceEffects={}
    for(const [id,value] of Object.entries(theme.surfaceEffects)){
      const path=controlPath(id,revision)
      if(Object.hasOwn(effects,path)&&JSON.stringify(effects[path])!==JSON.stringify(value))
        throw Error('Select a Surface effect explicitly before migration: '+path)
      effects[path]=value
    }
    theme.surfaceEffects=effects
  }
  if(origin==='new'&&config.themes.surfaceModel?.version===3){
    // Start both optional levels at the baseline in new themes only.
    config.themes.surfaceModel.tones.high=0
  }
  config.themes.revision=revision
  initializeControlGeometry(config)
  migrateTypography(config)
  migrateGradients(config.themes)
  migrateRecipePadding(config.components.recipeOverrides)
  ensureOutline(config)
  config.schemaVersion=50
  return config
}

/** Keep explicit Medium references on their pin until the author resolves each one. */
export function previewThemeMigration(config:ThemeBuilderConfig) {
  const conflicts=new Set<string>()
  const check=(path?:string)=>{
    if (path && semanticAxes(path).prominence==='medium') conflicts.add(path)
  }
  for (const row of [...config.themes.aliases,...config.themes.componentOverrides??[],...config.themes.default?.bindings??[]]){
    check(row.id);check(row.exportId);check(row.light);check(row.dark)
  }
  for(const map of [config.themes.default?.surfaceEffects,config.themes.stateOverrides,config.themes.stateApplications,config.themes.surfaceBases?.branches,
    config.themes.surfaceBases?.offsets,config.themes.transparency.overrides,...Object.values(config.axes?.appearance??{}).map(a=>a.colorOverrides)])
    for (const path of Object.keys(map??{}))check(path)
  for(const [mode,entries] of Object.entries(config.components.recipeOverrides?.appearances??{}))
    for(const [component,rules] of Object.entries(entries))for(const [index,rule] of rules.entries()) {
      if(rule.when.prominence==='medium')conflicts.add([mode,component,index,'prominence','medium'].join('.'))
      for(const slot of Object.values(rule.set))for(const value of Object.values(slot))
        if(typeof value==='object'&&'token' in value)check(value.token)
    }
  let candidate:ThemeBuilderConfig|undefined
  if(!conflicts.size)try{candidate=convertPreset(config,'migration')}catch(error){
    if(!(error instanceof Error)||!error.message.startsWith('Review ')||!error.message.includes('typography'))throw error
    conflicts.add(error.message)
  }
  return {candidate,conflicts:[...conflicts],defaults:defaultsByComponent}
}

/** Upgrade only a reviewed copy. Core 45 did not record the provenance of
 * Outline seeds. Equality to today's preset is not evidence of authorship. */
export function previewAccessibleMigration(source: ThemeBuilderConfig) {
  if (source.themes.revision?.version !== 45) throw Error('Expected a Core 45 project')
  const config = structuredClone(source)
  const revision = config.themes.revision!
  revision.version = 46
  revision.origin = 'migration'
  const preserved: string[] = []
  const borders = new Set(config.themes.states.map(state => internalSlot('input','outline',state,'border')))
  for (const rows of [config.themes.default?.bindings, config.themes.componentOverrides, config.themes.aliases]) {
    for (const row of rows ?? []) {
      if (!borders.has(row.exportId ?? row.id)) continue
      for (const mode of ['light','dark'] as const) {
        if (row[mode] && row[`${mode}Origin`] === undefined) {
          row[`${mode}Origin`] = 'user'
          preserved.push(row.id + '.' + mode)
        }
      }
    }
  }
  if (preserved.length) revision.unknownOutlineOrigins = [...new Set([...revision.unknownOutlineOrigins ?? [], ...preserved.map(key => key.replaceAll('/','.'))])]
  const document = generateTokenDocument(config)
  const conflicts = document.issues.filter(issue=>issue.severity==='error').map(issue=>issue.path+' — '+issue.message)
  return { candidate: conflicts.length ? undefined : config, conflicts, preserved }
}


/** The new pin adds explicit Meta references. Existing source IDs stay literal. */
export function previewMetaIntentMigration(source:ThemeBuilderConfig) {
  if(source.themes.revision?.version!==47)throw Error('Expected a Core 47 project')
  return reviewSparseRevision(source,48)
}

/** Opt in to a full CardSurface matrix without repinning an existing consumer. */
export function previewCardStateMigration(source:ThemeBuilderConfig) {
  if(source.themes.revision?.version!==48)throw Error('Expected a Core 48 project')
  return reviewSparseRevision(source,49)
}

function reviewSparseRevision(source:ThemeBuilderConfig,version:48|49) {
  const candidate=structuredClone(source)
  const conflicts=new Set<string>()
  try {
    // Do not reinterpret an invalid historical reference as a newly allowed path.
    for(const owner of ['cardSurface','controlSurface'] as const)intentDefinitions(source,owner)
    Object.assign(candidate.themes.revision!,{version,origin:'migration'})
    for(const {issues} of exportAppearances(candidate).documents.values())
      for(const issue of issues)if(issue.severity==='error')conflicts.add(issue.path+' — '+issue.message)
  }catch(error){conflicts.add((error as Error).message)}
  return {candidate:conflicts.size?undefined:candidate,conflicts:[...conflicts]}
}

/** Project review only. Keep every unknown Meta origin and its existing consumers. */
export function previewClassicMigration(source:ThemeBuilderConfig) {
  if(source.themes.revision?.version!==49)throw Error('Expected a Core 49 project')
  const candidate=structuredClone(source)
  const rev=candidate.themes.revision!
  const changes:string[]=[]
  const conflicts=new Set<string>()
  const intent=rev.generation?.components?.input
  if(intent?.supported||intent?.defaultIntent)conflicts.add('Input intent selection needs explicit mapping '+JSON.stringify(intent))
  for(const [key,value] of Object.entries(rev.borderBindings??{}))
    if(key!=='separator'&&value!=='default')conflicts.add(key+' border.'+value+' has no equivalent single border')
  // A changed named field slot or tuned control derivative needs explicit
  // destination selection. Copying the color alone cannot preserve provenance.
  for(const binding of [...source.themes.default?.bindings??[],...source.themes.componentOverrides??[]]){
    if(!binding.id.startsWith('theme/default/control/input/'))continue
    if(binding.lightOrigin==='user'||binding.darkOrigin==='user'||source.themes.componentOverrides?.includes(binding))
      conflicts.add(binding.id+' · authored field binding requires an InputSurface destination')
  }
  for(const rule of source.components.recipeOverrides?.appearances?Object.values(source.components.recipeOverrides.appearances):[]){
    for(const override of rule.Input??[]){
      const intent=override.when.intent
      if(intent!==undefined&&intent!=='neutral')conflicts.add('Input instance requires intent mapping '+intent)
    }
  }
  for(const path of rev.unknownOutlineOrigins??[])conflicts.add(path+' · unknown Input Outline ownership')
  for(const id of Object.keys(rev.relative??{}))
    if(id.includes('/cardSurface/intent/item/'))conflicts.add(id+' · review ItemSurface ownership')
  const link=candidate.themes.default?.meta?.color?.['action-link']
  if(link)changes.push('ControlSurface.action-link · preserved explicit or unknown Meta source · '+link.light+' / '+link.dark)
  changes.push('Card descriptions · inherit primary foreground. The new Low default requires a separate choice.')
  try{
    rev.version=50
    rev.origin='migration'
    createValidation(candidate)
    const before=exportAppearances(source).documents
    for(const [appearance,document] of exportAppearances(candidate).documents){
      for(const issue of document.issues)if(issue.severity==='error')conflicts.add(issue.path+' — '+issue.message)
      const rows=new Map(document.theme.map(t=>[t.id,t]))
      const mode=document.appearanceContext.colorMode
      for(const t of before.get(appearance)!.theme){
        if(!t.id.includes('/cardSurface/intent/item/'))continue
        const id=t.id.replace('/cardSurface/','/itemSurface/')
        const next=rows.get(id)?.[mode]
        if(!next||next.colorRef!==t[mode].colorRef.replace('/cardSurface/','/itemSurface/')||next.opacityRef!==t[mode].opacityRef)
          conflicts.add(appearance+' '+t.id+' · lossy ItemSurface mapping')
        changes.push([appearance,t.id,t[mode].colorRef,'→',id,next?.colorRef,next?.opacityRef??''].join(' '))
      }
    }
  }catch(error){conflicts.add((error as Error).message)}
  return {candidate:conflicts.size?undefined:candidate,changes,conflicts:[...conflicts]}
}
