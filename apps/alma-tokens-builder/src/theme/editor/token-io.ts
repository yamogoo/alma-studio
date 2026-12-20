import {parseTokenJson} from "./import-safety";
import {exportRegistryCss} from "./dtcg/css";
import {exportRegistryTypeScript} from "./dtcg/typescript";
import {dsPrefix} from '@alma-tokens/tokens/prefix';
import {componentRecipeRecords,COMPONENT_RECIPE_EXPORT_VERSION,type ComponentRecipeDocument} from "./component-recipes";
import {canonicalExportConfig} from "./layout-migration";
import {hasRetiredNamespace} from "../layout-migration";
import {compositionGeometry,compositionRecipes,effectiveComposition,validateCompositions} from "./composition";
import {serializeTokenGraph,assertCanonicalTokenGraph} from "../semantic-path";
import {createColorMaterializer,assertFiniteData} from "../color-materialization";
import {resolveSemanticForegrounds,deriveContrastAppearance,FOREGROUND_PAIRING_VERSION,evaluateContrast,contrastRegistry,contrastIssues,getStrictContrastMode,contrastLevelFor} from "./contrast";
import {allThemeAliases,generateAlphaColors,generateColorRoles,generateColors,generateFoundations,generateThemeContract,generateTypography,resolveBrandThemes,resolveTheme,type ThemeBuilderConfig} from "./domain";
import {appearancePath,generateComponentContracts,generateConcreteTheme,SEMANTIC_CORE_VERSION,COMPONENT_APPEARANCE_CONTRACT_VERSIONS,COMPONENT_GEOMETRY_CONTRACT_VERSIONS,validateArchitecture,tokenMaterializationReport} from "./token-architecture";
import {normalizeConfig} from "./store";
import {createThemeAxes,densityContractTokens,resolveThemeAxes,withContrastAppearances,contrastSourceMode,type AppearanceModeId} from "./theme-axes";

