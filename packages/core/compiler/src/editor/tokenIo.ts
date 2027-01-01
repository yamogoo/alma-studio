import {themeInputs} from './themeInputs'
import {resolvedPlatform} from './platformContext'
import {reviewAuthored} from './dtcg/authored'
import {withDeclaredColors,validatePresetChoices} from './selectionSources'
import {referenceWarnings} from './referenceColors'
import {withAppearanceBindings} from './themeAxes'
import {captureDecisions} from './runtimeDecisions'
import {assertCurrentCore,isSparseVersion} from '@alma-tokens/tokens/recipe-facets'
import {shapeManifest} from './shapeAssets'
import {projectMaterials} from './materialAssets'
import {semanticFields,validateThemeOverrides,validateThemeParity,requireParity,type SemanticField} from './themeParity'
import {sourceAppearance} from './gradientRegistry'
import {archetypeName,archetypePath} from './archetypeRevision';
import {activeControlAliases,extensionInputs} from './recipeBindings';
import { formatTokenPath } from '@alma-tokens/core-tokens';
import {effectCollection} from './metaEffects';
import { validateTokenBindings } from './tokenBindings';
import {validateThemeColors} from './scopeColors';
import {materialDocument} from './materials';
import {backgroundCollection, checkPaintContrast, validateBackgrounds} from './backgroundLayers';
import {contrastAppearance, CONTRAST_MINIMUM} from './contrastAppearance';
import {applyBackgroundAppearance, backgroundEffectTokens, backgroundBlur, BACKGROUND_EFFECT_OWNERS} from './backgroundEffects';
import {parseTokenJson} from "./importSafety";
import {exportRegistryCss} from "./dtcg/css";
import {exportRegistryTypeScript} from "./dtcg/typescript";
import {dsPrefix} from '@alma-tokens/tokens/prefix';
import {validateRecipeRules} from './recipeValidation'
import {componentRecipeRecords,COMPONENT_RECIPE_EXPORT_VERSION,type ComponentRecipeDocument} from "./componentRecipes";
import {canonicalExportConfig} from "./layoutMigration";
import {hasRetiredNamespace} from "../layoutMigration";
import {compositionGeometry,compositionRecipes,effectiveComposition,validateCompositions} from "./composition";
import {serializeTokenGraph,assertCanonicalTokenGraph} from "../semanticPath";
import {createColorMaterializer,assertFiniteData} from "../colorMaterialization";
import {resolveAppearanceContrast,FOREGROUND_PAIRING_VERSION,evaluateContrast,contrastRegistry,contrastIssues,getStrictContrastMode,contrastLevelFor} from "./contrast";
import {allThemeAliases,generateAlphaColors,generateColorRoles,generateColors,generateFoundations,generateThemeContract,generateTypography,resolveBrandThemes,resolveTheme,type ThemeBuilderConfig} from "./domain";
import {appearancePath,generateComponentContracts,generateConcreteTheme,SEMANTIC_CORE_VERSION,COMPONENT_APPEARANCE_CONTRACT_VERSIONS,COMPONENT_GEOMETRY_CONTRACT_VERSIONS,validateArchitecture,tokenMaterializationReport} from "./tokenArchitecture";
import {normalizeConfig} from "./normalizeConfig";
import {createThemeAxes,densityContractTokens,resolveThemeAxes,normalizeThemeAppearances,type AppearanceModeId} from "./themeAxes";

export interface AppearanceExportOptions {recipeCatalog?:import('./recipeCatalog').RecipeCatalog;includeRecipes?:boolean;contrast?:boolean;appearanceIds?:AppearanceModeId[]}

function checkCounts(checks:ReturnType<typeof evaluateContrast>){
 return {
  pass:checks.filter(check=>check.status==='pass').length,
  fail:checks.filter(check=>check.status==='fail').length,
  unchecked:checks.filter(check=>check.status==='unchecked').length,
  exempt:checks.filter(check=>check.status==='exempt').length,
 };
}

/** Adapter-neutral export. Compositions and aliases remain references in JSON. */
export function generateTokenDocument(config:ThemeBuilderConfig,includeRecipes=true,catalog?:AppearanceExportOptions["recipeCatalog"]){
 return appearanceDocuments(themeSource(themeInputs(config),config.axes?.selection.appearance??"light",true), false, includeRecipes,catalog)[0];
}

