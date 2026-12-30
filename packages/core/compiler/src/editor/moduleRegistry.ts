import type {ConfigurationPatch} from './configuration'
import {defineConfig as configure,moduleSettings,moduleRegistry,resolveModules} from '@alma-tokens/core-tokens/scale-contract'
export {moduleIds,moduleRegistry,moduleSettings,resolveModules,type ModuleContract,type ModuleId,type ModuleSettings,type HostModules} from '@alma-tokens/core-tokens/scale-contract'
export {modulePlatform} from './modulePlatform'

export function defineConfig<T extends ConfigurationPatch>(input:T):T {
  return configure(input)
}
export function defineProductDS<T extends ConfigurationPatch>(input:T,base:ConfigurationPatch={}):T {
  resolveModules(moduleRegistry,input.platform?.name??base.platform?.name??'web',moduleSettings(base.modules),input.modules)
  return input
}
