import { enableAutoUnmount, mount } from '@vue/test-utils'
import { afterEach, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { focusOverlayTrigger, useOverlayNavigation } from './useOverlayNavigation'

enableAutoUnmount(afterEach)
afterEach(() => vi.restoreAllMocks())

it('useOverlayNavigation tracks pointer and keyboard events independently for each overlay', async () => {
  const first = useOverlayNavigation()
  const second = useOverlayNavigation()
  const wrapper = mount(
    defineComponent({
      render: () => h('div', first.navigationListeners, [h('button', 'Option')]),
    }),
  )
  expect(first.navigationInput.value).toBeUndefined()
  expect(second.navigationInput.value).toBeUndefined()

  await wrapper.get('button').trigger('pointerdown')
  expect(first.navigationInput.value).toBe('pointer')
  expect(second.navigationInput.value).toBeUndefined()
  await wrapper.get('button').trigger('keydown', { key: 'ArrowDown' })
  expect(first.navigationInput.value).toBe('keyboard')
  expect(second.navigationInput.value).toBeUndefined()
  await wrapper.get('button').trigger('pointerdown')
  expect(first.navigationInput.value).toBe('pointer')

  second.navigationListeners.onKeydownCapture()
  expect(second.navigationInput.value).toBe('keyboard')
  expect(first.navigationInput.value).toBe('pointer')
  first.navigationInput.value = undefined
  expect(first.navigationInput.value).toBeUndefined()
})

it('focusOverlayTrigger anchors pointer activation to the opener without scrolling', async () => {
  const wrapper = mount(
    defineComponent({
      render: () => h('button', { onClick: focusOverlayTrigger }, [h('span', 'Open')]),
    }),
    { attachTo: document.body },
  )
  const button = wrapper.get('button').element
  const focus = vi.spyOn(button, 'focus')

  await wrapper.get('span').trigger('click', { detail: 1 })
  expect(focus).toHaveBeenCalledWith({ preventScroll: true })
  expect(document.activeElement).toBe(button)
  focus.mockClear()

  await wrapper.get('button').trigger('click', { detail: 0 })
  expect(focus).not.toHaveBeenCalled()
})

it('focusOverlayTrigger safely ignores events without an HTML opener', () => {
  expect(() => focusOverlayTrigger(new MouseEvent('click', { detail: 1 }))).not.toThrow()
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.addEventListener('click', focusOverlayTrigger as EventListener)
  expect(() => svg.dispatchEvent(new MouseEvent('click', { detail: 1 }))).not.toThrow()
})
