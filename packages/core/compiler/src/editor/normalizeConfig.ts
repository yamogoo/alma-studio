import {platformEnabled} from './platformScope'
import {validateDirectory} from './themeTree'
import {assertFacetOwners} from './visualStates'
import {isSparseVersion} from '@alma-tokens/tokens/recipe-facets'
import {channelInventory} from './namedChannels'
import {intentDefinitions} from './intentPolicy'
import {migrateTypography} from './typographyMigration'
import {gradientsOf,migrateGradients} from './gradientRegistry'
import {ensureOutline} from './outline'
import {migrateRecipePadding} from './recipeStyles'
import {validateInteraction} from './projectInteraction';
import { validateTokenBindings } from './tokenBindings';
import {migrateKeyColors,seedSurfaceColors,linkSurfaceDefaults,linkAccentDefaults} from './metaColors';
import {validateMaterials} from '@alma-tokens/tokens/materials';
import { resolveColorSteps } from './colorScales';
import { restoreGradientSurfaces } from './gradientSurface';
import { validateBackgrounds } from './backgroundLayers';
import { migrateBackgroundBlur } from './backgroundEffects';
import { migrateSizingConfig } from './sizingMigration';
import { assertSafeEditableConfig } from './importSafety';
import { repairRecoveredAlphaReferences } from './documentColorRecovery';
import { defaultSurfaceModel, assertSurfaceModel, effectiveSurfaceStateTones, effectiveSurfaceForegroundToneOffset, effectiveSurfaceBorderToneOffset } from './surfaceModel';
import { initializeCardGeometry } from './cardGeometry';
import { sameValue } from '../valueEquality';
import { migrateSurfaceConfig } from './surfaceMigration';
import { migrateLayoutGeometry } from './layoutMigration';
import { defaultCompositionConfig } from './composition';
import { migrateSidebar, migrateSidebarPath } from './sidebarMigration';
import {validatePattern} from './validationPattern'
import { canonicalSemanticPath, relationshipModelPath, migrateSemanticGraph, COLOR_TREATMENTS } from '../semanticPath';
import { getStrictContrastMode } from './contrast';
import { CONCRETE_COMPONENTS, appearancePath, canonicalTokenPath, createSemanticOpacity, withSurfaceRootOpacity, productAppearancePath } from './tokenArchitecture';
import { createThemeAxes, migrateThemeAxesDimensions, remapFoundationReference, foundationReferenceMaxima, normalizeThemeAppearances } from './themeAxes';
import { createArchetypeRelationships } from './archetypeRelationships';
import { visualModules, visualModuleRoles, generateColorRoles, ALMA_EXTENDED_ROOT, ALMA_MODULES_ROOT, almaCodeRoleSchema, normalizeAlmaPresetOrigins, ALMA_SURFACE_MODEL_ROOT, ALMA_EXTENDED_SURFACE_ROOT, ALMA_INTERACTION_STATES, ALMA_TREATMENT_ROLES, allThemeAliases, applyAlmaBorderRelationships, applyAlmaCarrierPreset, applyFrameworkPreset, applyInteractiveRoleBase, canonicalAlmaColorSources, canonicalThemeAliases, initializeControlGeometry, defaultThemeDimensions, legacySemanticOpacity, migrateLegacyColorReference, type GeometryReference, type ThemeBuilderConfig } from './domain';

/** Vue state contains Proxy-wrapped arrays that structuredClone cannot clone in Figma's iframe. */
const snapshot=<T>(value:T):T=>JSON.parse(JSON.stringify(value)) as T;
const shiftFoundationReference=(reference:string,delta:-1|1)=>reference.replace(/\/(\d+)$/,(_,slot)=>`/${Math.max(0,Math.min(reference.startsWith("radius/")?5:9,Number(slot)+delta))}`) as GeometryReference;
function migratePopoverRecipe(value:unknown,fallback:ThemeBuilderConfig["components"]["dimensions"]["popover"]):ThemeBuilderConfig["components"]["dimensions"]["popover"]{const tiered=value as Partial<Record<"sm"|"md"|"lg",{padding?:string;paddingInline?:string;paddingBlock?:string;radius?:string}>>|undefined;if(tiered?.sm&&tiered.md&&tiered.lg)return Object.fromEntries((["sm","md","lg"]as const).map(size=>{const tier=tiered[size]!;return[size,{paddingInline:(tier.paddingInline??tier.padding??fallback[size].paddingInline)as GeometryReference,paddingBlock:(tier.paddingBlock??tier.padding??fallback[size].paddingBlock)as GeometryReference,radius:(tier.radius??fallback[size].radius)as GeometryReference}]}))as ThemeBuilderConfig["components"]["dimensions"]["popover"];const legacy=value as{padding?:string;radius?:string}|undefined;if(!legacy?.padding||!legacy.radius)return snapshot(fallback);return{sm:{paddingInline:shiftFoundationReference(legacy.padding,-1),paddingBlock:shiftFoundationReference(legacy.padding,-1),radius:shiftFoundationReference(legacy.radius,-1)},md:{paddingInline:legacy.padding as GeometryReference,paddingBlock:legacy.padding as GeometryReference,radius:legacy.radius as GeometryReference},lg:{paddingInline:shiftFoundationReference(legacy.padding,1),paddingBlock:shiftFoundationReference(legacy.padding,1),radius:shiftFoundationReference(legacy.radius,1)}}}
function migrateV30Dimensions(value:ThemeBuilderConfig["components"]["dimensions"],fallback:ThemeBuilderConfig["components"]["dimensions"]):void{const current=value as ThemeBuilderConfig["components"]["dimensions"]&Partial<Pick<ThemeBuilderConfig["components"]["dimensions"],"inlineLabel"|"indicator"|"thumb"|"thumbnail"|"scrollbar">>;for(const size of["sm","md","lg"]as const){const control=current.control[size]as Partial<typeof current.control[typeof size]>;control.minHeight??=control.height!;control.paddingBlock??=fallback.control[size].paddingBlock}const message=current.message as Partial<typeof current.message>;message.paddingBlock??=fallback.message.paddingBlock;current.inlineLabel??=snapshot(fallback.inlineLabel);current.indicator??=snapshot(fallback.indicator);current.thumb??=snapshot(fallback.thumb);current.thumbnail??=snapshot(fallback.thumbnail);current.scrollbar??=snapshot(fallback.scrollbar)}

// The original desktop preset copied the small atomic spacing scale into Control.
// Only upgrade a complete matching scale. Individual calibrations are user-owned.
function migrateDesktopControlSpacing(config: ThemeBuilderConfig) {
  if (config.foundations.profile !== 'desktop') return;
  const sizes = ['sm', 'md', 'lg'] as const;
  const defaults = defaultThemeDimensions('desktop');
  const density = createThemeAxes(defaults, 'desktop').density;
  function update(control: typeof defaults.control, baseline: typeof defaults.control, shift: number) {
    if (!sizes.every((size, index) =>
      control[size]?.paddingInline === 'spacing/' + (index + 2 + shift)
      && control[size]?.gap === 'spacing/' + Math.max(1, index + 1 + shift))) return;
    for (const size of sizes) {
      control[size].paddingInline = baseline[size].paddingInline;
      control[size].gap = baseline[size].gap;
    }
  }
  update(config.components.dimensions.control, defaults.control, 0);
  if (!config.axes) return;
  for (const [index, mode] of (['compact', 'default', 'comfortable'] as const).entries()) {
    update(config.axes.density[mode].control, density[mode].control, index - 1);
  }
}

