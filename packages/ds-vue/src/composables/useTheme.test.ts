import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { effectScope, nextTick, type EffectScope } from 'vue'
import type { ThemeMode, UseThemeOptions } from './useTheme'

const query = '(prefers-color-scheme: dark)'
const storageKey = 'alma.theme-mode'
const matchMedia = vi.mocked(window.matchMedia)
const originalMatchMedia = matchMedia.getMockImplementation()
const root = document.documentElement
const originalTheme = root.getAttribute('data-theme')
const originalColorScheme = root.style.colorScheme

function createMediaQuery(matches = false) {
  const media = Object.assign(new EventTarget(), {
    matches,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
  })
  return {
    media,
    change(dark: boolean) {
      media.matches = dark
      media.dispatchEvent(Object.assign(new Event('change'), { matches: dark, media: query }))
    },
  }
}

function createStorage() {
  const values = new Map<string, string>()
  return {
    getItem: vi.fn((key: string) => values.get(key) ?? null),
    setItem: vi.fn((key: string, value: string) => {
      values.set(key, value)
    }),
  }
}

let scope: EffectScope
let system: ReturnType<typeof createMediaQuery>
let storage: ReturnType<typeof createStorage>

beforeEach(() => {
  vi.resetModules()
  scope = effectScope()
  storage = createStorage()
  // Keep persistence local to each test, independent of the Node storage implementation.
  vi.stubGlobal('localStorage', storage)
  system = createMediaQuery()
  matchMedia.mockReset().mockReturnValue(system.media)
})

afterEach(() => {
  scope.stop()
  vi.restoreAllMocks()
  matchMedia.mockReset()
  if (originalMatchMedia) matchMedia.mockImplementation(originalMatchMedia)
  vi.unstubAllGlobals()
  if (originalTheme === null) root.removeAttribute('data-theme')
  else root.setAttribute('data-theme', originalTheme)
  root.style.colorScheme = originalColorScheme
})

async function initialize(options: UseThemeOptions = {}) {
  const { useTheme } = await import('./useTheme')
  const theme = useTheme(options)
  // The application initializes the shared theme outside a component; the scope
  // allows each test to stop that lifetime watcher without changing the public API.
  scope.run(theme.initTheme)
  return theme
}

it.each(['light', 'dark', 'system'] as const)(
  'restores the stored %s mode ahead of the configured default',
  async (saved) => {
    localStorage.setItem(storageKey, saved)
    system.media.matches = true
    const theme = await initialize({ defaultThemeMode: 'light' })
    const resolved = saved === 'system' ? 'dark' : saved

    expect(theme.themeMode.value).toBe(saved)
    expect(theme.resolvedTheme.value).toBe(resolved)
    expect(theme.isLight.value).toBe(resolved === 'light')
    expect(theme.isDark.value).toBe(resolved === 'dark')
    expect(root.dataset.theme).toBe(resolved)
    expect(root.style.colorScheme).toBe(resolved)
    expect(matchMedia).toHaveBeenCalledWith(query)
  },
)

it('uses a configured default for corrupt storage', async () => {
  localStorage.setItem(storageKey, 'invalid')
  system.media.matches = false
  const theme = await initialize({ defaultThemeMode: 'dark' })
  expect(theme.themeMode.value).toBe('dark')
  expect(root.dataset.theme).toBe('dark')
})

it('starts in system mode with the current OS preference in the absence of stored settings', async () => {
  system.media.matches = true
  const theme = await initialize()
  expect(theme.themeMode.value).toBe('system')
  expect(theme.resolvedTheme.value).toBe('dark')
  expect(root.dataset.theme).toBe('dark')
})

it('reacts to OS changes only in system mode and remembers the latest preference', async () => {
  const theme = await initialize()
  expect(theme.resolvedTheme.value).toBe('light')

  system.change(true)
  expect(theme.resolvedTheme.value).toBe('dark')
  expect(root.dataset.theme).toBe('dark')
  expect(root.style.colorScheme).toBe('dark')
  expect(localStorage.getItem(storageKey)).toBeNull()

  theme.setThemeMode('light')
  await nextTick()
  expect(localStorage.getItem(storageKey)).toBe('light')
  system.change(false)
  system.change(true)
  expect(theme.themeMode.value).toBe('light')
  expect(theme.resolvedTheme.value).toBe('light')
  expect(root.dataset.theme).toBe('light')
  expect(localStorage.getItem(storageKey)).toBe('light')

  theme.setThemeMode('system')
  await nextTick()
  expect(theme.resolvedTheme.value).toBe('dark')
  expect(root.dataset.theme).toBe('dark')
  expect(localStorage.getItem(storageKey)).toBe('system')
})

it('toggles from the resolved theme, persists explicit changes and ignores invalid modes', async () => {
  system.media.matches = true
  const theme = await initialize()
  theme.toggleTheme()
  await nextTick()
  expect(theme.themeMode.value).toBe('light')
  expect(theme.isLight.value).toBe(true)
  expect(localStorage.getItem(storageKey)).toBe('light')
  expect(root.style.colorScheme).toBe('light')

  theme.toggleTheme()
  await nextTick()
  expect(theme.themeMode.value).toBe('dark')
  expect(theme.isDark.value).toBe(true)
  expect(localStorage.getItem(storageKey)).toBe('dark')

  theme.setThemeMode('invalid' as ThemeMode)
  await nextTick()
  expect(theme.themeMode.value).toBe('dark')
  expect(localStorage.getItem(storageKey)).toBe('dark')
})

it('shares reactive state across consumers and installs its media listener only once', async () => {
  const listen = vi.spyOn(system.media, 'addEventListener')
  const first = await initialize({ defaultThemeMode: 'dark' })
  const { useTheme } = await import('./useTheme')
  const second = useTheme({ defaultThemeMode: 'light' })
  scope.run(second.initTheme)
  scope.run(first.initTheme)

  expect(second.themeMode).toBe(first.themeMode)
  expect(second.resolvedTheme).toBe(first.resolvedTheme)
  expect(second.themeMode.value).toBe('dark')
  expect(matchMedia).toHaveBeenCalledOnce()
  expect(listen).toHaveBeenCalledOnce()
  second.setThemeMode('light')
  await nextTick()
  expect(first.resolvedTheme.value).toBe('light')
  expect(root.dataset.theme).toBe('light')
})

it('still initializes and applies manual and system modes when browser storage is unavailable', async () => {
  storage.getItem.mockImplementation(() => {
    throw new DOMException('Storage is unavailable', 'SecurityError')
  })
  storage.setItem.mockImplementation(() => {
    throw new DOMException('Storage is unavailable', 'SecurityError')
  })
  const theme = await initialize({ defaultThemeMode: 'dark' })
  expect(theme.resolvedTheme.value).toBe('dark')
  expect(root.dataset.theme).toBe('dark')
  theme.setThemeMode('light')
  await nextTick()
  expect(root.dataset.theme).toBe('light')
  theme.setThemeMode('system')
  await nextTick()
  system.change(true)
  expect(theme.resolvedTheme.value).toBe('dark')
  expect(root.dataset.theme).toBe('dark')
})