function appearanceDocuments(config:ThemeBuilderConfig, includeContrast:boolean,includeRecipes=true,catalog?:AppearanceExportOptions["recipeCatalog"]){
 const axes=normalizeThemeAppearances(config.axes??createThemeAxes(config.components.dimensions,config.foundations.profile));
 config=withAppearanceBindings({...config,axes},axes.selection.appearance);
 if(config.themes.revision)requireParity(validateThemeOverrides(config,allThemeAliases({...config,products:[]})))
 validateTokenBindings(config);
 validateBackgrounds(config);
 const inputs=extensionInputs(config)
 const strictMode=getStrictContrastMode(config.themes),strict=strictMode==='off'?false:strictMode;
 const foundations=generateFoundations(config.foundations),colors=generateColors(config.colors,axes.selection.appearance),colorRoles=generateColorRoles(config.colors,colors,axes.appearance[axes.selection.appearance]?.colorMode),resolved=[...colors,...colorRoles],axis=resolveThemeAxes(config,axes,withDeclaredColors(config,axes.selection.appearance,allThemeAliases({...config,products:[]},axes.selection.appearance)));
 validateThemeColors(config,colorRoles,colors);
 const appearance=sourceAppearance(config,axes.appearance[axis.context.appearance]!),level=contrastLevelFor(strictMode);
 const pairing={strict,strictContrastTarget:config.themes.strictContrastTarget,contrast:config.themes.contrast};
 const activeAliases=activeControlAliases(config,axis.aliases);
 const base=resolveTheme(activeAliases,resolved,inputs.statePattern,inputs.stateOverrides,inputs.states,inputs.transparency,config.foundations.alphaSteps,config.platform.controlsBorderContrast,inputs.stateApplications,config.opacity,{...pairing,foundations,baseColors:inputs.surfaceBases,surfaceModel:inputs.surfaceModel,inverseNames:inputs.inverseNames,revision:config.themes.revision}),brands=resolveBrandThemes(config.products,resolved,base,config.foundations.alphaSteps,config.opacity),theme=resolveAppearanceContrast({theme:applyBackgroundAppearance(generateConcreteTheme(config,[...base,...brands],resolved),appearance,foundations,resolved,config.opacity,config.themes.revision),colors:resolved,foundations,opacity:config.opacity},pairing,config),contract=densityContractTokens(generateThemeContract(config),axis.dimensions),components=generateComponentContracts(config,contract),alpha=generateAlphaColors([...base,...brands],resolved);
 if(config.platform.context?.manifest)resolvedPlatform(config,components,foundations)
 validatePresetChoices(config,axes.selection.appearance,theme)
 const materializer=createColorMaterializer(theme.map(token=>({...token,id:appearancePath(token)})),resolved,foundations,config.opacity);
 for(const token of theme)for(const mode of ["light","dark"]as const)materializer.resolve(appearancePath(token),mode);
 assertFiniteData(config,"config");assertFiniteData(foundations,"foundations");
 const typography=generateTypography(axis.typography),themeGeometry=compositionGeometry(config);
 for (const owner of BACKGROUND_EFFECT_OWNERS) backgroundBlur(config,axis.context.appearance,owner,foundations);
 const backgroundEffects=backgroundEffectTokens(appearance,config.themes.revision);
 const componentRecipes=includeRecipes||config.components.recipeOverrides?.appearances[appearance.id]?
    componentRecipeRecords(config,components,theme,themeGeometry,typography,foundations,backgroundEffects,catalog):[];
 const contrastConfig=config.components.recipeOverrides?.appearances[appearance.id]?
    validateRecipeRules(config,appearance.id,componentRecipes,new Set([...theme.map(appearancePath),...components.map(t=>t.id),...themeGeometry.map(t=>t.id),...foundations.map(t=>t.name),...backgroundEffects.map(t=>t.id)]),{components,foundations,typography}):config.themes.contrast;
 const contrast=checkPaintContrast(evaluateContrast({theme,coreVersion:config.themes.revision?.version,colors:resolved,foundations,opacity:config.opacity,validator:config.themes.validator},contrastConfig,level),appearance);
 const contextChecks=contrast.filter(result=>result.mode===appearance.colorMode);
 const appearanceContext={id:axis.context.appearance,label:appearance.label,colorMode:appearance.colorMode,contrastLevel:level,checks:checkCounts(contextChecks)};
 const themeRow=(token:typeof theme[number])=>({
  id:appearancePath(token),
  ...(token.backgroundSource?{backgroundSource:token.backgroundSource}:{}),
  ...(token.borderDerivation?{borderDerivation:token.borderDerivation}:{}),
  ...(token.prominenceDerivation?{prominenceDerivation:token.prominenceDerivation}:{}),
  light:token.lightColorValue??{colorRef:token.light,opacityRef:token.lightOpacityRef??token.lightAlphaRef},
  dark:token.darkColorValue??{colorRef:token.dark,opacityRef:token.darkOpacityRef??token.darkAlphaRef},
 });
 const recipes=compositionRecipes(config).map(recipe=>{
  const mapping=effectiveComposition(config,recipe.owner);
  if(!config.themes.revision)return {...recipe,mapping};
  const owner=archetypeName(recipe.owner);
  const [name,...suffix]=mapping.surface.split('/');
  const sparse=isSparseVersion(config.themes.revision.version)
  const surface=sparse&&name==='panel'?'cardSurface/intent/panel/treatment/solid/state/default':
    sparse&&['page','view','canvas','sidebar'].includes(name)?'layout/'+mapping.surface:
    sparse&&name==='icon'?mapping.surface:name==='icon'?'text':mapping.surface==='panel'?'panel/treatment/solid':[archetypeName(name),...suffix].join('/');
  const geometry=Object.fromEntries(Object.entries(mapping.geometry).map(([key,path])=>[key,archetypePath(path)]));
  return {...recipe,id:'Compose'+owner[0].toUpperCase()+owner.slice(1),owner,mapping:{...mapping,surface,geometry}};
 });
 const document={appearanceContext,backgroundEffects,effects:effectCollection(config,colorRoles),contrast,contrastRegistry:contrastRegistry(theme,contrastConfig,config.themes.revision?.version),semanticCoreVersion:config.themes.revision?.version??SEMANTIC_CORE_VERSION,foregroundPairingVersion:FOREGROUND_PAIRING_VERSION,componentAppearanceContractVersions:COMPONENT_APPEARANCE_CONTRACT_VERSIONS,componentGeometryContractVersions:COMPONENT_GEOMETRY_CONTRACT_VERSIONS,config,materialization:tokenMaterializationReport(theme,config),foundations:foundations.map(token=>token.kind==="opacity"?{...token,$type:"number"as const}:token),colors,colorRoles,opacity:config.opacity.map(token=>({...token,$type:"number"as const})),typography,theme:theme.map(themeRow),components,themeGeometry,componentRecipes:includeRecipes?componentRecipes:[],recipes,issues:[...referenceWarnings(config.colors,appearance.id),...validateCompositions(config,components,theme),...validateArchitecture(config,theme,components,foundations,alpha,resolved),...contrastIssues(contrast),...(config.migrationIssues??[])]};
 // Validate semantic paths independently of the opaque asset payload and its binding keys.
 const editable=canonicalExportConfig(config);
 const semantic={...editable,authoredTokens:undefined,documentVariables:undefined,assets:undefined,assetFiles:undefined,themes:{...editable.themes,gradients:undefined,surfaceMaterials:undefined}};
 semantic.axes={...editable.axes!,appearance:Object.fromEntries(Object.entries(editable.axes!.appearance).map(([id,mode])=>[id,{...mode,backgroundLayers:undefined}]))};
 assertCanonicalTokenGraph({...document,config:semantic,issues:undefined});
 if(hasRetiredNamespace({...document,config:semantic}))throw new Error("Retired layout namespace is migration input only; review unresolved migration mappings before exporting.");
 const includeAxis=config.settings?.includeSemanticAxis!==false;
 const source={...serializeTokenGraph({...document,config:undefined},includeAxis),config:editable};
 captureDecisions(source,config,appearance.colorMode,appearance.id,activeAliases,base,theme,id=>materializer.resolveOpacityRatio(id));
 if(!includeContrast)return [source] as const;
 // Generated high-contrast appearances use only the solid colors certified below.
 const id=appearanceContext.id+'-contrast';
 if(Object.hasOwn(axes.appearance,id))throw new Error(`Contrast export would overwrite appearance "${id}".`);
 const variant=contrastAppearance({theme,colors:resolved,foundations,opacity:config.opacity},document.contrastRegistry,appearance.colorMode);
 const context={
  ...appearanceContext,id,label:appearance.label+' · Contrast',
  sourceAppearance:appearanceContext.id,minimumContrast:CONTRAST_MINIMUM,checks:checkCounts(variant.checks),
 };
 const values=serializeTokenGraph({theme:variant.theme.map(themeRow),contrast:variant.checks},includeAxis);
 return [source,{...source,appearanceContext:context,...values}] as const;
}