function migrateThemeModules({themes}:ThemeBuilderConfig) {
 const extended=themes.extended as typeof themes.extended & {code?:typeof themes.modules.code};
 if(themes.modules===undefined){
  const enabled=Boolean(extended || themes.aliases?.some(alias=>alias.id.startsWith('code/')));
  themes.modules={version:1,code:extended?.code??{enabled}};
  // Only migrate known Code Color paths, leaving user-defined extension paths intact.
  const paths=new Map(almaCodeRoleSchema.map(({id})=>[ALMA_EXTENDED_ROOT+'/'+id,ALMA_MODULES_ROOT+'/'+id]));
  const migrate=(path:string)=>paths.get(path)??path;
  const contrast=themes.contrast;
  if(contrast){
   for(const pair of contrast.pairs??[]){
    pair.foreground=migrate(pair.foreground);
    pair.background=migrate(pair.background);
    if(pair.backdrop)pair.backdrop=migrate(pair.backdrop);
   }
   contrast.backdrops=Object.fromEntries(Object.entries(contrast.backdrops??{}).map(([key,value])=>[migrate(key),migrate(value)]));
  }
  const opacity=themes.transparency?.overrides;
  if(opacity)themes.transparency.overrides=Object.fromEntries(Object.entries(opacity).map(([key,value])=>[migrate(key),value]));
 }
 if(extended)delete extended.code;
 const modules=themes.modules;
 if(modules?.version!==1 || typeof modules.code?.enabled!=='boolean' ||
    (modules.code.removed!==undefined && (!Array.isArray(modules.code.removed) || !modules.code.removed.every(id=>typeof id==='string'))))
  throw Error('Invalid theme modules configuration.');
 for(const id of visualModules){
   const entry=modules[id]
   if(entry===undefined)continue
   if(!themes.revision||!entry||typeof entry.enabled!=='boolean')throw Error('Invalid theme module '+id)
   for(const [key,pair] of Object.entries(entry.overrides??{})){
     if(!visualModuleRoles(id).some(role=>role.id===key)||!pair||Object.entries(pair).some(([mode,value])=>
       !['light','dark'].includes(mode)||typeof value!=='string'||!value))throw Error('Invalid theme module binding '+key)
   }
 }
}

