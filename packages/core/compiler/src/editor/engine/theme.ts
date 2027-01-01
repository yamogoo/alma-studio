import {themeInputs} from '../themeInputs'
import {validatePresetChoices,withDeclaredColors} from '../selectionSources'
import {referenceWarnings} from '../referenceColors'
import {withAppearanceBindings} from '../themeAxes'
import {compilationSource, platformEnabled} from '../platformScope'
import {withoutPreset} from '../consumerScope'
import {effectCollection} from '../metaEffects'
import {semanticFields,validateThemeOverrides,validateThemeParity,type SemanticField} from '../themeParity'
import {sourceAppearance} from '../gradientRegistry'
import {validateBackgrounds} from '../backgroundLayers'
import {validateRecipeRules} from '../recipeValidation'
import {componentRecipeRecords} from '../componentRecipes'
import {backgroundEffectTokens} from '../backgroundEffects'
import {resolvedPlatform} from '../platformContext'
import {activeControlAliases,extensionInputs} from '../recipeBindings';
import {resolveStates} from '../projectInteraction';
import {semanticAxes} from '../../semanticPath';
import { planContrastResets } from '../validationOverrides';
import { defaultCardGeometry } from '../cardGeometry';
import {
  compositionRecipes,
  defaultCompositionConfig,
  compositionGeometry,
  validateCompositions,
} from '../composition';
import { checkPaintContrast } from '../backgroundLayers';
import { applyBackgroundAppearance } from '../backgroundEffects';
import {
  resolveAppearanceContrast,
  evaluateContrast,
  contrastIssues,
  getStrictContrastMode,
  contrastLevelFor,
} from '../contrast';
import {
  appearancePath,
  generateComponentContracts,
  generateConcreteTheme,
  validateArchitecture,
} from '../tokenArchitecture';
import { type AppearanceMode, densityContractTokens, resolveThemeAxes } from '../themeAxes';
import {
  validateShapeHierarchy,
  applyAlmaBorderRelationships,
  canonicalThemeAliases,
  additionalThemeAliases,
  generateAlphaColors,
  generateColorRoles,
  generateColors,
  generateFoundations,
  generateThemeContract,
  generateTypography,
  resolveBrandThemes,
  resolveTheme,
  validate,
  validateColorIntegrity,
  validatePaletteReferences,
  validateTokenGraph,
  type ThemeBuilderConfig,
} from '../domain';

