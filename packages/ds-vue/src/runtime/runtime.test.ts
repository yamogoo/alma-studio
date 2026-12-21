import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createApp, defineComponent, h, nextTick } from 'vue'
import { createRuntimeAdapter, createAlmaRuntime, createRuntimeContext, normalizePlatform, resolveRuntimeProfile, useAlmaRuntime, type RuntimeConnection, type RuntimeSource } from './index'
import { useTheme } from '../composables/useTheme'

const native = vi.hoisted(() => ({
  isTauri: vi.fn(), platform: vi.fn(), getCurrentWindow: vi.fn(),
}))
vi.mock('@tauri-apps/api/core', () => ({ isTauri: native.isTauri }))
vi.mock('@tauri-apps/plugin-os', () => ({ platform: native.platform }))
vi.mock('@tauri-apps/api/window', () => ({ getCurrentWindow: native.getCurrentWindow }))

const mounted: Array<() => void> = []
let root: HTMLElement
let media: MediaQueryList

beforeEach(() => {
  vi.clearAllMocks()
  root = document.createElement('section')
  document.body.append(root)
  media = Object.assign(new EventTarget(), { matches: false }) as unknown as MediaQueryList
  vi.mocked(window.matchMedia).mockReturnValue(media)
  native.isTauri.mockReturnValue(true)
  native.platform.mockReturnValue('macos')
})
afterEach(async () => {
  for (const dispose of mounted.splice(0).reverse()) dispose()
  await nextTick()
  root.remove()
  vi.unstubAllGlobals()
})

function managedAdapter(...args: Parameters<typeof createRuntimeAdapter>) {
  const adapter = createRuntimeAdapter(...args)
  mounted.push(adapter.dispose)
  return adapter
}
function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>(done => { resolve = done })
  return { promise, resolve }
}
function nativeWindow() {
  const events: Record<string, (event: { payload: any }) => void> = {}
  const cleanup = vi.fn()
  const listen = (event: string) => vi.fn(async (callback: (event: { payload: any }) => void) => {
    events[event] = callback
    return cleanup
  })
  const window = {
    theme: vi.fn(async (): Promise<'light' | 'dark' | null> => 'dark'),
    isFocused: vi.fn(async () => true), isMaximized: vi.fn(async () => false),
    isFullscreen: vi.fn(async () => false), scaleFactor: vi.fn(async () => 2),
    onThemeChanged: listen('theme'), onFocusChanged: listen('focus'),
    onResized: listen('resize'), onScaleChanged: listen('scale'),
  }
  native.getCurrentWindow.mockReturnValue(window)
  return { window, events, cleanup }
}

it.each(['macos', 'windows', 'linux', 'ios', 'android'] as const)('normalizes %s and resolves the existing profile', platform => {
  expect(normalizePlatform(platform)).toBe(platform)
  expect(resolveRuntimeProfile({ runtime: 'tauri', platform })?.id).toBe(['ios', 'android'].includes(platform) ? 'mobile' : 'desktop')
})
it('normalizes unsupported OS and respects profile overrides and opt-out', () => {
  expect(normalizePlatform('freebsd')).toBe('unknown')
  expect(normalizePlatform(null)).toBe('unknown')
  expect(resolveRuntimeProfile({ runtime: 'tauri', platform: 'unknown' })).toBeUndefined()
  expect(resolveRuntimeProfile({ runtime: 'web', platform: 'unknown' })).toBeUndefined()
  expect(resolveRuntimeProfile({ runtime: 'web', platform: 'unknown' }, { platform: 'ios' })?.id).toBe('mobile')
  expect(resolveRuntimeProfile({ runtime: 'tauri', platform: 'macos' }, { profiles: { macos: 'web' } })?.id).toBe('web')
  expect(resolveRuntimeProfile({ runtime: 'tauri', platform: 'macos' }, { profile: 'desktop-modern-ide' })?.id).toBe('desktop-modern-ide')
  expect(resolveRuntimeProfile({ runtime: 'tauri', platform: 'macos' }, { syncProfile: false })).toBeUndefined()
  expect(resolveRuntimeProfile({ runtime: 'tauri', platform: 'macos' }, { profile: '__proto__' as never })).toBeUndefined()
})