/** Generate each source once. Export-only appearances never enter editable axes or presets. */
export function exportAppearances(config:ThemeBuilderConfig,options:AppearanceExportOptions={},order:'authored'|'sorted'='authored'){
 const axes=normalizeThemeAppearances(config.axes??createThemeAxes(config.components.dimensions,config.foundations.profile));
 if(config.themeDefinition?.meta||config.themeDefinition?.recipes||config.themeDefinition?.modes?.dark?.meta||config.themeDefinition?.modes?.light?.meta)config=themeInputs(config)
 const selectedId=axes.selection.appearance||(axes.customThemes&&options.appearanceIds?.[0])
 if(!selectedId&&axes.customThemes)throw Error('Select a theme appearance before building')
 const current=axes.appearance[selectedId||''];
 if(!current||!Object.hasOwn(axes.appearance,selectedId||''))throw new Error(`Unknown appearance context ${axes.selection.appearance}`);
 const requested=options.appearanceIds;
 if(requested!==undefined&&(!Array.isArray(requested)||!requested.length||requested.some(id=>typeof id!=='string'||!Object.hasOwn(axes.appearance,id))))throw new Error('Select at least one valid theme for export.');
 // Filter outputs only. Inherited appearances still need their unselected parent for resolution.
 const ids=Object.keys(axes.appearance).filter(id=>requested?requested.includes(id):axes.customThemes?authoredTheme(axes,id)===authoredTheme(axes,current.id):true);
 const preferred=ids.includes(current.id)?current.id:ids.find(id=>axes.appearance[id].colorMode===current.colorMode)??ids[0];
 if(order==='sorted')ids.sort();
 const documents=new Map<string,ReturnType<typeof appearanceDocuments>[number]>();
 const schemas=new Map<string,SemanticField[]>()
 for(const appearance of config.themes.revision?[...ids,...Object.keys(axes.appearance).filter(id=>!ids.includes(id)&&!authoredTheme(axes,id)&&ids.some(key=>!authoredTheme(axes,key)))]:ids){
  const selected=themeSource({...config,axes:{...axes,selection:{...axes.selection,appearance}}},appearance,true);
  const included=ids.includes(appearance)
  for(const document of appearanceDocuments(selected,included&&!!options.contrast,included&&options.includeRecipes,options.recipeCatalog)){
   if(config.themes.revision)schemas.set(document.appearanceContext.id,semanticFields(document,selected,appearance))
   if(included)documents.set(document.appearanceContext.id,document)
  }
 }
 if(config.themes.revision){
  requireParity(validateThemeParity(schemas,axes.customThemes?preferred:undefined))
 }
 return {documents,selected:documents.get(preferred)!,selection:axes.selection};
}

