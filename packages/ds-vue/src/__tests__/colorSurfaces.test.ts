import { enableAutoUnmount, mount } from '@vue/test-utils'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import ColorSurfaceHls from '../components/forms/color-picker/ColorSurfaceHls.vue'
import ColorSurfaceRgb from '../components/forms/color-picker/ColorSurfaceRgb.vue'
import ColorSurfaceHlsWheel from '../components/forms/color-picker/ColorSurfaceHlsWheel.vue'
import { createWheelGeometry, pointFromAngle } from '../utils/color'

enableAutoUnmount(afterEach)
beforeEach(() => vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null))
afterEach(() => vi.restoreAllMocks())

it('HLS surface maps and clamps pointer coordinates, commits a drag and ignores disabled input', async () => {
  const wrapper = mount(ColorSurfaceHls, {
    props: { hue: 90, saturation: 50, lightness: 50 },
    attachTo: document.body,
  })
  const root = wrapper.element
  vi.spyOn(root, 'getBoundingClientRect').mockReturnValue(new DOMRect(10, 20, 100, 100))
  Object.defineProperties(root, {
    setPointerCapture: { value: vi.fn() },
    hasPointerCapture: { value: vi.fn(() => true) },
    releasePointerCapture: { value: vi.fn() },
  })
  await wrapper.trigger('pointerdown', { pointerId: 1, button: 0, clientX: 35, clientY: 45 })
  expect(wrapper.emitted('change')?.[0]).toEqual([{ saturation: 25, lightness: 75 }])
  await wrapper.trigger('pointermove', { pointerId: 1, clientX: 160, clientY: 150 })
  await wrapper.trigger('pointerup', { pointerId: 1 })
  expect(wrapper.emitted('change')?.at(-1)).toEqual([{ saturation: 100, lightness: 0 }])
  expect(wrapper.emitted('changeEnd')).toHaveLength(1)
  await wrapper.setProps({ disabled: true })
  await wrapper.trigger('pointerdown', { pointerId: 2, button: 0, clientX: 35, clientY: 45 })
  expect(wrapper.emitted('change')).toHaveLength(2)
})

it('RGB surface preserves the starting saturation through a drag and releases its listeners on completion', async () => {
  const wrapper = mount(ColorSurfaceRgb, {
    props: { hue: 180, saturation: 0.7, lightness: 0.5 },
    attachTo: document.body,
  })
  vi.spyOn(wrapper.element, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 100, 100))
  await wrapper.trigger('pointerdown', { button: 0, clientX: 50, clientY: 0 })
  expect(wrapper.emitted('change')?.at(-1)).toEqual([{ h: 179.5, s: 0.7, l: 1 }])
  await wrapper.setProps({ saturation: 0.1 })
  window.dispatchEvent(new PointerEvent('pointermove', { clientX: 100, clientY: 100 }))
  expect(wrapper.emitted('change')?.at(-1)).toEqual([{ h: 359, s: 0.7, l: 0 }])
  window.dispatchEvent(new PointerEvent('pointerup'))
  expect(wrapper.emitted('changeEnd')).toHaveLength(1)
  window.dispatchEvent(new PointerEvent('pointermove', { clientX: 0, clientY: 0 }))
  expect(wrapper.emitted('change')).toHaveLength(2)
})

it('HLS wheel maps a ring drag to the selected hue and emits one completion event', async () => {
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(100)
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(100)
  const wrapper = mount(ColorSurfaceHlsWheel, {
    props: { hue: 0, saturation: 50, lightness: 50 },
    attachTo: document.body,
  })
  await nextTick()
  vi.spyOn(wrapper.get('canvas').element, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(0, 0, 100, 100),
  )
  const geometry = createWheelGeometry(100, 0)
  const radius = (geometry.outerRadius + geometry.innerRadius) / 2
  const point = pointFromAngle(geometry.center, radius, 90)
  await wrapper.trigger('pointerdown', { button: 0, clientX: point.x, clientY: point.y })
  expect(wrapper.emitted('change')?.[0]).toEqual([{ hue: 90 }])
  window.dispatchEvent(new PointerEvent('pointerup'))
  expect(wrapper.emitted('changeEnd')).toHaveLength(1)
})