export function buildTheme(config: ThemeBuilderConfig, previewAppearance: string,
  observe?: (appearance: string, checks: import('../contrast').ContrastResult[]) => void, catalog?:import('../recipeCatalog').RecipeCatalog) {
  config=themeSource(themeInputs(config),previewAppearance,false)
  if (!platformEnabled(config)) config = JSON.parse(JSON.stringify(compilationSource(config)))
  if (!config.axes || !Object.hasOwn(config.axes.appearance, previewAppearance)) {
    throw new Error('Unknown preview appearance.');
  }
  if(config.themes.revision)validateBackgrounds(config)
 const inputs=extensionInputs(config)
  const strictMode = getStrictContrastMode(config.themes);
  const contrastLevel = contrastLevelFor(strictMode);
  const { strictContrastTarget, contrast: contrastConfig } = config.themes;
  const strictPolicy = strictMode === 'off' ? false : strictMode;
  const foundations = generateFoundations(config.foundations);
  const colors = generateColors(config.colors,previewAppearance);
  const paletteFor=(mode:AppearanceMode)=>!config.colors.referenceScales||mode.id===previewAppearance?colors:generateColors(config.colors,mode.id)
  const byMode = new Map<string, ReturnType<typeof generateColorRoles>>();
  function colorsFor(appearance: AppearanceMode) {
    const key = config.colors[appearance.colorMode]?.roles ? appearance.colorMode : 'default';
    if (!byMode.has(key)) byMode.set(key, generateColorRoles(config.colors, colors, appearance.colorMode));
    return byMode.get(key)!;
  }
  const colorRoles = colorsFor(config.axes.appearance[previewAppearance]);
  const resolvedColors = [...colors, ...colorRoles];
  const semanticSource = (() => {
    const { settings: _settings, documentVariables: _documentVariables, ...semanticConfig } = config;
    const derived = structuredClone(semanticConfig) as ThemeBuilderConfig;
    if(!withoutPreset(derived)){
      derived.themes.aliases = canonicalThemeAliases(derived.themes.aliases);
      applyAlmaBorderRelationships(derived);
    }
    return derived;
  })();
  const effectiveAliases = [...semanticSource.themes.aliases,...additionalThemeAliases(semanticSource)]
  function resolveAxes(appearance: string) {
    const axes = config.axes!;
    return resolveThemeAxes(
      config,
      { ...axes, selection: { ...axes.selection, appearance } },
      withDeclaredColors(config,appearance,axes.appearance[appearance]?.modules||axes.appearance[appearance]?.sections
        ? [...semanticSource.themes.aliases,...additionalThemeAliases(semanticSource,appearance)]
        : effectiveAliases),
    );
  }
  const axisResolution = resolveAxes(previewAppearance);
  const typography = generateTypography(axisResolution.typography);
  function generateTheme(
    aliases: ReturnType<typeof resolveAxes>['aliases'],
    palette = resolvedColors,
    strict: typeof strictPolicy = strictPolicy,
    id = previewAppearance,
  ) {
    const source=withAppearanceBindings(config,id)
    const effective=source===config?inputs:extensionInputs(source)
    const defaultTheme = resolveTheme(
      activeControlAliases(config,aliases),
      palette,
      effective.statePattern,
      effective.stateOverrides,
      effective.states,
      effective.transparency,
      config.foundations.alphaSteps,
      config.platform.controlsBorderContrast,
      effective.stateApplications,
      config.opacity,
      {
        strict,
        strictContrastTarget,
        contrast: contrastConfig,
        foundations,
        baseColors: effective.surfaceBases,
        surfaceModel: effective.surfaceModel, inverseNames:effective.inverseNames,revision: source.themes.revision,
      },
    );
    return [
      ...defaultTheme,
      ...resolveBrandThemes(
        config.products,
        palette,
        defaultTheme,
        config.foundations.alphaSteps,
        config.opacity,
      ),
    ];
  }
  const theme = generateTheme(axisResolution.aliases);
  function resolveAppearance(
    source: ReturnType<typeof generateTheme>,
    appearance: AppearanceMode,
    strict: typeof strictPolicy = strictPolicy,
  ) {
    const resolvedColors = [...paletteFor(appearance), ...colorsFor(appearance)];
    return resolveAppearanceContrast(
      {
        theme: applyBackgroundAppearance(
          generateConcreteTheme(config, source, resolvedColors, appearance.id),
          sourceAppearance(config,appearance),
          foundations,
          resolvedColors,
          config.opacity,
          config.themes.revision,
        ),
        colors: resolvedColors,
        foundations,
        opacity: config.opacity,
      },
      { strict, strictContrastTarget, contrast: contrastConfig },
      withAppearanceBindings(config,appearance.id),
    );
  }
  const canonicalTheme = resolveAppearance(theme, config.axes!.appearance[previewAppearance]!);
  validatePresetChoices(config,previewAppearance,canonicalTheme)
  const alphaColors = generateAlphaColors(
    theme,
    resolvedColors,
    config.colors.sources,
    config.foundations.alphaSteps,
    colors,
  );
  const contract = densityContractTokens(generateThemeContract(config), axisResolution.dimensions);
  const components = generateComponentContracts(config, contract);
  const themeGeometry = compositionGeometry(config);
  const platform = axisResolution.platform;
  const strictPolicyBaseline =
    strictPolicy === false
      ? canonicalTheme
      : resolveAppearance(
          generateTheme(axisResolution.aliases, resolvedColors, false),
          config.axes.appearance[axisResolution.context.appearance]!,
          false,
        );
  function checkContrast(source: ReturnType<typeof resolveAppearance>, mode: AppearanceMode) {
    const resolvedColors = [...paletteFor(mode), ...colorsFor(mode)];
    const patches=config.components.recipeOverrides?.appearances[mode.id]
    const effects=backgroundEffectTokens(mode,config.themes.revision)
    const recipeContrast=patches?validateRecipeRules(config,mode.id,
      componentRecipeRecords(config,components,source,themeGeometry,typography,foundations,effects,catalog),
      new Set([...source.map(appearancePath),...components.map(t=>t.id),...themeGeometry.map(t=>t.id),...foundations.map(t=>t.name),...effects.map(t=>t.id)]),{components,foundations,typography:mode.id===previewAppearance?typography:generateTypography(resolveAxes(mode.id).typography)}):contrastConfig
    const checks=checkPaintContrast(evaluateContrast(
      { theme: source, colors: resolvedColors, foundations, opacity: config.opacity, coreVersion:config.themes.revision?.version, validator:config.themes.validator },
      recipeContrast,
      contrastLevel, Boolean(observe),
    ), sourceAppearance(config,mode));
    const project=config.settings?.interaction;
    if(!project||project.output==='Legacy')return checks;
    const allowed=new Set(resolveStates(project,'Surface',config.themes.states).shared);
    return checks.filter(pair=>[pair.foreground,pair.background].every(path=>{
      const state=semanticAxes(path).state;
      return !state||allowed.has(state);
    }));
  }
  const contrast = checkContrast(canonicalTheme, config.axes.appearance[previewAppearance]!);
  // Each appearance owns just one mode. The opposite mode in its graph does
  // not include the other appearance's overrides or background effects.
  const schemas=new Map<string,SemanticField[]>()
  function collectValidationErrors() {
    const keyFor = (aliases: typeof axisResolution.aliases, mode: AppearanceMode) =>
      JSON.stringify([aliases,config.colors.referenceScales&&mode.id, config.colors[mode.colorMode]?.roles,mode.opacityOverrides,config.themes.revision?.appearanceBindings?.[mode.id]]);
    const sources = new Map([[keyFor(axisResolution.aliases, config.axes!.appearance[previewAppearance]), theme]]);
    return Object.values(config.axes!.appearance).flatMap((appearance) => {
      let tokens = canonicalTheme,
        checks = contrast;
      if (appearance.id !== previewAppearance) {
        const { aliases } = resolveAxes(appearance.id),
          key = keyFor(aliases, appearance);
        let source = sources.get(key);
        if (!source) {
          source = generateTheme(aliases, [...paletteFor(appearance), ...colorsFor(appearance)],strictPolicy,appearance.id);
          sources.set(key, source);
        }
        tokens = resolveAppearance(source, appearance);
        validatePresetChoices(config,appearance.id,tokens)
        checks = checkContrast(tokens, appearance);
      }
      if(config.themes.revision)schemas.set(appearance.id,semanticFields({
        theme:tokens.map(t=>({id:appearancePath(t)})),colorRoles:colorsFor(appearance),
        components,themeGeometry,opacity:config.opacity,
        typography:appearance.id===previewAppearance?typography:generateTypography(resolveAxes(appearance.id).typography),
        effects:effectCollection(config,colorsFor(appearance)),backgroundEffects:backgroundEffectTokens(appearance,config.themes.revision)
      },config,appearance.id))
      observe?.(appearance.id,checks.filter(check=>check.mode===appearance.colorMode))
      const problems = checks.filter(
        (check) =>
          check.mode === appearance.colorMode && (check.status === 'fail' || check.status === 'unchecked'),
      );
      if (!problems.length) return [];
      const overrides = new Set(
        tokens.filter((token) => token[`${appearance.colorMode}Origin`] === 'user').map(appearancePath),
      );
      const overridden = (path: string) =>
        overrides.has(path) || Boolean(config.themes.transparency.overrides[path]?.[appearance.colorMode]);
      return problems.map((check) => ({
        ...check,
        appearance: appearance.id,
        overrides: { foreground: overridden(check.foreground), background: overridden(check.background) },
      }));
    });
  }
  const validationErrors = collectValidationErrors();
  const generated = {
    foundations,
    typography,
    colors,
    colorRoles,
    theme,
    canonicalTheme,
    themeGeometry,
    components,
    opacity: config.opacity,
    contract,
    platform,
    context: config.platform.context ? {...axisResolution.context,platformContext:resolvedPlatform(config,components,foundations)} : axisResolution.context,
  };
  const issues = [
    referenceWarnings(config.colors,previewAppearance),
    ...(config.themes.revision?[...validateThemeOverrides(config,effectiveAliases),...validateThemeParity(schemas,config.axes.customThemes?previewAppearance:undefined)]:[]),
    validateCompositions(config, components, canonicalTheme),
    validate(config, generated),
    validateColorIntegrity(config, generated),
    validateTokenGraph(config, { ...generated, alphaColors }),
    validatePaletteReferences(config, generated),
    contrastIssues(contrast),
    validateArchitecture(config, canonicalTheme, components, foundations, alphaColors, resolvedColors),
    config.migrationIssues ?? [],
  ].flat();
  return {
    defaults: {
      card: defaultCardGeometry(config),
      composition: defaultCompositionConfig(config),
      recipes: compositionRecipes(config),
    },
    shapeWarnings: validateShapeHierarchy(
      {
        ...config,
        components: { ...config.components, dimensions: config.axes.density[config.axes.selection.density] },
      },
      foundations,
    ),
    generated,
    issues,
    contrast,
    validationErrors,
    resetCount: planContrastResets(config, validationErrors).tokenCount,
    strictPolicyBaseline,
    typographyBaseline: generateTypography({ ...axisResolution.typography, calibration: {} }),
  };
}
import {themeSource} from '../themeSource'