it('runs in a standard browser without a native source and restores existing attributes', async () => {
  root.setAttribute('data-alma-window-focused', 'true')
  root.setAttribute('data-platform', 'hmi')
  const adapter = managedAdapter({ root })
  await adapter.start()
  expect(adapter.state.runtime).toBe('web')
  expect(adapter.state.systemTheme).toBe('light')
  expect(root.getAttribute('data-platform')).toBe('hmi')
  expect(root.hasAttribute('data-alma-window-focused')).toBe(false)
  media.dispatchEvent(Object.assign(new Event('change'), { matches: true }))
  expect(root.dataset.almaSystemTheme).toBe('dark')
  adapter.dispose()
  expect(root.getAttribute('data-alma-window-focused')).toBe('true')
  expect(root.hasAttribute('data-alma-runtime')).toBe(false)
  media.dispatchEvent(Object.assign(new Event('change'), { matches: false }))
  expect(root.hasAttribute('data-alma-system-theme')).toBe(false)
})

it('uses official detection and never reads the OS or window on web', async () => {
  native.isTauri.mockReturnValue(false)
  const { createTauriRuntimeAdapter } = await import('../tauri')
  const adapter = createTauriRuntimeAdapter({ root })
  mounted.push(adapter.dispose)
  await adapter.start()
  expect(adapter.state.runtime).toBe('web')
  expect(native.isTauri).toHaveBeenCalledOnce()
  expect(native.platform).not.toHaveBeenCalled()
  expect(native.getCurrentWindow).not.toHaveBeenCalled()
})

it('synchronizes native state, coalesces starts, handles events and releases every listener', async () => {
  const { window, events, cleanup } = nativeWindow()
  const { createTauriRuntimeAdapter } = await import('../tauri')
  const adapter = createTauriRuntimeAdapter({ root })
  mounted.push(adapter.dispose)
  const first = adapter.start()
  expect(adapter.start()).toBe(first)
  await first
  expect(adapter.state).toEqual({ runtime: 'tauri', platform: 'macos', systemTheme: 'dark', focused: true, maximized: false, fullscreen: false, scaleFactor: 2 })
  expect(root.dataset.platform).toBe('desktop')
  expect(root.dataset.almaFoundationProfile).toBe('desktop')
  expect(root.dataset.almaWindowMaximized).toBe('false')
  expect(window.onFocusChanged).toHaveBeenCalledOnce()
  events.theme({ payload: 'light' })
  events.focus({ payload: false })
  events.scale({ payload: { scaleFactor: 1.5 } })
  window.isMaximized.mockResolvedValue(true)
  window.isFullscreen.mockResolvedValue(true)
  events.resize({ payload: {} })
  await vi.waitFor(() => expect(adapter.state.maximized).toBe(true))
  expect(root.dataset.almaWindowFocused).toBe('false')
  expect(adapter.state.fullscreen).toBe(true)
  expect(adapter.state.scaleFactor).toBe(1.5)
  adapter.dispose()
  await vi.waitFor(() => expect(cleanup).toHaveBeenCalledTimes(4))
  expect(root.hasAttribute('data-platform')).toBe(false)
  events.focus({ payload: true })
  expect(root.hasAttribute('data-alma-window-focused')).toBe(false)
})

