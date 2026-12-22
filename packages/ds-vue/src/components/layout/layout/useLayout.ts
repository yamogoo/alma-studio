import { computed, onMounted, onUnmounted, ref, type CSSProperties } from 'vue'
import { dsPrefix } from '@alma-tokens/tokens/prefix'
import { resolveInsets, resolvePreset, responsive, type Preset, type SurfaceOptions, type Row, type ResponsiveLayout, type Size } from '@alma-tokens/tokens/layout'
import type { LayoutEnvironment } from '@alma-tokens/tokens/layout'
import { layoutSpacing } from './layoutSpacing'

export interface LayoutOptions {
  responsive?: ResponsiveLayout<Row>
  platform?: LayoutEnvironment['platform']
  alignItems?: string
  justifyContent?: string
}
export interface ContainerOptions extends SurfaceOptions {
  preset?: string
  presets?: Record<string, Preset>
}
function size(value?: Size) {
  if (value === 'fill') return '100%'
  if (value === 'content') return 'fit-content'
  if (value === 'auth') return 'var(--' + dsPrefix + '-sizing-auth-width)'
  if (value?.startsWith('sizing/')) return 'var(--' + dsPrefix + '-sizing-size-' + value.slice(7) + ')'
  return value
}
export function useLayout(props: Row & LayoutOptions & ContainerOptions, kind: 'stack' | 'inline' | 'container') {
  const root = ref<HTMLElement>()
  const viewport = ref(Infinity)
  const container = ref<number>()
  const measure = () => { viewport.value = window.innerWidth }
  let observer: ResizeObserver | undefined
  onMounted(() => {
    if (kind !== 'container' && !props.responsive) return
    measure()
    window.addEventListener('resize', measure)
    if (root.value?.parentElement && typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(([entry]) => { container.value = entry.contentRect.width })
      observer.observe(root.value.parentElement)
    }
  })
  onUnmounted(() => { observer?.disconnect(); window.removeEventListener('resize', measure) })
  const resolved = computed(() => {
    const el = root.value
    const threshold = (key: string) => el ? parseFloat(getComputedStyle(el).getPropertyValue('--' + dsPrefix + '-sizing-breakpoint-' + key)) : 0
    const env = { viewport: viewport.value, container: container.value, platform: props.platform ??
      el?.closest<HTMLElement>('[data-platform]')?.dataset.platform as LayoutEnvironment['platform'] }
    const base = resolvePreset(props.preset ?? 'none', props.presets ?? {}, env, threshold)
    const patch = responsive(props.responsive ?? {}, env, threshold)
    const config: Row & SurfaceOptions = { ...base.bounds, ...Object.fromEntries(Object.entries(props).filter(([,v]) => v !== undefined)), ...patch }
    const inset = resolveInsets(patch, resolveInsets(props, base.insets))
    return { config, inset }
  })
  const style = computed<CSSProperties>(() => {
    const { config, inset } = resolved.value
    const inline = kind === 'inline'
    const direction = inline ? 'row' : 'column'
    const defaultGap = kind === 'container' ? 'none' : inline ? 'field' : 'md'
    const gap = config.gap === undefined || config.gap === 'default' ? defaultGap : config.gap
    const distribute = config.distribution && !['equal','natural'].includes(config.distribution)
    return {
      boxSizing: 'border-box', display: 'flex', flexDirection: config.reverse ? direction + '-reverse' : direction,
      alignItems: config.align ?? props.alignItems ?? (inline ? 'center' : 'stretch'),
      justifyContent: distribute ? config.distribution : config.justify ?? props.justifyContent,
      flexWrap: config.wrap ? 'wrap' : undefined,
      gap: layoutSpacing(gap),
      ...config.rowGap !== 'default' && config.rowGap !== undefined && { rowGap: layoutSpacing(config.rowGap) },
      ...config.columnGap !== 'default' && config.columnGap !== undefined && { columnGap: layoutSpacing(config.columnGap) },
      paddingBlockStart: layoutSpacing(inset.blockStart), paddingBlockEnd: layoutSpacing(inset.blockEnd),
      paddingInlineStart: layoutSpacing(inset.inlineStart), paddingInlineEnd: layoutSpacing(inset.inlineEnd),
      inlineSize: size(config.inlineSize ?? (kind === 'container' ? 'fill' : undefined)),
      blockSize: size(config.blockSize), minInlineSize: size(config.minInlineSize) ?? 0,
      maxInlineSize: size(config.maxInlineSize), minBlockSize: size(config.minBlockSize), maxBlockSize: size(config.maxBlockSize),
      overflow: config.overflow,
    } as CSSProperties
  })
  return { root, style, config: computed(() => resolved.value.config) }
}
