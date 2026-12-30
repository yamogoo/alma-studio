import { applyTheme, type Theme } from './theme'
import { computed, hasInjectionContext, inject, ref, watch, type InjectionKey, type ComputedRef, type Ref } from 'vue'

export type ThemeMode = 'light' | 'dark' | 'system'
export type ResolvedTheme = Theme
export type SystemModeSource = 'os'
export interface UseThemeOptions {
  systemModeSource?: SystemModeSource
  defaultThemeMode?: ThemeMode
}
export interface UseThemeReturn {
  themeMode: Ref<ThemeMode>
  resolvedTheme: ComputedRef<ResolvedTheme>
  isLight: ComputedRef<boolean>
  isDark: ComputedRef<boolean>
  setThemeMode: (mode: ThemeMode) => void
  toggleTheme: () => void
  initTheme: () => void
}

export interface ThemeControllerOptions extends UseThemeOptions {
  root?: HTMLElement
  externalSystemTheme?: boolean
  appearances?: Readonly<Record<string, Theme>>
  theme?: string
  storageKey?: string | null
  defaultAppearance?: string
}

const valid = (value: unknown): value is ThemeMode => value === 'light' || value === 'dark' || value === 'system'

/** Shared theme resolver for both the standard browser API and scoped runtime plugins. */
export function createThemeController(options: ThemeControllerOptions = {}) {
  const preference = ref<string>(options.defaultThemeMode ?? 'system')
  const systemTheme = ref<Theme | null>(null)
  const override = ref<string | null>(null)
  const appearanceTheme = (name: string | null | undefined): Theme | undefined => {
    if (name === 'light' || name === 'dark') return name
    return name && Object.hasOwn(options.appearances ?? {}, name) ? options.appearances?.[name] : undefined
  }
  const themeMode = computed<ThemeMode>({
    get: () => valid(preference.value) ? preference.value : appearanceTheme(preference.value) ?? 'system',
    set: mode => { if (valid(mode)) preference.value = mode },
  })
  const validAppearance = (name: string | null | undefined) => name === 'system' || appearanceTheme(name) !== undefined
  override.value = validAppearance(options.theme) ? options.theme! : null
  const defaultAppearance = appearanceTheme(options.defaultAppearance) ? options.defaultAppearance! : 'light'
  const resolvedAppearance = computed(() => {
    const selection = override.value ?? preference.value
    return selection === 'system' ? systemTheme.value ?? defaultAppearance : selection
  })
  const resolvedTheme = computed<Theme>(() => appearanceTheme(resolvedAppearance.value) ?? 'light')
  const storageKey = options.storageKey === undefined ? 'alma.theme-mode' : options.storageKey
  let root: HTMLElement | undefined
  let initialized = false
  let stop: (() => void) | undefined
  let removeMedia: (() => void) | undefined
  let previousTheme: string | null = null
  let previousScheme = ''
  let writtenTheme: string | undefined
  let writtenScheme: Theme | undefined

  function apply() {
    if (!initialized || !root || (writtenTheme === resolvedAppearance.value && writtenScheme === resolvedTheme.value)) return
    applyTheme(resolvedTheme.value, root, resolvedAppearance.value)
    writtenTheme = resolvedAppearance.value
    writtenScheme = resolvedTheme.value
  }
  function store() {
    if (!storageKey) return
    try { localStorage.setItem(storageKey, preference.value) } catch { /* Storage is optional. */ }
  }
  function initTheme(defaults: UseThemeOptions = options) {
    if (initialized || typeof window === 'undefined') return
    initialized = true
    root = options.root ?? document.documentElement
    previousTheme = root.getAttribute('data-theme')
    previousScheme = root.style.colorScheme
    override.value = validAppearance(options.theme) ? options.theme! : null
    preference.value = defaults.defaultThemeMode ?? 'system'
    try {
      const saved = storageKey ? localStorage.getItem(storageKey) : null
      if (saved && validAppearance(saved)) preference.value = saved
    } catch { /* Storage is optional. */ }
    if (!options.externalSystemTheme) {
      const media = root.ownerDocument.defaultView?.matchMedia?.('(prefers-color-scheme: dark)')
      if (media) {
        systemTheme.value = media.matches ? 'dark' : 'light'
        const change = (event: MediaQueryListEvent) => setSystemTheme(event.matches ? 'dark' : 'light')
        media.addEventListener('change', change)
        removeMedia = () => media.removeEventListener('change', change)
      }
    }
    stop = watch(preference, () => { store(); apply() }, { flush: 'sync' })
    apply()
  }
  function setSystemTheme(theme: Theme | null) {
    systemTheme.value = theme
    apply()
  }
  function setThemeMode(mode: ThemeMode) {
    if (!valid(mode)) return
    preference.value = mode
  }
  function setAppearance(name: string) {
    if (valid(name)) setThemeMode(name)
    else if (appearanceTheme(name)) preference.value = name
  }
  function setThemeOverride(name: string | null) {
    if (name !== null && !validAppearance(name)) return
    override.value = name
    apply()
  }
  function dispose() {
    stop?.()
    removeMedia?.()
    if (root && root.getAttribute('data-theme') === writtenTheme) {
      if (previousTheme === null) root.removeAttribute('data-theme')
      else root.setAttribute('data-theme', previousTheme)
    }
    if (root && root.style.colorScheme === writtenScheme) root.style.colorScheme = previousScheme
    root = undefined
    initialized = false
  }
  return {
    themeMode, resolvedTheme, resolvedAppearance,
    isLight: computed(() => resolvedTheme.value === 'light'),
    isDark: computed(() => resolvedTheme.value === 'dark'),
    setThemeMode, setAppearance, setThemeOverride, setSystemTheme, initTheme, dispose,
    toggleTheme: () => setThemeMode(resolvedTheme.value === 'light' ? 'dark' : 'light'),
  }
}

export type AlmaThemeController = ReturnType<typeof createThemeController>
export const themeControllerKey: InjectionKey<AlmaThemeController> = Symbol('Alma theme')
const browserTheme = createThemeController()

export function useTheme(options: UseThemeOptions = {}): UseThemeReturn {
  const scoped = hasInjectionContext() ? inject(themeControllerKey, null) : null
  const theme = scoped ?? browserTheme
  return {
    themeMode: theme.themeMode, resolvedTheme: theme.resolvedTheme,
    isLight: theme.isLight, isDark: theme.isDark,
    setThemeMode: theme.setThemeMode, toggleTheme: theme.toggleTheme,
    initTheme: () => theme.initTheme(options),
  }
}

if (import.meta.hot) import.meta.hot.dispose(() => browserTheme.dispose())
