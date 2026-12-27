import {
  computed,
  inject,
  provide,
  toValue,
  type InjectionKey,
  type MaybeRefOrGetter,
} from 'vue'

import {
  resolveMaterial,
  type MaterialOwner,
  type MaterialValues,
} from '@alma-tokens/tokens/materials'

import type {
  WebGLSurfaceOptions,
} from 'simple-liquid-glass/webgl'

import { useAlmaTheme } from './useAlmaTheme'

// ─── Material scene ──────────────────────────────

export interface MaterialScene {
  source: MaybeRefOrGetter<HTMLElement | null | undefined>

  quality?:MaybeRefOrGetter<import('@alma-tokens/tokens/procedural').Quality>
  resolution?:MaybeRefOrGetter<number>
  paused?: MaybeRefOrGetter<boolean>
  frame?: MaybeRefOrGetter<number>
  fallback?: MaybeRefOrGetter<boolean>
  reducedTransparency?: MaybeRefOrGetter<boolean>

  /**
   * Invalidate backdrop pixels that DOM mutation
   * observers cannot detect.
   */
  revision?: MaybeRefOrGetter<string | number>
}

export const materialScene: InjectionKey<MaterialScene> =
  Symbol('Alma material scene')

export function provideMaterialScene(scene: MaterialScene) {
  provide(materialScene, scene)
}

export function useMaterialScene() {
  const scene = inject(materialScene, null)

  return {
    source: computed(() => toValue(scene?.source)),
    quality: computed(()=>toValue(scene?.quality)??'auto' as const),
    resolution:computed(()=>toValue(scene?.resolution)??1),
    paused: computed(() => toValue(scene?.paused) ?? false),
    frame: computed(() => toValue(scene?.frame) ?? 0),
    fallback: computed(() => toValue(scene?.fallback) ?? false),
    reduced: computed(
      () => toValue(scene?.reducedTransparency) ?? false,
    ),
    revision: computed(() => toValue(scene?.revision)),
  }
}

// ─── Material resolution ─────────────────────────

export interface MaterialProps {
  material?: string
  materialOverrides?: Partial<MaterialValues>
}

export function useMaterial(
  owner: MaterialOwner,
  props: MaterialProps,
) {
  const { theme, mode } = useAlmaTheme()

  return computed(() => {
    const config = theme.value.overrides

    const hasMaterial =
      props.material ||
      config.materialRecipes?.[owner] ||
      config.components?.[owner]?.defaults?.material

    if (!hasMaterial) {
      return undefined
    }

    const resolved = resolveMaterial(
      config,
      owner,
      mode.value === 'dark' ? 'dark' : 'light',
      {
        material: props.material,
        overrides: props.materialOverrides,
      },
    )

    return resolved.kind === 'none'
      ? undefined
      : resolved
  })
}

// ─── Optical geometry ────────────────────────────

export interface LensGeometry {
  radius: number
  width: number
  height: number
  sourceWidth: number
  sourceHeight: number
}

export interface GlassOptics {
  refraction: number
  bevelDepth: number
  bevelWidth: number
  aberration: number
  frost: number
  specular: boolean
}

export const DEFAULT_GLASS_OPTICS: Readonly<GlassOptics> =
  Object.freeze({
    refraction: 0.006,
    bevelDepth: 0,
    bevelWidth: 0.15,
    aberration: 0,
    frost: 0,
    specular: false,
  })

// ─── Numeric utilities ────────────────────────────

function finite(value: number, fallback = 0): number {
  return Number.isFinite(value) ? value : fallback
}

function clamp(
  value: number,
  min: number,
  max: number,
): number {
  return Math.min(max, Math.max(min, value))
}

function positive(value: number): number {
  return Math.max(0, finite(value))
}

function resolveLensRadius(lens: LensGeometry): number {
  const width = positive(lens.width)
  const height = positive(lens.height)

  return clamp(
    finite(lens.radius),
    0,
    Math.min(width, height) / 2,
  )
}

// ─── Liquid Glass adapter ────────────────────────

export function glassOptions(
  v: MaterialValues,
  lens: LensGeometry,
  overrides: Partial<GlassOptics> = {},
): WebGLSurfaceOptions {
  const defaults = DEFAULT_GLASS_OPTICS
  // The preset measures displacement relative to the lens. liquidGL samples
  // normalized backdrop UVs and combines the blur radius with optical frost.
  const scale = Math.min(positive(lens.width), positive(lens.height)) /
    Math.max(1, positive(lens.sourceWidth), positive(lens.sourceHeight))

  const optics: GlassOptics = {
    refraction: finite(v.refraction * scale, defaults.refraction),

    bevelDepth: defaults.bevelDepth,
    bevelWidth: defaults.bevelWidth,

    aberration: positive(v.dispersion),
    frost: positive(v.blur.value) / 8 + positive(v.frost),

    specular: defaults.specular,

    ...overrides,
  }

  return {
    optics: 'liquidgl',

    liquidGL: {
      refraction: positive(optics.refraction),

      bevelDepth: positive(optics.bevelDepth),

      bevelWidth: clamp(
        finite(optics.bevelWidth, defaults.bevelWidth),
        0,
        1,
      ),

      aberration: positive(optics.aberration),
      frost: positive(optics.frost),
      specular: optics.specular,
    },

    // Native displacement-map compatibility.
    // Analytical optics do not require a map.
    map: '',
    scale: 0,
    dispersion: 0,
    classic: false,

    // Avoid duplicating analytical lighting.
    specular: 0,
    shadow: false,

    radius: resolveLensRadius(lens),

    saturation: positive(
      finite(v.saturation, 1) * 100,
    ),

    blur: positive(v.blur.value),
  }
}