import {projectMaterials} from './materialAssets'
import {validateAssetFiles} from './assetPacks'
import {modulePlatform,moduleRegistry,resolveModules} from './moduleRegistry'
export function normalizeConfig(value:ThemeBuilderConfig,options:{preserveFoundationProfile?:boolean;inferPresetOrigins?:boolean}={}):ThemeBuilderConfig{
 assertSafeEditableConfig(value);
 if(value.schemaVersion>50)throw new Error('Project config is newer than this Theme Builder; original config is preserved.');
 const input=snapshot(value);
 if (input.platform.enabled!==undefined) platformEnabled(input)
 const authored=input.authoredTokens
 if(authored!==undefined){
  if(!authored||typeof authored!=='object'||Array.isArray(authored))throw Error('Invalid authored token document')
  delete input.authoredTokens
 }
 const recovery=input.platformRecovery
 if(recovery!==undefined){
   if(input.platform.enabled!==false||recovery?.version!==1||!Array.isArray(recovery.rows))
     throw Error('Invalid Platform recovery data')
   delete input.platformRecovery
 }
 // Platform geometry is keyed by public dot paths, outside legacy semantic migration.
 const manifest=input.platform?.context?.manifest
 if(manifest)delete input.platform.context!.manifest
 const geometry=input.platform?.context?.geometry;
 if(geometry)delete input.platform.context!.geometry;
 // Target names and custom data must never pass through legacy semantic path rewrites.
 const interaction=input.settings?.interaction;
 if(interaction!==undefined){
  if(platformEnabled(input))validateInteraction(interaction);
  delete input.settings!.interaction;
 }
 if(input.themes.revision && input.themes.default){
   for(const field of ['archetypes','controlSurface','cardSurface','intents','states','channels','treatments'])
     if(Object.hasOwn(input.themes.default,field))throw Error('Closed Default structure '+field)
 }
 migrateKeyColors(input);
 migrateThemeModules(input);
 if(input.themes.validator!==undefined&&!['wcag','apca'].includes(input.themes.validator))throw Error('Unknown contrast validator')
 const organization=input.themes.extended?.organization;
 if(organization!==undefined){
  const named=(entry:{id:string;label:string})=>entry && typeof entry.id==='string' && !!entry.id && typeof entry.label==='string' && !!entry.label.trim();
  if(!organization || organization.version!==1 || !Array.isArray(organization.sections) ||
   !organization.sections.every(section=>named(section) && Array.isArray(section.groups) && section.groups.every(group=>
    named(group) && Array.isArray(group.tokens) && group.tokens.every(key=>typeof key==='string'))))
   throw Error('Invalid theme extension organization.');
  if(organization.excluded!==undefined&&(input.themes.revision?.version!==53||!Array.isArray(organization.excluded)||
     organization.excluded.some(id=>!/^theme\/default\/archetypes\/[a-zA-Z0-9-]+$/.test(id))||
     new Set(organization.excluded).size!==organization.excluded.length))throw Error('Invalid preset exclusions')
  if(organization.archetypes!==undefined){
    if(input.themes.revision?.version!==53)throw Error('Editable groups require Core 53')
    validateDirectory(organization.archetypes)
  }
  delete input.themes.extended.organization;
 }
 // Core 53 table names and facet labels are authored text, even when they
 // match a legacy path. Their keys already use the revision's own grammar.
 const definitions=input.themes.revision?.version===53&&input.themes.extended
   ? {retiredChannels:input.themes.extended.retiredChannels,channelLifecycle:input.themes.extended.channelLifecycle,tables:input.themes.extended.tables,facets:input.themes.extended.facets,
      roles:new Map(input.themes.extended.roles?.map(role=>[role.id,role]))} : undefined;
 if(definitions){
   delete input.themes.extended.retiredChannels;delete input.themes.extended.channelLifecycle;
   delete input.themes.extended.tables;
   delete input.themes.extended.facets;
 }
 const defaultTheme=input.themes.default;
 // Like the default layer, these sparse records already use revision-owned
 // paths. The historical relationship grammar strips axes from slot IDs.
 const sparse=isSparseVersion(input.themes.revision?.version)
   ? {aliases:input.themes.aliases,revision:input.themes.revision} : undefined;
 delete input.themes.default;
 // Library names, embedded bytes and binding keys are not semantic color paths.
 const {assets,modules,assetFiles}=input, {gradients,surfaceMaterials}=input.themes;
 const projected=projectMaterials(input);
 if(projected!==undefined)validateMaterials(projected,'themes.surfaceMaterials');
 delete input.themes.surfaceMaterials;
 delete input.assets;
 delete input.modules;
 delete input.assetFiles;
 delete input.themes.gradients;
 const layers=Object.entries(input.axes?.appearance??{}).map(([id,mode])=>{
  const {backgroundLayers}=mode;
  delete mode.backgroundLayers;
  return [id,backgroundLayers] as const;
 });
 migrateSizingConfig(input);migrateSurfaceConfig(input);const preservedCompatibility=input.compatibility;delete input.compatibility;const documentVariables=input.documentVariables,recoveredColors=input.colors.recovery,surfaceBases=input.themes.surfaceBases;delete input.themes.surfaceBases;delete input.documentVariables;delete input.colors.recovery;
 // Resolve legacy per-palette scales once, including any exact recovered samples.
 const legacyColorSteps = input.colors.steps === undefined;
 const commonSteps = resolveColorSteps(input.colors);
 input.colors.steps = legacyColorSteps && recoveredColors
  ? [...new Set([...commonSteps, ...recoveredColors.palettes.flatMap(palette => palette.stops)])].sort((a,b)=>a-b)
  : commonSteps;
 for(const source of input.colors.sources)delete source.scale;

 const xlPresent={base:!!input.components?.dimensions?.control?.xl,density:Object.fromEntries(Object.entries(input.axes?.density??{}).map(([key,d])=>[key,!!d.control?.xl]))};
 const legacy=input.themes as ThemeBuilderConfig["themes"]&{dimensions?:ThemeBuilderConfig["components"]["dimensions"];axes?:ThemeBuilderConfig["axes"];brands?:ThemeBuilderConfig["products"];relationships?:ThemeBuilderConfig["relationships"]};
 input.foundations.alphaSteps??=[0,4,8,12,16,24,32,38,40,48,64,72,80,88,92,96,100];
 input.components??={dimensions:legacy.dimensions??defaultThemeDimensions(input.foundations.profile),enabled:[],overrides:[]};input.components.enabled??=[];input.components.overrides??=[];input.products??=legacy.brands??[];input.axes??=legacy.axes;input.relationships??=legacy.relationships;input.opacity??=input.schemaVersion<34?legacySemanticOpacity(input):createSemanticOpacity();
 // Repair only untouched placeholders created by the former document-prefix inference.
 // Raw document variables do not declare a Product or request generated compositions.
 input.products=input.products.filter(product=>!(product.id===`document-${product.slug}`&&product.name===product.slug&&!product.tokens.length&&!product.components?.length&&!Object.keys(input.composition?.themes?.[product.slug]??{}).length));
 migrateSidebar(input);
 // Canonical exports carry only active calibration. Hydrate retired private input fields
 // for the existing profile resolver, without adding them to the generated schema.
 const hydrate=(fallback:unknown,current:unknown):unknown=>fallback&&typeof fallback==="object"&&!Array.isArray(fallback)?Object.fromEntries(Object.entries({...fallback as object,...current&&typeof current==="object"?current:{}}).map(([key,nested])=>[key,Object.hasOwn(fallback as object,key)?hydrate((fallback as Record<string,unknown>)[key],current&&typeof current==="object"?(current as Record<string,unknown>)[key]:undefined):nested])):current??fallback;
 if(input.schemaVersion>=39){
 const fallbackDimensions=defaultThemeDimensions(input.foundations.profile);
 input.components.dimensions=hydrate(fallbackDimensions,input.components.dimensions) as typeof input.components.dimensions;
 if(input.axes){const fallbackAxes=createThemeAxes(fallbackDimensions,input.foundations.profile);for(const density of ["default","compact","comfortable"]as const)input.axes.density[density]=hydrate(fallbackAxes.density[density],input.axes.density[density]) as typeof input.components.dimensions}
 if(input.relationships&&!input.relationships.layout)input.relationships.layout=createArchetypeRelationships(input.axes?.density??createThemeAxes(input.components.dimensions,input.foundations.profile).density).layout;
 }
 initializeControlGeometry(input);
 migrateDesktopControlSpacing(input);
 initializeCardGeometry(input,defaultThemeDimensions(input.foundations.profile));
 if(input.themes.surfaceModel)assertSurfaceModel(input.themes.surfaceModel);
 input.themes.surfaceModel??=defaultSurfaceModel();
 const legacySurface=input.themes as typeof input.themes&{interactiveBases?:typeof input.themes.surfaceBases};
 if(legacySurface.interactiveBases){if(input.themes.surfaceBases&&!sameValue(input.themes.surfaceBases,legacySurface.interactiveBases))throw new Error('Conflicting Surface base settings during migration');input.themes.surfaceBases??=legacySurface.interactiveBases;delete legacySurface.interactiveBases;}

 // Revisioned surface coordinates never pass through the legacy relationship grammar.
 const projectPath=(id:string)=>input.themes.revision&&/^theme\/default\/(?:archetypes\/(?:controlSurface|cardSurface)|control\/button\/controlSurface)\//.test(id)?id:relationshipModelPath(id)
 const projectModel=(value:unknown):unknown=>typeof value==="string"?projectPath(value):Array.isArray(value)?value.map(projectModel):value&&typeof value==="object"?Object.fromEntries(Object.entries(value).map(([key,nested])=>[projectPath(key),projectModel(nested)])):value;
 input.themes=projectModel(input.themes) as typeof input.themes;
 if(input.axes)input.axes.appearance=projectModel(input.axes.appearance) as typeof input.axes.appearance;

 const migratePaths=(object:unknown):unknown=>typeof object==="string"?migrateSidebarPath(object):Array.isArray(object)?object.map(migratePaths):object&&typeof object==="object"?Object.fromEntries(Object.entries(object).map(([key,nested])=>[migrateSidebarPath(key),migratePaths(nested)])):object;
 input.themes=migratePaths(input.themes) as ThemeBuilderConfig["themes"];
 if(input.axes)input.axes.appearance=migratePaths(input.axes.appearance) as typeof input.axes.appearance;
 input.components.overrides=migratePaths(input.components.overrides) as typeof input.components.overrides;
 input.products=migratePaths(input.products) as typeof input.products;
 const migrateObject=(object:unknown):unknown=>typeof object==="string"?canonicalTokenPath(object):Array.isArray(object)?object.map(migrateObject):object&&typeof object==="object"?Object.fromEntries(Object.entries(object).map(([key,nested])=>[key==="listItem"?"item":key==="media"?"thumbnail":canonicalTokenPath(key),migrateObject(nested)])):object;
 const migrated=migrateObject(input) as ThemeBuilderConfig;
 if(defaultTheme)migrated.themes.default=defaultTheme;
 if(sparse)Object.assign(migrated.themes,sparse);
 migrated.components.dimensions.view??=defaultThemeDimensions(migrated.foundations.profile).view;if(migrated.axes)for(const density of Object.values(migrated.axes.density))density.view??=snapshot(migrated.components.dimensions.view);
 delete legacy.dimensions;delete legacy.axes;delete legacy.brands;delete legacy.relationships;
 const next=migrated,legacySheet=next.components.dimensions.sheet,legacySheetDensity=next.axes?Object.fromEntries(Object.entries(next.axes.density).map(([mode,dimensions])=>[mode,dimensions.sheet])):undefined;delete(next.themes as typeof legacy).dimensions;delete(next.themes as typeof legacy).axes;delete(next.themes as typeof legacy).brands;delete(next.themes as typeof legacy).relationships;
 for(const product of next.products){if(!product.id||product.id.startsWith("brand-"))product.id=`product-${product.slug}`;product.components??=[];for(const token of product.tokens){const original=token.path;token.path=productAppearancePath(original);if(!/^(archetypes|primitive|control|composed)\//.test(token.path)){next.migrationIssues??=[];if(!next.migrationIssues.some(issue=>issue.id===`product-classification-${product.id}-${token.id}`))next.migrationIssues.push({id:`product-classification-${product.id}-${token.id}`,severity:"warning",path:`theme/${product.slug}/${token.path}`,message:"Product category requires review; its custom semantics were preserved without inferring a component."})}}}
 if(next.schemaVersion<34){
  next.themes.transparency??={preset:"opaque",categoryRules:{},overrides:{}};next.themes.transparency.overrides??={};next.migrationIssues??=[];
  const decompose=(reference:string,id:string,mode:"light"|"dark")=>{const match=reference.match(/^generated\/alpha\/(.+)\/(\d+)$/);if(!match)return reference;const step=Number(match[2]);if(!next.foundations.alphaSteps.includes(step))next.foundations.alphaSteps.push(step);const parts=id.match(/\/(solid|subtle|transparent)\/(background|foreground|border)\/(default|hover|pressed|focused|selected|disabled)$/),role=parts?`opacity/surface/${parts[1]}/${parts[2]}/${parts[3]}`:undefined;
   if(!role||next.opacity.find(token=>token.id===canonicalSemanticPath(role))?.reference!==`opacity/${step}`){next.themes.transparency.overrides[id]??={};next.themes.transparency.overrides[id][mode]=`alpha/${step}`;(next.migrationIssues??=[]).push({id:`legacy-opacity-${id}-${mode}`,severity:"warning",path:id,message:`Preserved legacy ${reference} with raw opacity/${step}; semantic opacity could not be inferred without changing its appearance.`})}return match[1]!};
  next.themes.stateOverrides??={};next.themes.stateApplications??={};
  for(const alias of next.themes.aliases){for(const mode of["light","dark"]as const)alias[mode]=decompose(alias[mode],alias.id,mode);if(/^theme\/default\/models\/surface\/.+\/(default|hover|pressed|focused|selected|disabled)$/.test(alias.id)){next.themes.stateOverrides[alias.id]={light:alias.light,dark:alias.dark};next.themes.stateApplications[alias.id.slice(0,alias.id.lastIndexOf("/"))]="custom"}}
  for(const [id,override]of Object.entries(next.themes.stateOverrides??{}))for(const mode of["light","dark"]as const)override[mode]=decompose(override[mode],id,mode);
 }
 if(next.schemaVersion<34){next.foundations.alphaSteps.sort((a,b)=>a-b);next.systemPresetId="custom"}
 const sourceSchema=next.schemaVersion,legacyAdapter=next.platform.adapter,externalProfile=legacyAdapter==="material3"||legacyAdapter==="apple-hig"||legacyAdapter==="shadcn"?{foundations:snapshot(next.foundations),platform:snapshot(next.platform),dimensions:snapshot(next.components.dimensions),axes:next.axes?snapshot(next.axes):undefined,aliases:snapshot(next.themes.aliases),colors:snapshot(next.colors),typography:snapshot(next.typography),statePattern:snapshot(next.themes.statePattern),transparency:snapshot(next.themes.transparency)}:undefined;
 if(next.themes.revision && (sourceSchema!==50 || ![45,46,47,48,49,50,53].includes(next.themes.revision.version) || !['new','migration'].includes(next.themes.revision.origin)))
   throw Error('Unsupported editable theme revision')
 // The legacy palette migration reserves "error" as an alias for "danger". Reviewed
 // revisions already own these IDs and may have explicitly changed the vocabulary.
 if(legacyAdapter==="alma" && !next.themes.revision){if(!recoveredColors)next.colors.sources=canonicalAlmaColorSources(next.colors.sources);const migrateRef=(reference:string)=>reference.replace(/^primary\//,"accent/").replace(/^secondary\//,"action/").replace(/^tertiary\//,"action/").replace(/^error\//,"danger/");for(const alias of next.themes.aliases){alias.light=migrateRef(alias.light);alias.dark=migrateRef(alias.dark)}for(const appearance of Object.values(next.axes?.appearance??{}))appearance.colorOverrides=Object.fromEntries(Object.entries(appearance.colorOverrides).map(([id,reference])=>[id,migrateRef(reference)]))}
 if(interaction!==undefined)next.settings!.interaction=interaction;
 next.settings??={persistLocalConfig:true,syncStyles:true};next.settings.persistLocalConfig??=true;next.settings.syncStyles??=true;next.settings.includeSemanticAxis??=true;
 for(const entries of Object.values(next.components.recipeOverrides?.appearances??{})){
  for(const {when} of entries.Input??[]){
   if(when.treatment==='opaque')when.treatment=when.intent==='plain'?'transparent':'solid';
  }
 }
 next.components.dimensions??=defaultThemeDimensions(next.foundations.profile);
 migrateV30Dimensions(next.components.dimensions,defaultThemeDimensions(next.foundations.profile));
 if(!next.components.dimensions.message)next.components.dimensions.message=defaultThemeDimensions(next.foundations.profile).message;
 if(!next.components.dimensions.icon)next.components.dimensions.icon=defaultThemeDimensions(next.foundations.profile).icon;
 if(!next.components.dimensions.track)next.components.dimensions.track=defaultThemeDimensions(next.foundations.profile).track;
 if(!next.components.dimensions.separator)next.components.dimensions.separator=defaultThemeDimensions(next.foundations.profile).separator;
 if(!next.components.dimensions.accessibility)next.components.dimensions.accessibility=defaultThemeDimensions(next.foundations.profile).accessibility;
 if(!next.components.dimensions.stack)next.components.dimensions.stack=defaultThemeDimensions(next.foundations.profile).stack;
 if(!next.components.dimensions.inline)next.components.dimensions.inline=defaultThemeDimensions(next.foundations.profile).inline;
 next.components.dimensions.popover=migratePopoverRecipe(next.components.dimensions.popover,defaultThemeDimensions(next.foundations.profile).popover);
 delete (next.components.dimensions as ThemeBuilderConfig["components"]["dimensions"]&{list?:unknown}).list;
 next.components.dimensions.accessibility.focusRing.offset??="spacing/2";
 for(const size of["sm","md","lg"]as const)next.components.dimensions.panel[size].paddingBlock??=next.components.dimensions.panel[size].paddingInlineStart;
 const legacyDimensions=next.components.dimensions as ThemeBuilderConfig["components"]["dimensions"]&{container?:ThemeBuilderConfig["components"]["dimensions"]["card"]};if(!legacyDimensions.card){const replacement=defaultThemeDimensions(next.foundations.profile);replacement.control=legacyDimensions.control??replacement.control;if(legacyDimensions.container)replacement.card=legacyDimensions.container;next.components.dimensions=replacement}
 next.axes??=createThemeAxes(next.components.dimensions,next.foundations.profile);
 for(const densityId of["compact","default","comfortable"]as const){const fallback=createThemeAxes(defaultThemeDimensions(next.foundations.profile),next.foundations.profile).density[densityId].popover;next.axes.density[densityId].popover=migratePopoverRecipe(next.axes.density[densityId].popover,fallback)}
 for(const density of Object.values(next.axes.density))delete (density as ThemeBuilderConfig["components"]["dimensions"]&{list?:unknown}).list;
 migrateThemeAxesDimensions(next.axes,next.components.dimensions,next.foundations.profile);
 for(const densityId of["compact","default","comfortable"]as const)migrateV30Dimensions(next.axes.density[densityId],createThemeAxes(defaultThemeDimensions(next.foundations.profile),next.foundations.profile).density[densityId]);
 for(const densityId of["compact","default","comfortable"]as const){const defaults=createThemeAxes(defaultThemeDimensions(next.foundations.profile),next.foundations.profile).density[densityId];next.axes.density[densityId].stack??=snapshot(defaults.stack);next.axes.density[densityId].inline??=snapshot(defaults.inline);next.axes.density[densityId].track??=snapshot(defaults.track)}
 for(const densityId of["compact","default","comfortable"]as const)for(const size of["sm","md","lg"]as const)next.axes.density[densityId].panel[size].paddingBlock??=next.axes.density[densityId].panel[size].paddingInlineStart;
 // Panel and ListItem expose different semantic properties, but intentionally
 // share the same inline-spacing anchor at each local tier and Density mode.
 for(const size of["sm","md","lg"]as const){next.components.dimensions.panel[size].paddingInlineStart=next.components.dimensions.item[size].paddingInline;next.components.dimensions.panel[size].paddingInlineEnd=next.components.dimensions.item[size].paddingInline}
 for(const densityId of["compact","default","comfortable"]as const)for(const size of["sm","md","lg"]as const){const shared=next.axes.density[densityId].item[size].paddingInline;next.axes.density[densityId].panel[size].paddingInlineStart=shared;next.axes.density[densityId].panel[size].paddingInlineEnd=shared}
 for(const densityId of["compact","default","comfortable"]as const)next.axes.density[densityId].accessibility.focusRing.offset??=densityId==="compact"?"spacing/1":densityId==="comfortable"?"spacing/3":"spacing/2";
 next.relationships??=createArchetypeRelationships(next.axes.density,next.platform.cardContrast??-1,next.platform.cardBorderContrast??0);
 next.relationships.content.card.contentNeutralBase??={light:"neutral/500",dark:"neutral/500"};
 next.relationships.content.popover??=createArchetypeRelationships(next.axes.density,next.platform.cardContrast??-1,next.platform.cardBorderContrast??0).content.popover;
 next.relationships.content.popover.panelToneOffset??=1;
 if(!next.relationships.layout.default.composition){const defaults=createArchetypeRelationships(next.axes.density,next.platform.cardContrast??-1,next.platform.cardBorderContrast??0);for(const densityId of["compact","default","comfortable"]as const)next.relationships.layout[densityId].composition=defaults.layout[densityId].composition}
 for(const densityId of["compact","default","comfortable"]as const)for(const size of["sm","md","lg"]as const){next.relationships.layout[densityId].panel[size].paddingInlineOffset=0;next.relationships.layout[densityId].panel[size].paddingInlineEndOffset=0}
 if(sourceSchema<17){const sidebar=defaultThemeDimensions(next.foundations.profile).sidebar,shift=(value:unknown,delta:-1|1):unknown=>typeof value==="string"?value.replace(/\/(\d+)$/,(_,slot)=>`/${Math.max(0,Math.min(9,Number(slot)+delta))}`):value&&typeof value==="object"?Object.fromEntries(Object.entries(value).map(([key,nested])=>[key,shift(nested,delta)])):value;next.components.dimensions.sidebar=snapshot(sidebar);next.axes.density.default.sidebar=snapshot(sidebar);next.axes.density.compact.sidebar=shift(sidebar,-1)as ThemeBuilderConfig["components"]["dimensions"]["sidebar"];next.axes.density.comfortable.sidebar=shift(sidebar,1)as ThemeBuilderConfig["components"]["dimensions"]["sidebar"]}
 if(sourceSchema<19){const panel=defaultThemeDimensions(next.foundations.profile).panel,shift=(value:unknown,delta:-1|1):unknown=>typeof value==="string"?value.replace(/\/(\d+)$/,(_,slot)=>`/${Math.max(0,Math.min(9,Number(slot)+delta))}`):value&&typeof value==="object"?Object.fromEntries(Object.entries(value).map(([key,nested])=>[key,shift(nested,delta)])):value;next.components.dimensions.panel=snapshot(panel);next.axes.density.default.panel=snapshot(panel);next.axes.density.compact.panel=shift(panel,-1)as ThemeBuilderConfig["components"]["dimensions"]["panel"];next.axes.density.comfortable.panel=shift(panel,1)as ThemeBuilderConfig["components"]["dimensions"]["panel"]}
 const legacyFoundations=next.foundations as ThemeBuilderConfig["foundations"]&{minimumControlSize?:number;iconBaseSize?:number;readabilityScale?:number};
 next.platform.interaction??={minTargetSize:legacyFoundations.minimumControlSize??(next.platform.carrier==="mobile"?44:next.platform.carrier==="hmi"?48:32)};
 delete legacyFoundations.minimumControlSize;delete legacyFoundations.iconBaseSize;delete legacyFoundations.readabilityScale;
 next.themes.extended??={roles:[]};next.themes.extended.roles??=[];next.themes.extended.roles=next.themes.extended.roles.filter(role=>!(role.interactive&&role.path.trim().toLowerCase().replace(/\.+/g,"/").split("/")[0]==="card"));for(const role of next.themes.extended.roles){if(role.channels.includes("stroke" as never)){role.channels=role.channels.map(channel=>channel===("stroke" as never)?"border":channel);if((role.values as Record<string,unknown>).stroke&&!role.values.border)role.values.border=(role.values as Record<string,typeof role.values.border>).stroke;delete (role.values as Record<string,unknown>).stroke}}
 if(organization&&!definitions)next.themes.extended.organization=organization;
 next.typography.sansFont??=next.typography.font??next.typography.headingFont??"Inter";next.typography.displayFont??=next.typography.headingFont??next.typography.sansFont;next.typography.headingFont??=next.typography.sansFont;next.typography.monoFont??="IBM Plex Mono";next.typography.presetId??="alma";next.typography.calibration??={};const hadStateApplications=Boolean(next.themes.stateApplications);next.themes.stateOverrides??={};next.themes.stateApplications??={};next.themes.strictContrast=getStrictContrastMode(next.themes);delete next.themes.enforceWcagAA;next.themes.states=[...ALMA_INTERACTION_STATES];
 const legacyPattern=next.themes.statePattern as ThemeBuilderConfig["themes"]["statePattern"]&{focus?:number};legacyPattern.strategy??="auto";legacyPattern.focused??=legacyPattern.focus??8;const isCurrentInteractiveId=(id:string)=>id.startsWith(`${ALMA_SURFACE_MODEL_ROOT}/`)||id.startsWith(`${ALMA_EXTENDED_SURFACE_ROOT}/`),currentOverrides:Record<string,{light:string;dark:string}>={};for(const[id,override]of Object.entries(next.themes.stateOverrides??{}))if(isCurrentInteractiveId(id)){const currentId=id.replace(/\/focus$/,"/focused");currentOverrides[currentId]=override;if(!hadStateApplications&&!currentId.endsWith("/default"))next.themes.stateApplications[currentId.slice(0,currentId.lastIndexOf("/"))]="custom"}next.themes.stateOverrides=currentOverrides;next.themes.stateApplications=Object.fromEntries(Object.entries(next.themes.stateApplications??{}).filter(([id])=>isCurrentInteractiveId(id)));next.platform.carrier??=next.platform.target==="desktop"?"desktop":["android","ios"].includes(next.platform.target)?"mobile":"desktop";next.platform.deviceType??="kiosk";next.platform.viewingDistance??="30-50cm";next.platform.customViewingDistanceCm??=100;next.platform.target=next.platform.carrier==="desktop"?"desktop":"web";next.platform.adapter="alma";next.platform.widthClass??="expanded";next.platform.heightClass??="expanded";next.platform.contrast??="standard";next.platform.dynamicType??="large";next.platform.controlsBorderContrast??=0;next.platform.layoutBorderContrast??=next.platform.useBorderStyles===false?0:1;
 if(sourceSchema<44&&!options.preserveFoundationProfile)next.foundations.profile=next.foundations.profile==="desktop-modern-ide"&&next.platform.carrier==="desktop"?"desktop-modern-ide":next.platform.carrier==="hmi"?"hmi":next.platform.carrier==="mobile"?"ios":"desktop";next.foundations.alphaPreset??="full";next.foundations.alphaSteps??=[0,4,8,12,16,24,32,40,48,64,72,80,88,92,96,100];next.themes.transparency??={preset:"opaque",categoryRules:{},overrides:{}};next.themes.transparency.categoryRules??={};const rules=next.themes.transparency.categoryRules;if(rules.interactive){if(rules.surface&&!sameValue(rules.surface,rules.interactive))throw new Error('Conflicting Surface transparency settings during migration');rules.surface??=rules.interactive;delete rules.interactive;}next.themes.transparency.overrides??={};next.typography.model="advanced-ds";
 if(platformEnabled(next)&&next.platform.carrier==="hmi"){const hmiDimensions=defaultThemeDimensions("hmi"),shift=(value:unknown,delta:-1|1):unknown=>typeof value==="string"?remapFoundationReference(value,delta,foundationReferenceMaxima("hmi")):value&&typeof value==="object"?Object.fromEntries(Object.entries(value).map(([key,nested])=>[key,shift(nested,delta)])):value,legacyControlProfiles=["desktop","web","ios","android-material3"]as const,isLegacyControl=legacyControlProfiles.some(profile=>JSON.stringify(next.axes!.density.default.control)===JSON.stringify(defaultThemeDimensions(profile).control))||JSON.stringify(next.axes!.density.default.control)===JSON.stringify((shift(hmiDimensions,1)as ThemeBuilderConfig["components"]["dimensions"]).control);if(isLegacyControl){next.components.dimensions=hmiDimensions;next.axes!.density.default=snapshot(hmiDimensions);next.axes!.density.compact=shift(hmiDimensions,-1)as ThemeBuilderConfig["components"]["dimensions"];next.axes!.density.comfortable=shift(hmiDimensions,1)as ThemeBuilderConfig["components"]["dimensions"]}}
 const migrateTreatmentId=(id:string)=>{const root=id.startsWith(`${ALMA_SURFACE_MODEL_ROOT}/`)?ALMA_SURFACE_MODEL_ROOT:id.startsWith(`${ALMA_EXTENDED_SURFACE_ROOT}/`)?ALMA_EXTENDED_SURFACE_ROOT:"",parts=root?id.slice(root.length+1).split("/"):[];if(parts[0]==="primary")parts[0]="accent";if(parts[0]==="secondary"||parts[0]==="tertiary")parts[0]="action";for(let index=0;index<parts.length;index++)if(parts[index]==="stroke")parts[index]="border";const channel=parts.at(-2),baseChannel=parts.at(-1);if(parts.length===3)return`${root}/${parts[0]}/solid/${channel}/${parts[2]}`;if(parts.length===2)return`${root}/${parts[0]}/solid/${baseChannel}`;return root?`${root}/${parts.join("/")}`:id};next.themes.stateOverrides=Object.fromEntries(Object.entries(next.themes.stateOverrides??{}).filter(([id])=>!id.startsWith(`${ALMA_SURFACE_MODEL_ROOT}/card/`)&&!id.startsWith(`${ALMA_EXTENDED_SURFACE_ROOT}/card/`)).map(([id,value])=>[migrateTreatmentId(id),value]));next.themes.stateApplications=Object.fromEntries(Object.entries(next.themes.stateApplications??{}).filter(([id])=>!id.startsWith(`${ALMA_SURFACE_MODEL_ROOT}/card/`)&&!id.startsWith(`${ALMA_EXTENDED_SURFACE_ROOT}/card/`)).map(([id,value])=>[migrateTreatmentId(id),value]));
 next.platform.cardContrast??=-1;next.platform.cardBorderContrast??=0;
 if(!next.colors.referenceScales&&!recoveredColors&&!next.colors.sources.some(source=>source.id==="info"||source.name.toLowerCase()==="info"))next.colors.sources.push({id:"info",name:"info",hex:"#2E90FA",role:"Info"});
 next.products??=[];
 if(sourceSchema<33){const legacyTypographyPreset=(next.typography as ThemeBuilderConfig["typography"]&{presetId?:string}).presetId;if(String(legacyTypographyPreset)==="quarks")next.typography.presetId="modern-ide";next.systemPresetId="custom"}
 initializeControlGeometry(next);if(next.systemPresetId==="material"){next.systemPresetId="custom";next.platform.starter="custom"}next.systemPresetId??="custom";next.schemaVersion=sourceSchema===50?50:49;
 if(externalProfile){if(legacyAdapter==="apple-hig")applyFrameworkPreset(next,"ios",legacyAdapter);next.foundations=externalProfile.foundations;next.platform=externalProfile.platform;next.components.dimensions=externalProfile.dimensions;next.axes=externalProfile.axes??createThemeAxes(externalProfile.dimensions);next.themes.aliases=externalProfile.aliases;next.colors=externalProfile.colors;next.typography=externalProfile.typography;next.themes.statePattern=externalProfile.statePattern;next.themes.transparency=externalProfile.transparency;next.relationships=createArchetypeRelationships(next.axes.density,next.platform.cardContrast??-1,next.platform.cardBorderContrast??0);if(legacyAdapter==="material3"){next.systemPresetId="custom";next.platform.starter="custom"}}else if(legacyAdapter!=="alma")applyAlmaCarrierPreset(next,next.platform.carrier,next.platform.deviceType,next.platform.viewingDistance);
 next.typography.headingFont??=next.typography.sansFont;next.typography.presetId??="alma";next.typography.calibration??={};
 if(next.themes.revision)migrateTypography(next)
 else {
 delete next.typography.semanticScale
 delete next.typography.readingProfile
 delete next.typography.calibration["subhead-lg"];
 delete next.typography.calibration["subhead-md"];
 }
 // Add the new role to projects using the complete advanced typography set.
 const legacyTypographyRoles = ["display", "heading", "title", "body", "label", "caption", "code"];
 if ((next.typography.model ?? "advanced-ds") === "advanced-ds" && !next.typography.enabledRoles.includes("subhead") && legacyTypographyRoles.every(role => next.typography.enabledRoles.includes(role))) {
  const roles = next.typography.enabledRoles;
  roles.splice(roles.indexOf("title") + 1, 0, "subhead");
 }

 if(sourceSchema<31){const migrate=(input:unknown):unknown=>typeof input==="string"?migrateLegacyColorReference(input,next.colors):Array.isArray(input)?input.map(migrate):input&&typeof input==="object"?Object.fromEntries(Object.entries(input).map(([key,nested])=>[key,migrate(nested)])):input;next.themes=migrate(next.themes) as ThemeBuilderConfig["themes"];delete(next.colors as ThemeBuilderConfig["colors"]&{step?:number}).step}
 if(next.platform.adapter==="alma"&&next.colors.profile==="perceptual")next.colors.profile="oklch";
 const surfaceRename:Record<string,string>={overlay:"overlay/background",elevation:"elevation/medium/background","elevation/background":"elevation/medium/background","accessibility/focus-ring":"accessibility/focus-ring/border",canvas:"canvas/background",page:"page/background",panel:"panel/background",popover:"popover/default/background","popover/background":"popover/default/background","popover/border":"popover/default/border",card:"card/neutral/subtle/background","card/background":"card/neutral/subtle/background","card/foreground":"card/neutral/subtle/foreground","card/tone-1/background":"card/neutral/subtle/background","card/tone-1/border":"card/neutral/subtle/border","card/tone-2/background":"card/accent/subtle/background","card/tone-2/border":"card/accent/subtle/border",modal:"modal/background",tooltip:"tooltip/background"};
 Object.assign(surfaceRename,{"text/primary":"text/primary/foreground","text/secondary":"text/secondary/foreground","text/tertiary":"text/tertiary/foreground","text/disabled":"text/disabled/foreground","text/inverse":"text/inverse/foreground"});
 for(const appearance of Object.values(next.axes!.appearance)){const overrides:Record<string,string>={};for(const[id,reference]of Object.entries(appearance.colorOverrides)){if(id.startsWith(`${ALMA_SURFACE_MODEL_ROOT}/card/`)||id.startsWith(`${ALMA_EXTENDED_SURFACE_ROOT}/card/`)||id.startsWith("card/action/")||id==="canvas/border"||id==="page/border"||id==="popover/foreground")continue;const migratedId=migrateTreatmentId(surfaceRename[id]??id);overrides[migratedId]=reference;if(id==="card/foreground")overrides["card/accent/subtle/foreground"]=reference}appearance.colorOverrides=overrides}
 if(next.platform.adapter==="alma"){const migratedTransparency:typeof next.themes.transparency.overrides={};for(const[id,value]of Object.entries(next.themes.transparency.overrides))if(!id.startsWith(`${ALMA_SURFACE_MODEL_ROOT}/card/`)&&!id.startsWith(`${ALMA_EXTENDED_SURFACE_ROOT}/card/`))migratedTransparency[migrateTreatmentId(surfaceRename[id]??id)]=value;next.themes.transparency.overrides=migratedTransparency}
 for(const alias of next.themes.aliases){if(next.platform.adapter==="alma")alias.id=surfaceRename[alias.id]??alias.id}
 if(next.platform.adapter==="alma"){
  // Sparse projects already own their migrated aliases. Legacy defaults are
  // derived at compilation time and must not be persisted on each reload.
  if(!isSparseVersion(next.themes.revision?.version))next.themes.aliases=canonicalThemeAliases(next.themes.aliases);
  if(sourceSchema<16){next.themes.statePattern.hover=1;next.themes.statePattern.focused=1;next.themes.statePattern.pressed=1;for(const role of ALMA_TREATMENT_ROLES){const roleId=`${ALMA_SURFACE_MODEL_ROOT}/${role}`;for(const mode of["light","dark"]as const){const current=next.themes.aliases.find(alias=>alias.id===`${roleId}/solid/background`)?.[mode]??`${role}/500`;applyInteractiveRoleBase(next.themes.aliases,roleId,mode,current)}}next.themes.stateOverrides=Object.fromEntries(Object.entries(next.themes.stateOverrides??{}).filter(([id])=>!id.startsWith(`${ALMA_SURFACE_MODEL_ROOT}/`)));next.themes.stateApplications=Object.fromEntries(Object.entries(next.themes.stateApplications??{}).filter(([id])=>!id.startsWith(`${ALMA_SURFACE_MODEL_ROOT}/`)));for(const appearance of Object.values(next.axes!.appearance))appearance.colorOverrides=Object.fromEntries(Object.entries(appearance.colorOverrides).filter(([id])=>!id.startsWith(`${ALMA_SURFACE_MODEL_ROOT}/`)))}
  // Opacity edits use public archetype paths. Preserve both those paths and older short IDs.
  const allowedAliases=new Set(allThemeAliases(next).flatMap(alias=>[alias.id,appearancePath(alias)]));
  // A disabled module or removed token can be restored with its authored opacity.
  for(const {id} of [...almaCodeRoleSchema,...visualModules.flatMap(visualModuleRoles)]){
   allowedAliases.add(id);
   allowedAliases.add(ALMA_MODULES_ROOT+'/'+id);
  }
  next.themes.transparency.overrides=Object.fromEntries(Object.entries(next.themes.transparency.overrides).filter(([id])=>allowedAliases.has(canonicalSemanticPath(id))||isCurrentInteractiveId(id)||definitions&&id.startsWith("themes/extends/")));applyAlmaBorderRelationships(next)}if(legacySheet){for(const property of ["padding","radius"]as const){const id=`component/default/composed/sheet/${property}`;if(!next.components.overrides.some(token=>token.id===id))next.components.overrides.push({id,reference:legacySheet[property],density:Object.fromEntries((["default","compact","comfortable"]as const).map(mode=>[mode,legacySheetDensity?.[mode]?.[property]??legacySheet[property]]))})}next.migrationIssues??=[];if(!next.migrationIssues.some(issue=>issue.id==="legacy-sheet"))next.migrationIssues.push({id:"legacy-sheet",severity:"warning",path:"component/default/composed/sheet",message:"Legacy compatibility owner: sheet. Visual geometry preserved; not a canonical archetype."})}
 delete next.components.dimensions.sheet;for(const dimensions of Object.values(next.axes!.density))delete dimensions.sheet;
 if(sourceSchema<36){const references=JSON.stringify({products:next.products,overrides:next.themes.componentOverrides,aliases:next.themes.aliases});for(const id of next.components.enabled)if(id!=="button"&&references.includes(`theme/default/${CONCRETE_COMPONENTS.find(component=>component.id===id)?.category??"control"}/${id}/`)){next.components.materialization??={};next.components.materialization[id]="contract"}}
 next.components.overrides=next.components.overrides.map(token=>({...token,id:canonicalSemanticPath(token.id),reference:token.reference?canonicalSemanticPath(token.reference):undefined}));
 for(const product of next.products)for(const token of product.components??[])if(token.reference)token.reference=canonicalSemanticPath(token.reference);
 next.composition??=defaultCompositionConfig(next);
 next.composition.mappings??={};next.composition.themes??={};next.composition.view??=defaultCompositionConfig(next).view;
 if(next.composition.profile&&next.composition.profile!==next.foundations.profile){const defaults=defaultCompositionConfig(next);next.composition.view=defaults.view;next.composition.profile=defaults.profile}

 migrateLayoutGeometry(next);
 const archive={...preservedCompatibility,...next.compatibility};delete next.compatibility;
 const canonical=migrateSemanticGraph(next);canonical.compatibility=archive;
 if(definitions){
   const extended=canonical.themes.extended;
   if(organization)extended.organization=organization;
   if(definitions.channelLifecycle)extended.channelLifecycle=definitions.channelLifecycle;
   if(definitions.retiredChannels)extended.retiredChannels=definitions.retiredChannels;
   if(definitions.tables!==undefined)extended.tables=definitions.tables;
   if(definitions.facets!==undefined)extended.facets=definitions.facets;
   for(const role of extended.roles){
     const original=definitions.roles.get(role.id);
     if(!original)continue;
     role.label=original.label;
     // Keep public preset addresses intact when reopening a Core 53 extension.
     for(const key of role.channels){
       const pair=role.values[key],binding=original.values[key];
       if(!pair||!binding)continue;
       for(const mode of ['light','dark'] as const)
         if(binding[mode]?.startsWith('theme/default/archetypes/'))pair[mode]=binding[mode];
     }
   }
 }
 if(manifest&&canonical.platform.context)canonical.platform.context.manifest=manifest
 if(geometry && canonical.platform.context)canonical.platform.context.geometry=geometry;
 if(authored)canonical.authoredTokens=authored;
 if(recovery)canonical.platformRecovery=recovery;
 canonical.opacity=withSurfaceRootOpacity(canonical.opacity,canonical.themes.revision?.version);
 if(options.inferPresetOrigins!==false)normalizeAlmaPresetOrigins(canonical.themes);
 if(surfaceBases)canonical.themes.surfaceBases={...surfaceBases,branches:Object.fromEntries(Object.entries(surfaceBases.branches).map(([path,modes])=>[canonicalSemanticPath(path),modes]))};
 if(recoveredColors)canonical.colors.recovery=recoveredColors;
 if(documentVariables){canonical.documentVariables=documentVariables;repairRecoveredAlphaReferences(canonical,documentVariables);}
 if(!xlPresent.base)delete (canonical.components.dimensions.control as Partial<typeof canonical.components.dimensions.control>).xl;
 for(const mode of ["default","compact","comfortable"] as const)if(!xlPresent.density[mode])delete (canonical.axes!.density[mode].control as Partial<typeof canonical.components.dimensions.control>).xl;
 initializeControlGeometry(canonical);
 canonical.axes=normalizeThemeAppearances(canonical.axes!);
 validateAppearanceOwnership(canonical);
 if(assets)canonical.assets=assets;
 if(assetFiles!==undefined)canonical.assetFiles=assetFiles;
 validateAssetFiles(canonical);
 if(modules!==undefined)canonical.modules=resolveModules(moduleRegistry,modulePlatform(canonical),modules).settings;
 if(surfaceMaterials)canonical.themes.surfaceMaterials=surfaceMaterials;
 restoreGradientSurfaces(canonical, gradients??gradientsOf(canonical.themes));
 migrateGradients(canonical.themes);
 for(const [id,bindings] of layers)if(bindings&&canonical.axes.appearance[id])canonical.axes.appearance[id].backgroundLayers=bindings;
 validateBackgrounds(canonical);
 migrateBackgroundBlur(canonical);
 canonical.themes.statePattern.toneOffsets=effectiveSurfaceStateTones(canonical.themes.statePattern,canonical.themes.transparency);
 effectiveSurfaceStateTones(canonical.themes.statePattern,canonical.themes.transparency,'foreground');
 effectiveSurfaceStateTones(canonical.themes.statePattern,canonical.themes.transparency,'border');
 for(const treatment of COLOR_TREATMENTS){
  effectiveSurfaceForegroundToneOffset(canonical.themes.statePattern,treatment);
  effectiveSurfaceBorderToneOffset(canonical.themes.surfaceModel,canonical.themes.statePattern,treatment);
  for(const channel of ['background','foreground','border'] as const)effectiveSurfaceStateTones(canonical.themes.statePattern,canonical.themes.transparency,channel,treatment);
 }
 if (canonical.colors.roles !== undefined || canonical.colors.light !== undefined || canonical.colors.dark !== undefined)
  generateColorRoles(canonical.colors);
 if(canonical.themes.revision)migrateRecipePadding(canonical.components.recipeOverrides);
 ensureOutline(canonical)
 if(canonical.themes.extended.archetypes!==undefined){
   intentDefinitions(canonical,'controlSurface')
   intentDefinitions(canonical,'cardSurface')
 }
 assertFacetOwners(canonical)
 if(canonical.themes.revision)channelInventory(canonical)
 validateTokenBindings(canonical);
 return canonical;

}
/** The editor generates Default only. Document namespaces remain opaque Figma data. */
export function normalizeEditorConfig(value:ThemeBuilderConfig,seedDefaults=true,options:{inferPresetOrigins?:boolean}={}):ThemeBuilderConfig {
 const config=normalizeConfig(value,options);
 validatePattern(config);
 if(seedDefaults && config.platform.adapter==='alma' && !config.themes.surfaceBases?.defaults) {
  if(!value.themes.default?.meta?.color || Object.keys(value.themes.default.meta.color).length)seedSurfaceColors(config);
  linkSurfaceDefaults(config);
 }
 if(seedDefaults)linkAccentDefaults(config);
 config.products=[];
 if(config.composition)config.composition.themes={};
 config.themes.componentOverrides=config.themes.componentOverrides?.filter(token=>token.id.startsWith('theme/default/'));
 config.components.overrides=config.components.overrides.filter(token=>token.id.startsWith('component/default/'));
 return config;
}


function validateAppearanceOwnership(config:ThemeBuilderConfig){
 const appearances=config.axes!.appearance
 const owners=new Map<string,string>()
 for(const mode of Object.values(appearances)){
  const {sections,owner,modules}=mode
  if(owner!==undefined){
   if(!owner||typeof owner.id!=='string'||!owner.id.trim()||typeof owner.label!=='string'||!owner.label.trim()
    ||owners.has(owner.id)&&owners.get(owner.id)!==owner.label)throw Error('Invalid theme owner '+mode.id)
   owners.set(owner.id,owner.label)
  }
  if(sections!==undefined&&(!Array.isArray(sections)||new Set(sections).size!==sections.length||
   sections.some(section=>!['appearance','modules','extensions'].includes(section))))throw Error('Invalid appearance sections '+mode.id)
  const local=mode.localSections
  if(local!==undefined&&(!Array.isArray(local)||new Set(local).size!==local.length||
    local.some(section=>!['modules','extensions'].includes(section)||!sections?.includes(section))))
    throw Error('Invalid local section ownership '+mode.id)
  if(modules===undefined)continue
  if(!modules||typeof modules!=='object'||Array.isArray(modules))throw Error('Invalid module assignments '+mode.id)
  for(const [id,entry] of Object.entries(modules)){
   const visual=visualModules.find(key=>key===id)
   if(!visual&&id!=='code')throw Error('Unknown theme module '+id)
   if(entry===null)continue
   const roles=new Set<string>((visual?visualModuleRoles(visual):almaCodeRoleSchema).map(role=>role.id))
   if(typeof entry!=='object'||Array.isArray(entry)||entry.enabled!==undefined&&typeof entry.enabled!=='boolean'
    ||entry.removed!==undefined&&(visual||!Array.isArray(entry.removed)||entry.removed.some(role=>!roles.has(role)))
    ||entry.overrides!==undefined&&(!entry.overrides||typeof entry.overrides!=='object'||Array.isArray(entry.overrides)
      ||Object.entries(entry.overrides).some(([role,value])=>!roles.has(role)||typeof value!=='string'||!value)))
     throw Error('Invalid module assignment '+id+' in '+mode.id)
  }
 }
 const definitions=config.themes.default?.scopes?.definitions??[]
 const byId=new Map(definitions.map(def=>[def.id,def]))
 for(const def of definitions){
  if(def.appearanceId!==undefined&&!Object.hasOwn(appearances,def.appearanceId))throw Error('Unknown appearance for '+def.id)
  const parent=def.extends&&byId.get(def.extends)
  if(parent&&parent.appearanceId&&parent.appearanceId!==def.appearanceId)throw Error('Incompatible extension source '+def.id)
 }
}
