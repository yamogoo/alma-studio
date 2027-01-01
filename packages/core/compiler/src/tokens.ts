import {tokenInputs} from './editor/consumerScope'
import type {ThemeBuilderConfig} from './editor/domain'
import {readRegistry} from './editor/dtcg/registry'
import type {AppearanceExportOptions} from './editor/tokenIo'

export type {ThemeBuilderConfig}
export {exportCoreTokens,stageCoreTokens} from './editor/coreTransfer'
export {registryStylesheet} from './editor/dtcg/css'
export {registryTypeScript} from './editor/dtcg/typescript'
export {prepareRegistry, resolvePackage, buildPackage, exportDiagnostics} from './editor/dtcg/package'

/** Resolve the same authored Core with or without optional consumers. */
export function tokenRegistry(
  config: ThemeBuilderConfig,
  colorSpace: Parameters<typeof readRegistry>[1] = 'oklch',
  options: Omit<AppearanceExportOptions, 'includeRecipes'|'recipeCatalog'> = {},
) {
  return readRegistry(tokenInputs(config), colorSpace, {...options, includeRecipes: false,recipeCatalog:undefined})
}

export {resolveAuthored,makeAuthoredToken,editAuthored} from './editor/dtcg/authored'
export {compileAuthoredWeb,withWebProfile,webProfile} from './editor/dtcg/transformations'
export {setCalculationPattern} from './editor/dtcg/patterns'
export {exportAuthored,readAuthoredDocument} from './editor/dtcg/authoredExport'
