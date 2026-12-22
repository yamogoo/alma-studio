import {
  computed, defineComponent, inject, onBeforeUnmount, onMounted, provide, ref, shallowRef,
  toValue, watch, watchEffect, type ObjectDirective, type InjectionKey, type MaybeRefOrGetter, type Plugin,
} from 'vue'
import { dsPrefix } from '@alma-tokens/tokens/prefix'

type Flag = MaybeRefOrGetter<boolean>
const enabledKey: InjectionKey<Flag> = Symbol('alma-motion')

export function useMotionEnabled() {
  const enabled = inject(enabledKey, true)
  return computed(() => toValue(enabled))
}

/** Disable the JS driver without removing CSS feedback. Scoped to one Vue app. */
export function createAlmaMotion({ enabled = true }: { enabled?: Flag } = {}): Plugin {
  return { install(app) { app.provide(enabledKey, enabled) } }
}

export const MotionProvider = defineComponent({
  name: 'MotionProvider',
  props: { enabled: { type: Boolean, required: true } },
  setup(props, { slots }) {
    provide(enabledKey, () => props.enabled)
    return () => slots.default?.()
  },
})

type Animate = typeof import('motion/mini').animate
export type Playback = ReturnType<Animate>
let loading: Promise<Animate | undefined> | undefined
function loadDriver() {
  return loading ??= import('motion/mini').then(module => module.animate).catch(() => undefined)
}

/** CSS runs while the async chunk loads, on unsupported clients and on import failure. */
export function useMotionDriver(allowed: Flag = true) {
  const enabled = useMotionEnabled()
  const mounted = ref(false)
  const reduced = ref(false)
  const animate = shallowRef<Animate>()
  const requested = computed(() => mounted.value && toValue(enabled) && toValue(allowed) && !reduced.value)
  let media: MediaQueryList | undefined
  const sync = () => { reduced.value = !!media?.matches }
  onMounted(() => {
    media = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    sync()
    media?.addEventListener('change', sync)
    mounted.value = true
  })
  watch(requested, async active => {
    if (!active || typeof Element.prototype.animate !== 'function') return
    const driver = await loadDriver()
    if (requested.value) animate.value = driver
  }, { flush: 'sync' })
  onBeforeUnmount(() => {
    mounted.value = false
    media?.removeEventListener('change', sync)
  })
  return { reduced, driver: computed(() => requested.value ? animate.value : undefined) }
}

export function milliseconds(value: string) {
  const parsed = /^(\d*\.?\d+)(ms|s)$/.exec(value.trim())
  return parsed ? Number(parsed[1]) * (parsed[2] === 's' ? 1000 : 1) : 0
}

export function timing(el: Element, pattern: string) {
  const css = getComputedStyle(el)
  const key = '--' + dsPrefix + '-motion-pattern-' + pattern
  return {
    ms: milliseconds(css.getPropertyValue(key + '-duration')),
    easing: css.getPropertyValue(key + '-easing').trim(),
  }
}

function motionEase(value: string) {
  if (value === 'linear') return 'linear'
  const match = /^cubic-bezier\(([^)]+)\)$/.exec(value)
  const points = match?.[1]?.split(',').map(Number)
  if (points?.length === 4 && points.every(Number.isFinite) &&
      points[0]! >= 0 && points[0]! <= 1 && points[2]! >= 0 && points[2]! <= 1) {
    return points as [number, number, number, number]
  }
}

/** Unsupported CSS curves (e.g. steps()) are left to the CSS path. */
export function play(
  animate: Animate | undefined,
  el: HTMLElement,
  frames: Record<string, string[]>,
  { ms, easing }: { ms: number; easing: string },
  loop?: 'loop' | 'reverse',
) {
  const ease = motionEase(easing)
  if (!animate || !ease || !Number.isFinite(ms) || ms <= 0) return
  try {
    return animate(el, frames, {
      duration: ms / 1000, ease,
      ...(loop && { repeat: Infinity, repeatType: loop }),
    })
  } catch {
    // Some webviews expose animate() but reject particular properties or options.
    return undefined
  }
}

/** Measure the currently visible frame before updating the underlying CSS target.
 * The stylesheet always owns the resting position, including after interruption. */
export function useSelectionMotion(properties: ('transform' | 'width' | 'height')[]) {
  const { driver, reduced } = useMotionDriver()
  let active: (() => void) | undefined
  function reset() {
    active?.()
    active = undefined
  }
  watch(driver, reset, { flush: 'sync' })
  onBeforeUnmount(reset)
  return function move(el: HTMLElement, apply: () => void, snap = false) {
    const immediate = snap || reduced.value
    const animate = !immediate && driver.value
    const style = getComputedStyle(el)
    const from = animate ? properties.map(key => style[key]) : []
    reset()
    if (immediate || animate) el.style.transition = 'none'
    apply()
    if (!immediate && !animate) return
    const frames: Record<string, string[]> = {}
    for (const [index, key] of properties.entries()) {
      const target = style[key]
      if (animate && target !== from[index]) frames[key] = [from[index]!, target]
    }
    if (animate && Object.keys(frames).length) {
      const playback = play(animate, el, frames, timing(el, 'selection-move'))
      if (playback) {
        const cleanup = () => {
          playback.cancel()
          for (const key of properties) el.style[key] = ''
          el.style.transition = ''
        }
        active = cleanup
        playback.finished.then(() => {
          if (active === cleanup) reset()
        })
        return
      }
      // Replay from the captured frame with native transitions on driver failure.
      properties.forEach((key, i) => { el.style[key] = from[i]! })
      void el.offsetWidth
      el.style.transition = ''
      for (const key of properties) el.style[key] = ''
    } else {
      el.style.transition = ''
    }
  }
}

export function useMotionLoop(
  pattern: 'loading-spin' | 'loading-pending' | 'decoration-loop',
  { running = true, paused = false, duration }: {
    running?: Flag
    paused?: Flag
    duration?: () => number | undefined
  } = {},
): ObjectDirective<HTMLElement> {
  const { driver } = useMotionDriver(running)
  const element = shallowRef<HTMLElement>()
  const animation = shallowRef<Playback>()
  watchEffect(onCleanup => {
    const el = element.value
    if (!el || !driver.value) return
    const options = timing(el, pattern)
    const ms = duration?.()
    if (ms !== undefined && ms > 0 && Number.isFinite(ms)) options.ms = ms
    const frames: Record<string, string[]> = {}
    if (pattern === 'loading-spin') frames.transform = ['rotate(0turn)', 'rotate(1turn)']
    if (pattern === 'loading-pending') frames.backgroundPosition = ['0% 0%', '100% 0%']
    if (pattern === 'decoration-loop') frames['--' + dsPrefix + '-beam-progress'] = ['0%', '100%']
    const playback = play(driver.value, el, frames, options,
      pattern === 'loading-pending' ? 'reverse' : 'loop')
    if (!playback) return
    const original = el.style.animationName
    el.style.animationName = 'none'
    animation.value = playback
    onCleanup(() => {
      playback.cancel()
      animation.value = undefined
      el.style.animationName = original
    })
  }, { flush: 'post' })
  watchEffect(() => {
    if (toValue(paused)) animation.value?.pause()
    else animation.value?.play()
  })
  return {
    mounted(el) { element.value = el },
    beforeUnmount() { element.value = undefined },
  }
}
