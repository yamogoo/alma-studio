import type { WebGLSurface, WebGLSurfaceOptions } from 'simple-liquid-glass/webgl'
import type { LensGeometry } from './material'

// The engine pools contexts and captures per source. Bound per-surface framebuffer allocations too.
const active = new Set<HTMLElement>()
export function reserveSurface(output: HTMLElement) {
  if (active.size >= 16) return
  active.add(output)
  return () => { active.delete(output) }
}
const invalidations = new WeakMap<HTMLElement, Set<WebGLSurface>>()
function invalidate(source: HTMLElement, engine: WebGLSurface) {
  const group = invalidations.get(source)
  if (group) return group.add(engine)
  const pending = new Set([engine])
  invalidations.set(source, pending)
  requestAnimationFrame(() => {
    invalidations.delete(source)
    const first = pending.values().next().value
    void first?.refresh().catch(() => { /* Status callback reports capture failures. */ })
  })
}

export function attachGlass(output: HTMLElement, source: HTMLElement,
  options: (geometry: LensGeometry) => WebGLSurfaceOptions, status: (reason: string) => void) {
  let release: (() => void) | undefined
  let engine: WebGLSurface | undefined
  let stopped = false
  let observer: ResizeObserver | undefined
  let changes: MutationObserver | undefined
  const panel = output.parentElement!
  function refresh() { if (engine) invalidate(source, engine) }
  function destroy() {
    stopped = true
    release?.()
    observer?.disconnect()
    changes?.disconnect()
    document.fonts?.removeEventListener('loadingdone', refresh)
    source.removeEventListener('load', refresh, true)
    if (engine) {
      invalidations.get(source)?.delete(engine)
      engine.destroy()
      engine = undefined
    }
  }
  function fail(reason: string) {
    if (stopped) return
    status(reason)
    destroy()
  }
  function geometry() {
    const style = getComputedStyle(output)
    const radii = [style.borderTopLeftRadius, style.borderTopRightRadius, style.borderBottomRightRadius, style.borderBottomLeftRadius]
    const radius = parseFloat(radii[0])
    if (!Number.isFinite(radius) || !radii.every(r => r === radii[0] && /^\d+(\.\d+)?px$/.test(r)) ||
      getComputedStyle(panel).clipPath !== 'none') return
    return { radius, width: output.offsetWidth, height: output.offsetHeight,
      sourceWidth: source.offsetWidth, sourceHeight: source.offsetHeight }
  }
  function update() {
    if (stopped || !engine) return
    const rect = geometry()
    if (!rect) return fail('unsupported-shape')
    try { engine.update(options(rect)) } catch { fail('update-failed') }
  }
  async function start() {
    release = reserveSurface(output)
    if (!release) return fail('surface-budget')
    const module = await import('simple-liquid-glass/webgl').catch(() => undefined)
    if (!module) return fail('import-failed')
    try {
      const { createWebGLSurface } = module
      if (stopped) return
      const rect = geometry()
      if (!rect) return fail('unsupported-shape')
      engine = createWebGLSurface(output, output, source, options(rect), state => {
        if (stopped) return
        if (state === 'pending' || state === 'active') status(state)
        else queueMicrotask(() => fail(state))
      })
      observer = new ResizeObserver(update)
      observer.observe(output)
      observer.observe(source)
      // The engine tracks source pixels and relative rects. Only external style changes need explicit invalidation.
      changes = new MutationObserver(records => {
        update()
        if (records.some(r => r.target !== panel)) refresh()
      })
      changes.observe(panel, { attributes: true, attributeFilter: ['class', 'data-density', 'style', 'data-button-radius'] })
      for (let parent = source.parentElement; parent; parent = parent.parentElement)
        changes.observe(parent, { attributes: true, attributeFilter: ['data-theme', 'data-density', 'data-alma-theme', 'class', 'style'] })
      document.fonts?.addEventListener('loadingdone', refresh)
      source.addEventListener('load', refresh, true)
    } catch { fail(engine ? 'setup-failed' : 'webgl-unavailable') }
  }
  void start()
  return { destroy, refresh, update }
}
