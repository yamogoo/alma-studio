import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { describe, expect, it, vi } from 'vitest'
import { createAlmaMotion, milliseconds, MotionProvider, play, useMotionDriver } from './motion'

describe('Vue motion', () => {
  it('keeps SSR static with default and overridden settings', async () => {
    for (const enabled of [true, false]) {
      const app = createSSRApp({
        setup() {
          const { driver } = useMotionDriver()
          return () => h(MotionProvider, { enabled }, () => h('span', driver.value ? 'motion' : 'static'))
        },
      })
      app.use(createAlmaMotion({ enabled }))
      expect(await renderToString(app)).toContain('<span>static</span>')
    }
  })

  it('reads CSS seconds and milliseconds, rejecting invalid durations', () => {
    expect(milliseconds(' 0.25s ')).toBe(250)
    expect(milliseconds('150ms')).toBe(150)
    expect(milliseconds('.2s')).toBe(200)
    for (const invalid of ['-4ms', 'foo', '100', '120msjunk', '']) expect(milliseconds(invalid)).toBe(0)
  })

  it('passes explicit curves and seconds to the driver and tolerates rejected frames', () => {
    const animate = vi.fn(() => { throw new Error('Unsupported animation') })
    const el = document.createElement('div')
    const frames = { opacity: ['0', '1'] }
    expect(play(animate, el, frames, { ms: 0, easing: 'linear' })).toBeUndefined()
    expect(play(animate, el, frames, { ms: 200, easing: 'steps(2)' })).toBeUndefined()
    expect(animate).not.toHaveBeenCalled()
    expect(play(animate, el, frames, { ms: 200, easing: 'cubic-bezier(0, 0, .2, 1)' })).toBeUndefined()
    expect(animate).toHaveBeenCalledWith(el, frames, { duration: 0.2, ease: [0, 0, 0.2, 1] })
  })
})