export function exportTokenDocument(config:ThemeBuilderConfig,options:AppearanceExportOptions={}):string{
 const {documents,selected:document,selection}=exportAppearances(config,options);
 const appearanceVariants=Object.fromEntries([...documents].map(([id,selected])=>{
  const errors=selected.issues.filter(issue=>issue.severity==="error");
  if(errors.length)throw new Error(errors.map(issue=>`${formatTokenPath(issue.path)}: ${issue.message}`).join("\n"));
  return [id,{context:selected.appearanceContext,...(config.colors.light || config.colors.dark ? {colorRoles:selected.colorRoles} : {}),backgroundLayers:selected.config.axes?.appearance[id]?.backgroundLayers,backgroundEffects:selected.backgroundEffects,theme:selected.theme.map(token=>({id:token.id,value:token[selected.appearanceContext.colorMode]}))}];
 }));
 // Keep the editable project intact even when the exported default is a different theme.
 const editable=config.axes?.customThemes?canonicalExportConfig(config):{...document.config,axes:{...document.config.axes!,selection}};
 if(config.authoredTokens){
  const review=reviewAuthored(config,config.authoredTokens)
  if(review.diagnostics.length)throw Error(review.diagnostics.join('\n'))
 }
 const output={...document,config:editable,appearanceVariants};
 assertFiniteData(output);return JSON.stringify(output,null,2);
}
export function exportComponentRecipes(config:ThemeBuilderConfig,catalog?:AppearanceExportOptions["recipeCatalog"]):string{
 const document=generateTokenDocument(config,true,catalog),errors=document.issues.filter(issue=>issue.severity==="error");
 if(errors.length)throw new Error(errors.map(issue=>`${formatTokenPath(issue.path)}: ${issue.message}`).join("\n"));
 const backgrounds=backgroundCollection(config,Object.fromEntries(Object.entries(config.axes?.appearance??{}).map(([id,mode])=>[id,mode.backgroundLayers])));
 const materials=projectMaterials(config);
 const recipes:ComponentRecipeDocument={shapes:shapeManifest(config),recipeOverrides:config.components.recipeOverrides,...(materials?{surfaceMaterials:materialDocument(materials)}:{}),backgrounds,schemaVersion:COMPONENT_RECIPE_EXPORT_VERSION,semanticCoreVersion:document.semanticCoreVersion,recipes:document.componentRecipes};
 return JSON.stringify(recipes,null,2);
}
export function importTokenDocument(raw:string,options:Parameters<typeof normalizeConfig>[1]={}):ThemeBuilderConfig{
 const parsed=parseTokenJson(raw);
 const object=(value:unknown):value is Record<string,unknown>=>!!value&&typeof value==="object"&&!Array.isArray(value);
 if(!object(parsed))throw new Error("Expected an Alma token document or DTCG system with editable configuration.");
 let candidate:unknown=parsed.config;
 if(object(parsed.sets)&&object(parsed.sets.system)&&object(parsed.sets.system.$extensions)){
  const metadata=parsed.sets.system.$extensions["org.alma.theme-builder"];
  if(object(metadata)){
   if(metadata.exportVersion!=="1.0.0")throw new Error("Unsupported Alma system export version.");
   candidate=metadata.config;
  }
 }
 if(!object(candidate)||!object(candidate.platform)||!object(candidate.foundations)||!object(candidate.themes))throw new Error("Token document configuration is invalid.");
 assertCurrentCore(candidate);
 const config=normalizeConfig(candidate as unknown as ThemeBuilderConfig,options)
 if(config.authoredTokens){
  const {diagnostics}=reviewAuthored(config,config.authoredTokens)
  if(diagnostics.length)throw Error(diagnostics.join('\n'))
 }
 if(config.axes?.customThemes&&!config.axes.selection.appearance)return config
 const document=generateTokenDocument(config),errors=document.issues.filter(issue=>issue.severity==="error");if(errors.length)throw new Error(errors.map(issue=>`${formatTokenPath(issue.path)}: ${issue.message}`).join("\n"));return config;
}

