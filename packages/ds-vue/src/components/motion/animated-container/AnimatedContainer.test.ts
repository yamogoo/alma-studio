import { dsPrefix } from '@alma-tokens/tokens/prefix'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createSSRApp, h, nextTick } from 'vue'
import { renderToString } from 'vue/server-renderer'
import AnimatedContainer from './AnimatedContainer.vue'

let size = { width: 300, height: 100 }
let notify: ResizeObserverCallback
const disconnect = vi.fn()
let change: EventListener
let matches = false
beforeEach(() => {
  size = { width: 300, height: 100 }
  matches = false
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(callback: ResizeObserverCallback) {
        notify = callback
      }
      observe() {}
      disconnect = disconnect
    },
  )
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    callback(0)
    return 1
  })
  vi.stubGlobal('cancelAnimationFrame', vi.fn())
  vi.stubGlobal('matchMedia', () => ({
    get matches() {
      return matches
    },
    addEventListener: (_: string, cb: EventListener) => {
      change = cb
    },
    removeEventListener: vi.fn(),
  }))
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: HTMLElement,
  ) {
    return {
      ...size,
      height:
        this.classList.contains(`${dsPrefix}-animated-container`) && this.style.height
          ? Number.parseFloat(this.style.height)
          : size.height,
      x: 0,
      y: 0,
      top: 0,
      left: 0,
      bottom: size.height,
      right: size.width,
      toJSON() {},
    }
  })
})
afterEach(() => {
  document.body.innerHTML = ''
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})
const attach = (props = {}) =>
  mount(AnimatedContainer, {
    attachTo: document.body,
    props: { duration: 320, ...props },
    slots: { default: '<p>Content</p>' },
  })
async function resize(width: number, height: number) {
  size = { width, height }
  notify([], {} as ResizeObserver)
  await nextTick()
}
function end(el: Element) {
  const event = new Event('transitionend', { bubbles: true })
  Object.defineProperty(event, 'propertyName', { value: 'height' })
  el.dispatchEvent(event)
}
describe('AnimatedContainer', () => {
  it('renders natural SSR markup and hydrates without size locks or warnings', async () => {
    const html = await renderToString(
      createSSRApp({ render: () => h(AnimatedContainer, {}, () => h('p', 'SSR content')) }),
    )
    expect(html).toContain('SSR content')
    expect(html).not.toContain('height:')
    const host = document.createElement('div')
    host.innerHTML = html
    document.body.append(host)
    const warning = vi.spyOn(console, 'warn')
    const app = createSSRApp({
      render: () => h(AnimatedContainer, {}, () => h('p', 'SSR content')),
    })
    app.mount(host)
    expect(warning).not.toHaveBeenCalled()
    expect(host.querySelector('p')?.textContent).toBe('SSR content')
    app.unmount()
  })
  it('animates observed content growth and restores natural sizing', async () => {
    const wrapper = attach()
    await resize(300, 240)
    expect(wrapper.element.style.height).toBe('240px')
    expect(wrapper.emitted('transition-start')).toHaveLength(1)
    end(wrapper.element)
    await nextTick()
    expect(wrapper.element.style.height).toBe('')
    expect(wrapper.emitted('transition-end')).toHaveLength(1)
    wrapper.unmount()
  })
  it('cancels an interrupted resize and commits only the latest destination', async () => {
    const wrapper = attach()
    await resize(300, 240)
    await resize(300, 140)
    expect(wrapper.emitted('transition-cancel')).toHaveLength(1)
    expect(wrapper.element.style.height).toBe('140px')
    end(wrapper.element)
    expect(wrapper.emitted('transition-end')).toHaveLength(1)
    wrapper.unmount()
  })
  it.each(['width', 'both'] as const)(
    'supports %s without locking other axes after cancellation',
    async (animateSize) => {
      const wrapper = attach({ animateSize })
      await resize(450, 240)
      expect(wrapper.element.style.width).toBe('450px')
      if (animateSize === 'both') expect(wrapper.element.style.height).toBe('240px')
      await wrapper.setProps({ animateSize: 'height', disabled: true })
      expect(wrapper.element.style.width).toBe('')
      expect(wrapper.element.style.height).toBe('')
      wrapper.unmount()
    },
  )
  it.each([{ disabled: true }, { duration: 0 }])(
    'keeps natural size when motion is disabled: %o',
    async (props) => {
      const wrapper = attach(props)
      await resize(300, 240)
      expect(wrapper.element.style.height).toBe('')
      expect(wrapper.emitted('transition-start')).toBeUndefined()
      wrapper.unmount()
    },
  )
  it('responds to reduced-motion changes during a transition', async () => {
    const wrapper = attach()
    await resize(300, 240)
    matches = true
    change(new Event('change'))
    await nextTick()
    expect(wrapper.element.style.height).toBe('')
    await resize(300, 160)
    expect(wrapper.element.style.height).toBe('')
    wrapper.unmount()
  })
  it('ignores hidden zero measurements and disconnects on unmount', async () => {
    const wrapper = attach()
    await resize(0, 0)
    expect(wrapper.emitted('transition-start')).toBeUndefined()
    wrapper.unmount()
    expect(disconnect).toHaveBeenCalled()
  })
})
