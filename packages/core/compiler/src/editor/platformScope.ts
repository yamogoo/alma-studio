import {assertCurrentCore} from '@alma-tokens/tokens/recipe-facets'
import type {ThemeBuilderConfig} from './domain'

export function platformEnabled(config: ThemeBuilderConfig) {
  const {enabled} = config.platform
  if (enabled === undefined) return true
  assertCurrentCore(config)
  if (typeof enabled !== 'boolean') throw Error('Invalid Platform enablement')
  return enabled
}

/** Project the compiler inputs before cloning or validating a reactive draft.
 * Profile, carrier, targets, saved links and presets remain in the editor only.
 * Color relationships and the theme adapter are independent of device guidance. */
export function compilationSource(config: ThemeBuilderConfig) {
  if (platformEnabled(config)) return config
  const {axes, platform, settings} = config
  if (!axes) throw Error('Standalone Geometry requires authored density and appearance axes')
  const {adapter, controlsBorderContrast, cardContrast, cardBorderContrast, layoutBorderContrast} = platform
  const {density, appearance} = axes.selection
  return {
    ...config,
    platformRecovery: undefined,
    platform: {enabled:false, adapter, controlsBorderContrast, cardContrast, cardBorderContrast, layoutBorderContrast},
    axes: {
      appearance:axes.appearance, density:axes.density, selection:{appearance,density}, presets:[],
      ...(axes.customThemes!==undefined?{customThemes:axes.customThemes}:{}),
    },
    settings: settings && {
      persistLocalConfig:settings.persistLocalConfig,
      syncStyles:settings.syncStyles,
      includeSemanticAxis:settings.includeSemanticAxis,
    },
  }
}