/** CSS custom-property references preserve composition relationships, including in SCSS. */
export function exportTokenStylesheet(config:ThemeBuilderConfig,appearance:AppearanceModeId="light",format:"css"|"scss"="css",prefix=dsPrefix,options:AppearanceExportOptions={}):string{
 const axes=normalizeThemeAppearances(config.axes??createThemeAxes(config.components.dimensions,config.foundations.profile));
 return exportRegistryCss({...config,axes:{...axes,selection:{...axes.selection,appearance}}},{prefix,...options},format);
}
export function exportTokenTypeScript(config:ThemeBuilderConfig,appearance:AppearanceModeId="light",prefix=dsPrefix,options:AppearanceExportOptions={}):string{
 const axes=normalizeThemeAppearances(config.axes??createThemeAxes(config.components.dimensions,config.foundations.profile));
 return exportRegistryTypeScript({...config,axes:{...axes,selection:{...axes.selection,appearance}}},{prefix,...options});
}
/** Consumer documentation and inspector use the same generated recipe/alias graph. */
export function compositionDocumentation(config:ThemeBuilderConfig):string{
 const document=generateTokenDocument(config),lines=["# Default compositions","", "Recipes select semantic responsibilities and shared View calibration.",""];
 for(const recipe of document.recipes){lines.push(`## ${recipe.owner}`,"",`Presentation: ${formatTokenPath(recipe.mapping.surface)}`,"","| Property | Alias |","| --- | --- |");for(const token of document.themeGeometry.filter(token=>token.id.startsWith(`theme/default/composed/${recipe.owner}/`)))lines.push(`| ${token.id.slice(`theme/default/composed/${recipe.owner}/`.length)} | ${formatTokenPath(token.reference)} |`);for(const token of document.theme.filter(token=>token.id.startsWith(`theme/default/composed/${recipe.owner}/`)))lines.push(`| ${token.id.slice(`theme/default/composed/${recipe.owner}/`.length)} | ${formatTokenPath(token.light.colorRef)} |`);lines.push("")}
 lines.push("# Component recipes", "", "Declared consumer recipes and their materialization settings.", "");
 for(const recipe of document.componentRecipes){
  lines.push(`## ${recipe.id}`, "", `Geometry: ${recipe.geometry.map(formatTokenPath).join(", ")}`, `Appearance: ${recipe.appearance.map(formatTokenPath).join(", ")}`);
  if(recipe.typography)lines.push(`Typography: ${formatTokenPath(recipe.typography)}`);
  if(recipe.contract)lines.push(`Materialization: ${recipe.contract.materialization}`);
  lines.push(`Anatomy: ${recipe.anatomy.join(", ")}`, ...recipe.behavior, "");
 }
 return lines.join("\n");
}
import {themeSource,authoredTheme} from './themeSource'
