import { computed, inject, provide, toValue, type InjectionKey, type MaybeRefOrGetter } from 'vue'
import { resolveMaterial, type MaterialOwner, type MaterialValues } from '@alma-tokens/tokens/materials'
import type { WebGLSurfaceOptions } from 'simple-liquid-glass/webgl'
import { useAlmaTheme } from './useAlmaTheme'

export interface MaterialScene {
  source: MaybeRefOrGetter<HTMLElement | null | undefined>
  reducedTransparency?: MaybeRefOrGetter<boolean>
  /** Invalidate pixels that DOM mutation observers cannot see, e.g. a stylesheet change. */
  revision?: MaybeRefOrGetter<string | number>
}
export const materialScene: InjectionKey<MaterialScene> = Symbol('Alma material scene')
export function provideMaterialScene(scene: MaterialScene) {
  provide(materialScene, scene)
}
export function useMaterial(owner: MaterialOwner, props: { material?: string; materialOverrides?: Partial<MaterialValues> }) {
  const { theme, mode } = useAlmaTheme()
  return computed(() => {
    const config = theme.value.overrides
    if (!props.material && !config.materialRecipes?.[owner] && !config.components?.[owner]?.defaults?.material) return
    const resolved = resolveMaterial(config, owner, mode.value === 'dark' ? 'dark' : 'light',
      { material: props.material, overrides: props.materialOverrides })
    return resolved.kind === 'none' ? undefined : resolved
  })
}
export function useMaterialScene() {
  const scene = inject(materialScene, null)
  return {
    source: computed(() => toValue(scene?.source)),
    reduced: computed(() => toValue(scene?.reducedTransparency)),
    revision: computed(() => toValue(scene?.revision)),
  }
}

export interface LensGeometry { radius: number; width: number; height: number; sourceWidth: number; sourceHeight: number }
export function glassOptions(v: MaterialValues, lens: LensGeometry): WebGLSurfaceOptions {
  // liquidGL offsets are normalized backdrop UVs. Scale to the short side of the actual lens.
  const scale = Math.min(lens.width, lens.height) / Math.max(1, lens.sourceWidth, lens.sourceHeight)
  return {
    optics: 'liquidgl', liquidGL: {
      refraction: v.refraction * scale, aberration: v.dispersion, bevelDepth: 0,
      frost: v.blur.value / 8 + v.frost, specular: false,
    },
    // Required native-map fields. The analytical profile skips map sampling and saturation.
    map: '', scale: 0, dispersion: 0, classic: false, specular: 0, shadow: false,
    radius: Math.min(lens.radius, lens.width / 2, lens.height / 2),
    saturation: v.saturation * 100, blur: v.blur.value,
  }
}