/** Adapter-neutral export. Compositions and aliases remain references in JSON. */
export function generateTokenDocument(config:ThemeBuilderConfig){
 const axes=withContrastAppearances(config.axes??createThemeAxes(config.components.dimensions));
 config={...config,axes};
 const strictMode=getStrictContrastMode(config.themes),strict=strictMode==='off'?false:strictMode;
 const foundations=generateFoundations(config.foundations),colors=generateColors(config.colors),colorRoles=generateColorRoles(config.colors,colors),resolved=[...colors,...colorRoles],axis=resolveThemeAxes(config,axes,allThemeAliases({...config,products:[]}));
 const contrastSource=contrastSourceMode(axis.context.appearance),appearance=axes.appearance[axis.context.appearance]!,level=contrastSource?'AAA':contrastLevelFor(strictMode);
 const base=resolveTheme(axis.aliases,resolved,config.themes.statePattern,config.themes.stateOverrides,config.themes.states,config.themes.transparency,config.foundations.alphaSteps,config.platform.controlsBorderContrast,config.themes.stateApplications,config.opacity,{strict,contrast:config.themes.contrast,foundations,baseColors:config.themes.surfaceBases,surfaceModel:config.themes.surfaceModel}),brands=resolveBrandThemes(config.products,resolved,base,config.foundations.alphaSteps,config.opacity),sourceTheme=resolveSemanticForegrounds({theme:generateConcreteTheme(config,[...base,...brands],resolved),colors:resolved,foundations,opacity:config.opacity},{strict,contrast:config.themes.contrast,automatic:false}),theme=contrastSource?deriveContrastAppearance({theme:sourceTheme,colors:resolved,foundations,opacity:config.opacity},contrastSource,config.themes.contrast):sourceTheme,contract=densityContractTokens(generateThemeContract(config),axis.dimensions),components=generateComponentContracts(config,contract),alpha=generateAlphaColors([...base,...brands],resolved);
 const materializer=createColorMaterializer(theme.map(token=>({...token,id:appearancePath(token)})),resolved,foundations,config.opacity);
 for(const token of theme)for(const mode of ["light","dark"]as const)materializer.resolve(appearancePath(token),mode);
 assertFiniteData(config,"config");assertFiniteData(foundations,"foundations");
 const contrast=evaluateContrast({theme,colors:resolved,foundations,opacity:config.opacity},config.themes.contrast,level).filter(result=>!contrastSource||result.mode===contrastSource),typography=generateTypography(axis.typography),themeGeometry=compositionGeometry(config);
 const contextChecks=contrast.filter(result=>result.mode===appearance.colorMode);
 const appearanceContext={id:axis.context.appearance,label:appearance.label,colorMode:appearance.colorMode,contrastLevel:level,...contrastSource?{derivedFrom:contrastSource}:{},checks:{pass:contextChecks.filter(result=>result.status==='pass').length,fail:contextChecks.filter(result=>result.status==='fail').length,unchecked:contextChecks.filter(result=>result.status==='unchecked').length,exempt:contextChecks.filter(result=>result.status==='exempt').length}};
 const document={appearanceContext,contrast,contrastRegistry:contrastRegistry(theme,config.themes.contrast),semanticCoreVersion:SEMANTIC_CORE_VERSION,foregroundPairingVersion:FOREGROUND_PAIRING_VERSION,componentAppearanceContractVersions:COMPONENT_APPEARANCE_CONTRACT_VERSIONS,componentGeometryContractVersions:COMPONENT_GEOMETRY_CONTRACT_VERSIONS,config,materialization:tokenMaterializationReport(theme,config),foundations:foundations.map(token=>token.kind==="opacity"?{...token,$type:"number"as const}:token),colors,colorRoles,opacity:config.opacity.map(token=>({...token,$type:"number"as const})),typography,theme:theme.map(token=>({id:appearancePath(token),...(token.prominenceDerivation?{prominenceDerivation:token.prominenceDerivation}:{}),...(contrastSource&&token[`${contrastSource}A11yAdjusted`]?{contrastAdjusted:true}:{}),light:token.lightColorValue??{colorRef:token.light,opacityRef:token.lightOpacityRef??token.lightAlphaRef},dark:token.darkColorValue??{colorRef:token.dark,opacityRef:token.darkOpacityRef??token.darkAlphaRef}})),components,themeGeometry,componentRecipes:componentRecipeRecords(config,components,theme,themeGeometry,typography),recipes:compositionRecipes(config).map(recipe=>({...recipe,mapping:effectiveComposition(config,recipe.owner)})),issues:[...validateCompositions(config,components,theme),...validateArchitecture(config,theme,components,foundations,alpha,resolved),...contrastIssues(contrast),...(config.migrationIssues??[])]};
 assertCanonicalTokenGraph({...document,config:{...canonicalExportConfig(config),documentVariables:undefined},issues:undefined});
 if(hasRetiredNamespace({...document,config:{...canonicalExportConfig(config),documentVariables:undefined}}))throw new Error("Retired layout namespace is migration input only; review unresolved migration mappings before exporting.");
 return {...serializeTokenGraph({...document,config:undefined},config.settings?.includeSemanticAxis!==false),config:canonicalExportConfig(config)};
}
export function exportTokenDocument(config:ThemeBuilderConfig):string{
 const document=generateTokenDocument(config),axes=withContrastAppearances(config.axes??createThemeAxes(config.components.dimensions));
 const appearanceVariants=Object.fromEntries(Object.keys(axes.appearance).map(id=>{
  const selected=id===document.appearanceContext.id?document:generateTokenDocument({...config,axes:{...axes,selection:{...axes.selection,appearance:id}}});
  const errors=selected.issues.filter(issue=>issue.severity==="error");
  if(errors.length)throw new Error(errors.map(issue=>`${issue.path}: ${issue.message}`).join("\n"));
  return [id,{context:selected.appearanceContext,theme:selected.theme.map(token=>({id:token.id,...token.contrastAdjusted?{contrastAdjusted:true}:{},value:token[selected.appearanceContext.colorMode]}))}];
 }));
 const output={...document,appearanceVariants};assertFiniteData(output);return JSON.stringify(output,null,2);
}
export function exportComponentRecipes(config:ThemeBuilderConfig):string{
 const document=generateTokenDocument(config),errors=document.issues.filter(issue=>issue.severity==="error");
 if(errors.length)throw new Error(errors.map(issue=>`${issue.path}: ${issue.message}`).join("\n"));
 const recipes:ComponentRecipeDocument={schemaVersion:COMPONENT_RECIPE_EXPORT_VERSION,semanticCoreVersion:document.semanticCoreVersion,recipes:document.componentRecipes};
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
 const config=normalizeConfig(candidate as unknown as ThemeBuilderConfig,options),document=generateTokenDocument(config),errors=document.issues.filter(issue=>issue.severity==="error");if(errors.length)throw new Error(errors.map(issue=>`${issue.path}: ${issue.message}`).join("\n"));return config;
}