it('keeps mobile desktop-only state unavailable and falls back on denied permissions', async () => {
  const { window, cleanup } = nativeWindow()
  native.platform.mockReturnValue('ios')
  window.theme.mockRejectedValue(new Error('denied'))
  window.onThemeChanged.mockRejectedValue(new Error('unsupported'))
  window.isFocused.mockRejectedValue(new Error('denied'))
  window.onFocusChanged.mockRejectedValue(new Error('unsupported'))
  const { createTauriRuntimeAdapter } = await import('../tauri')
  const adapter = createTauriRuntimeAdapter({ root })
  mounted.push(adapter.dispose)
  await adapter.start()
  expect(adapter.state).toMatchObject({ runtime: 'tauri', platform: 'ios', systemTheme: 'light', focused: null, maximized: null, fullscreen: null })
  expect(root.dataset.platform).toBe('mobile')
  expect(root.hasAttribute('data-alma-window-focused')).toBe(false)
  expect(window.isMaximized).not.toHaveBeenCalled()
  expect(window.onResized).not.toHaveBeenCalled()
  adapter.dispose()
  await vi.waitFor(() => expect(cleanup).toHaveBeenCalledOnce())
})

it('keeps a newer event in preference to a stale initial read', async () => {
  const { window, events } = nativeWindow()
  const initial = deferred<'dark'>()
  window.theme.mockReturnValue(initial.promise)
  const { createTauriRuntimeAdapter } = await import('../tauri')
  const adapter = createTauriRuntimeAdapter({ root })
  mounted.push(adapter.dispose)
  const started = adapter.start()
  await vi.waitFor(() => expect(window.theme).toHaveBeenCalledOnce())
  events.theme({ payload: 'light' })
  initial.resolve('dark')
  await started
  expect(adapter.state.systemTheme).toBe('light')
})

it('cleans up late subscriptions after disposal during startup and handles initialization failure', async () => {
  const late = deferred<() => void>()
  const cleanup = vi.fn()
  const adapter = managedAdapter({ root }, async connection => {
    connection.update({ runtime: 'tauri' })
    connection.addCleanup(await late.promise)
    connection.update({ focused: true })
  })
  const start = adapter.start()
  adapter.dispose()
  late.resolve(cleanup)
  await start
  await vi.waitFor(() => expect(cleanup).toHaveBeenCalledOnce())
  expect(root.hasAttribute('data-alma-runtime')).toBe(false)
  const broken = managedAdapter({ root }, connection => {
    connection.addCleanup(cleanup)
    throw new Error('failed')
  })
  await expect(broken.start()).rejects.toThrow('failed')
  await vi.waitFor(() => expect(cleanup).toHaveBeenCalledTimes(2))
  expect(root.hasAttribute('data-alma-runtime')).toBe(false)
})

it('does not request window state when disabled', async () => {
  const { window } = nativeWindow()
  const { createTauriRuntimeAdapter } = await import('../tauri')
  const adapter = createTauriRuntimeAdapter({ root, syncWindowState: false })
  mounted.push(adapter.dispose)
  await adapter.start()
  expect(adapter.state.systemTheme).toBe('dark')
  expect(window.onFocusChanged).not.toHaveBeenCalled()
  expect(window.onResized).not.toHaveBeenCalled()
  expect(window.scaleFactor).not.toHaveBeenCalled()
})

function createScopedApp(element: HTMLElement, options: Parameters<typeof createAlmaRuntime>[0] = {}) {
  let connection!: RuntimeConnection
  const source: RuntimeSource = current => { connection = current; current.update({ runtime: 'tauri', platform: 'macos', systemTheme: 'dark' }) }
  let runtime!: ReturnType<typeof useAlmaRuntime>
  let theme!: ReturnType<typeof useTheme>
  const app = createApp(defineComponent({ setup() {
    runtime = useAlmaRuntime()
    theme = useTheme()
    return () => h('span', theme.resolvedTheme.value)
  } }))
  app.use(createAlmaRuntime({ root: element, storageKey: null, ...options }, source))
  app.mount(element)
  mounted.push(() => app.unmount())
  return { app, runtime, theme, connection }
}

