import { computed, inject, readonly, shallowRef, type App, type InjectionKey, type Plugin } from 'vue'
import { createThemeController, themeControllerKey, type ThemeControllerOptions } from '../composables/useTheme'
import { createRuntimeAdapter } from './adapter'
import type { RuntimeOptions, RuntimeSource } from './types'

export interface AlmaRuntimeOptions extends RuntimeOptions {
  syncTheme?: boolean
  theme?: ThemeControllerOptions['theme']
  appearances?: ThemeControllerOptions['appearances']
  defaultAppearance?: ThemeControllerOptions['defaultAppearance']
  defaultThemeMode?: ThemeControllerOptions['defaultThemeMode']
  storageKey?: ThemeControllerOptions['storageKey']
}

export function createRuntimeContext(options: AlmaRuntimeOptions = {}, source?: RuntimeSource) {
  const root = typeof document === 'undefined' ? undefined :
    (typeof options.root === 'function' ? options.root() : options.root ?? document.documentElement) ?? undefined
  const adapter = createRuntimeAdapter({ ...options, root: () => root ?? null }, source)
  const state = shallowRef(adapter.state)
  const isReady = shallowRef(false)
  const profile = shallowRef(adapter.profile)
  const theme = options.syncTheme === false ? undefined : createThemeController({
    root, externalSystemTheme: true, theme: options.theme ?? root?.getAttribute('data-theme') ?? undefined,
    appearances: options.appearances, defaultAppearance: options.defaultAppearance,
    defaultThemeMode: options.defaultThemeMode,
    storageKey: options.storageKey === undefined && root && root !== document.documentElement ? null : options.storageKey,
  })
  let disposed = false
  let started: Promise<void> | undefined
  const unsubscribe = adapter.subscribe((value, ready) => {
    state.value = value
    profile.value = adapter.profile
    isReady.value = ready
    theme?.setSystemTheme(value.systemTheme)
  })

  function start() {
    if (disposed) return Promise.resolve()
    if (started) return started
    started = adapter.start().catch(error => { dispose(); throw error })
    // The adapter publishes the browser preference synchronously before native IPC.
    if (root) theme?.initTheme()
    return started
  }
  function dispose() {
    if (disposed) return
    disposed = true
    unsubscribe()
    adapter.dispose()
    theme?.dispose()
  }
  return {
    state: readonly(state), profile: readonly(profile), isReady: readonly(isReady),
    runtime: computed(() => state.value.runtime), platform: computed(() => state.value.platform),
    systemTheme: computed(() => state.value.systemTheme),
    isFocused: computed(() => state.value.focused), isMaximized: computed(() => state.value.maximized),
    isFullscreen: computed(() => state.value.fullscreen), scaleFactor: computed(() => state.value.scaleFactor),
    isTauri: computed(() => state.value.runtime === 'tauri'),
    theme, start, dispose,
  }
}

export type AlmaRuntimeContext = ReturnType<typeof createRuntimeContext>
const runtimeKey: InjectionKey<AlmaRuntimeContext> = Symbol('Alma runtime')
/** Vite stores one dispose callback per module. Track each live app only in development. */
export function createHotRuntimeRegistry(hot?: Pick<NonNullable<ImportMeta['hot']>, 'dispose'>) {
  const contexts = hot ? new Set<AlmaRuntimeContext>() : undefined
  hot?.dispose(() => {
    for (const context of contexts ?? []) context.dispose()
    contexts?.clear()
  })
  return (context: AlmaRuntimeContext) => {
    contexts?.add(context)
    return () => {
      contexts?.delete(context)
      context.dispose()
    }
  }
}
const trackRuntime = createHotRuntimeRegistry(import.meta.hot)

export function createAlmaRuntime(options: AlmaRuntimeOptions = {}, source?: RuntimeSource): Plugin {
  return {
    install(app: App) {
      const context = createRuntimeContext(options, source)
      app.provide(runtimeKey, context)
      app.onUnmount(trackRuntime(context))
      const started = context.start()
      if (context.theme) app.provide(themeControllerKey, context.theme)
      // Native capabilities are optional; unexpected adapter errors still clean up.
      void started.catch(error => {
        if (app.config.warnHandler) app.config.warnHandler(String(error), null, 'Alma runtime')
        else console.warn('Alma runtime initialization failed', error)
      })
    },
  }
}

export function useAlmaRuntime(): AlmaRuntimeContext {
  const runtime = inject(runtimeKey)
  if (!runtime) throw new Error('Install createAlmaRuntime or createAlmaTauri before using useAlmaRuntime.')
  return runtime
}