/** CSS custom-property references preserve composition relationships, including in SCSS. */
export function exportTokenStylesheet(config:ThemeBuilderConfig,appearance:AppearanceModeId="light",format:"css"|"scss"="css",prefix=dsPrefix):string{
 const axes=withContrastAppearances(config.axes??createThemeAxes(config.components.dimensions));
 const css=exportRegistryCss({...config,axes:{...axes,selection:{...axes.selection,appearance}}},{prefix});
 if(format==="scss"&&css.includes("#{"))throw new Error("SCSS export contains unsafe interpolation syntax.");
 return format==="scss"?`// Alma generated token aliases; compatible with SCSS and CSS.\n${css}`:css;
}
export function exportTokenTypeScript(config:ThemeBuilderConfig,appearance:AppearanceModeId="light",prefix=dsPrefix):string{
 const axes=withContrastAppearances(config.axes??createThemeAxes(config.components.dimensions));
 return exportRegistryTypeScript({...config,axes:{...axes,selection:{...axes.selection,appearance}}},{prefix});
}
/** Consumer documentation and inspector use the same generated recipe/alias graph. */
export function compositionDocumentation(config:ThemeBuilderConfig):string{
 const document=generateTokenDocument(config),lines=["# Default compositions","", "Recipes select semantic responsibilities and shared View calibration.",""];
 for(const recipe of document.recipes){lines.push(`## ${recipe.owner}`,"",`Presentation: ${recipe.mapping.surface}`,"","| Property | Alias |","| --- | --- |");for(const token of document.themeGeometry.filter(token=>token.id.startsWith(`theme/default/composed/${recipe.owner}/`)))lines.push(`| ${token.id.slice(`theme/default/composed/${recipe.owner}/`.length)} | ${token.reference} |`);for(const token of document.theme.filter(token=>token.id.startsWith(`theme/default/composed/${recipe.owner}/`)))lines.push(`| ${token.id.slice(`theme/default/composed/${recipe.owner}/`.length)} | ${token.light.colorRef} |`);lines.push("")}
 lines.push("# Component recipes", "", "Declared consumer recipes and their materialization settings.", "");
 for(const recipe of document.componentRecipes){
  lines.push(`## ${recipe.id}`, "", `Geometry: ${recipe.geometry.join(", ")}`, `Appearance: ${recipe.appearance.join(", ")}`);
  if(recipe.typography)lines.push(`Typography: ${recipe.typography}`);
  if(recipe.contract)lines.push(`Materialization: ${recipe.contract.materialization}`);
  lines.push(`Anatomy: ${recipe.anatomy.join(", ")}`, ...recipe.behavior, "");
 }
 return lines.join("\n");
}
