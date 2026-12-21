import type { AlmaPlatformProfile } from '@alma-tokens/foundations'
import type { Theme } from '../composables/theme'

export type AlmaPlatform = 'macos' | 'windows' | 'linux' | 'ios' | 'android' | 'unknown'
export type AlmaRuntime = 'web' | 'tauri'
export type AlmaRuntimeProfile = AlmaPlatformProfile

export interface AlmaRuntimeState {
  runtime: AlmaRuntime
  platform: AlmaPlatform
  systemTheme: Theme | null
  focused: boolean | null
  maximized: boolean | null
  fullscreen: boolean | null
  scaleFactor: number | null
}

export interface RuntimeOptions {
  root?: HTMLElement | (() => HTMLElement | null)
  platform?: AlmaPlatform | 'auto'
  syncWindowState?: boolean
  syncProfile?: boolean
  profiles?: Partial<Record<AlmaPlatform, AlmaRuntimeProfile>>
  profile?: AlmaRuntimeProfile
}

export type RuntimeCleanup = () => void | Promise<void>

export interface RuntimeConnection {
  readonly active: boolean
  readonly syncWindowState: boolean
  update(patch: Partial<AlmaRuntimeState>): void
  addCleanup(cleanup: RuntimeCleanup): void
}

/** An optional host connection. The browser fallback is managed by the adapter. */
export type RuntimeSource = (connection: RuntimeConnection) => void | Promise<void>

export const initialRuntimeState = (): AlmaRuntimeState => ({
  runtime: 'web', platform: 'unknown', systemTheme: null,
  focused: null, maximized: null, fullscreen: null, scaleFactor: null,
})