it('shares the runtime preference with useTheme, respects user and application overrides, and supports custom appearances', async () => {
  const { runtime, theme, connection } = createScopedApp(root, { appearances: { 'dark-contrast': 'dark' } })
  await runtime.start()
  expect(root.dataset.theme).toBe('dark')
  theme.setThemeMode('light')
  connection.update({ systemTheme: 'dark' })
  expect(root.dataset.theme).toBe('light')
  runtime.theme!.setAppearance('dark-contrast')
  expect(root.dataset.theme).toBe('dark-contrast')
  expect(root.style.colorScheme).toBe('dark')
  runtime.theme!.setThemeOverride('light')
  connection.update({ systemTheme: 'dark' })
  expect(root.dataset.theme).toBe('light')
  runtime.theme!.setThemeOverride(null)
  expect(root.dataset.theme).toBe('dark-contrast')
  theme.setThemeMode('system')
  expect(root.dataset.theme).toBe('dark')
  connection.update({ systemTheme: 'light' })
  expect(root.dataset.theme).toBe('light')
  expect(window.matchMedia).toHaveBeenCalledOnce()
  expect(runtime.state.value.runtime).toBe('tauri')
  expect(Object.isFrozen(runtime.state.value)).toBe(true)
})

it('isolates application instances and restores theme/attributes on unmount', async () => {
  root.dataset.theme = 'light'
  root.style.colorScheme = 'light'
  const second = document.createElement('section')
  document.body.append(second)
  mounted.push(() => second.remove())
  const a = createScopedApp(root, { theme: 'dark' })
  const b = createScopedApp(second, { profile: 'mobile' })
  await Promise.all([a.runtime.start(), b.runtime.start()])
  expect(a.runtime.profile.value).toBe('desktop')
  expect(b.runtime.profile.value).toBe('mobile')
  a.connection.update({ systemTheme: 'light' })
  expect(root.dataset.theme).toBe('dark')
  b.connection.update({ systemTheme: 'light' })
  expect(second.dataset.theme).toBe('light')
  // Same idempotent disposal path used for HMR and unmount.
  a.runtime.dispose()
  expect(root.dataset.theme).toBe('light')
  expect(root.style.colorScheme).toBe('light')
  expect(root.hasAttribute('data-alma-runtime')).toBe(false)
  expect(second.dataset.almaRuntime).toBe('tauri')
})

it('falls back when optional native packages cannot be loaded', async () => {
  vi.resetModules()
  vi.doMock('@tauri-apps/api/core', () => { throw new Error('module unavailable') })
  try {
    const { createTauriRuntimeAdapter } = await import('../tauri')
    const adapter = createTauriRuntimeAdapter({ root })
    mounted.push(adapter.dispose)
    await adapter.start()
    expect(adapter.isReady).toBe(true)
    expect(adapter.state.runtime).toBe('web')
    expect(adapter.state.systemTheme).toBe('light')
  } finally {
    vi.doUnmock('@tauri-apps/api/core')
  }
})


it('disposes every live context on HMR and respects apps already unmounted', async () => {
  const { createHotRuntimeRegistry } = await import('./vueRuntime')
  let hotDispose!: () => void
  const track = createHotRuntimeRegistry({ dispose: callback => { hotDispose = () => callback({}) } })
  const second = document.createElement('section')
  const firstRuntime = createRuntimeContext({ root, storageKey: null })
  const secondRuntime = createRuntimeContext({ root: second, storageKey: null })
  const unmountFirst = track(firstRuntime)
  track(secondRuntime)
  await Promise.all([firstRuntime.start(), secondRuntime.start()])
  unmountFirst()
  root.dataset.almaRuntime = 'web'
  hotDispose()
  expect(root.dataset.almaRuntime).toBe('web')
  expect(second.hasAttribute('data-alma-runtime')).toBe(false)
})


it('returns the same startup promise even if a listener starts it during the initial publish', async () => {
  const source = vi.fn()
  const adapter = managedAdapter({ root }, source)
  let reentrant: Promise<void> | undefined
  const unsubscribe = adapter.subscribe(() => {
    if (root.dataset.almaRuntime && !reentrant) reentrant = adapter.start()
  })
  const first = adapter.start()
  expect(reentrant).toBe(first)
  await first
  expect(source).toHaveBeenCalledOnce()
  unsubscribe()
})
