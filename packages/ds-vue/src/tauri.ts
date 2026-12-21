import { createAlmaRuntime, type AlmaRuntimeOptions } from './runtime/vueRuntime'
import { createRuntimeAdapter } from './runtime/adapter'
import { connectTauri } from './runtime/tauriSource'
import type { RuntimeOptions } from './runtime/types'

/** Optional native integration. Only this entry point loads Tauri modules. */
export function createAlmaTauri(options: AlmaRuntimeOptions = {}) {
  return createAlmaRuntime(options, connectTauri)
}

export function createTauriRuntimeAdapter(options: RuntimeOptions = {}) {
  return createRuntimeAdapter(options, connectTauri)
}

export * from './runtime/index'
