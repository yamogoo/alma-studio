import type { Window as TauriWindow } from '@tauri-apps/api/window'
import { normalizePlatform } from './adapter'
import type { RuntimeCleanup, RuntimeConnection, RuntimeSource } from './types'

/** All value reads and subscriptions can fail independently due to permissions or platform support. */
async function attempt<T>(operation: () => T | Promise<T>): Promise<T | null> {
  try { return await operation() } catch { return null }
}

async function observe<T>(
  connection: RuntimeConnection,
  read: () => Promise<T>,
  listen: (update: (value: T) => void) => Promise<RuntimeCleanup>,
  update: (value: T | null) => void,
) {
  let revision = 0
  const unlisten = await attempt(() => listen(value => {
    revision++
    if (connection.active) update(value)
  }))
  if (unlisten) connection.addCleanup(unlisten)
  if (!connection.active) return
  const before = revision
  const value = await attempt(read)
  if (connection.active && before === revision) update(value)
}

async function observeGeometry(connection: RuntimeConnection, window: TauriWindow) {
  let running: Promise<void> | undefined
  let pending = false
  let readMaximized = true
  let readFullscreen = true

  async function refresh() {
    pending = true
    if (running) return running
    running = (async () => {
      while (pending && connection.active) {
        pending = false
        const [maximized, fullscreen] = await Promise.all([
          readMaximized ? attempt(() => window.isMaximized()) : null,
          readFullscreen ? attempt(() => window.isFullscreen()) : null,
        ])
        if (!connection.active) return
        if (maximized === null) readMaximized = false
        if (fullscreen === null) readFullscreen = false
        connection.update({ maximized, fullscreen })
      }
    })()
    try { await running } finally { running = undefined }
  }

  const unlisten = await attempt(() => window.onResized(() => { if (readMaximized || readFullscreen) void refresh() }))
  if (unlisten) connection.addCleanup(unlisten)
  if (connection.active) await refresh()
}

export const connectTauri: RuntimeSource = async connection => {
  const core = await attempt(() => import('@tauri-apps/api/core'))
  if (!connection.active || !core || !core.isTauri()) return
  connection.update({ runtime: 'tauri' })
  const [os, windows] = await Promise.all([
    attempt(() => import('@tauri-apps/plugin-os')),
    attempt(() => import('@tauri-apps/api/window')),
  ])
  if (!connection.active) return
  const platform = normalizePlatform(await attempt(() => os?.platform()))
  if (!connection.active) return
  connection.update({ platform })
  const window = await attempt(() => windows?.getCurrentWindow())
  if (!window || !connection.active) return
  const mobile = platform === 'ios' || platform === 'android'
  await Promise.all([
    observe(connection, () => window.theme(), callback => window.onThemeChanged(event => callback(event.payload)), value => connection.update({ systemTheme: value })),
    ...(connection.syncWindowState ? [
      observe(connection, () => window.isFocused(), callback => window.onFocusChanged(event => callback(event.payload)), focused => connection.update({ focused })),
      observe(connection, () => window.scaleFactor(), callback => window.onScaleChanged(event => callback(event.payload.scaleFactor)), value => connection.update({ scaleFactor: value !== null && Number.isFinite(value) && value > 0 ? value : null })),
      ...(!mobile ? [observeGeometry(connection, window)] : []),
    ] : []),
  ])
}
