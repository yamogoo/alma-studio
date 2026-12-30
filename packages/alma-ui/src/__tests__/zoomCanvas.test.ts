import { enableAutoUnmount, mount } from '@vue/test-utils'
import { afterEach, expect, it } from 'vitest'
import { nextTick } from 'vue'
import ZoomCanvas from '../components/layout/zoom-canvas/ZoomCanvas.vue'

enableAutoUnmount(afterEach)

function mountCanvas() {
  const wrapper = mount(ZoomCanvas, {
    props: { label: 'Artboards', padding: 0 },
    slots: { default: '<article>Board</article>' },
  })
  const scene = wrapper.element.firstElementChild as HTMLElement
  Object.defineProperties(wrapper.element, { clientWidth: { value: 600 }, clientHeight: { value: 400 } })
  Object.defineProperties(scene, { offsetWidth: { value: 1200 }, offsetHeight: { value: 1600 } })
  return { wrapper, scene }
}

it('fits slotted content and centres the shorter axis', async () => {
  const { wrapper, scene } = mountCanvas()
  wrapper.vm.fit()
  await nextTick()
  expect(wrapper.vm.zoom).toBe(0.25)
  expect(scene.style.transform).toBe('translate(150px, 0px) scale(0.25)')
})

it('zooms around the pointer and keeps keyboard and wheel panning within the scene', async () => {
  const { wrapper, scene } = mountCanvas()
  wrapper.vm.zoomTo(2, 100, 80)
  await nextTick()
  expect(scene.style.transform).toBe('translate(-100px, -80px) scale(2)')
  await wrapper.trigger('keydown', { key: 'ArrowDown' })
  expect(scene.style.transform).toContain('translate(-100px, -144px)')
  await wrapper.trigger('wheel', { deltaX: 10000, deltaY: 10000 })
  expect(scene.style.transform).toContain('translate(-1800px, -2800px)')
  await wrapper.trigger('keydown', { key: 'Home' })
  expect(scene.style.transform).toContain('translate(0px, 0px)')
})
