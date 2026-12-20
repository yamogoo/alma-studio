import { dsPrefix } from '@alma-tokens/tokens/prefix'
import { h, nextTick } from 'vue'
import { expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import Tabs from './Tabs.vue'
import Tab from './Tab.vue'

it('composes the Tab primitive with group size, native disabled state and both content slots', async () => {
  const tabs = mount(Tabs, {
    props: {
      modelValue: 'a',
      label: 'Sections',
      size: 'xl',
      items: [
        { value: 'a', label: 'Overview' },
        { value: 'b', label: 'Disabled', disabled: true },
      ],
    },
    slots: { 'leading-slot': () => h('svg', { 'aria-hidden': 'true' }), 'trailing-slot': () => h('span', '12') },
    attachTo: document.body,
  })
  expect(tabs.findAllComponents(Tab)).toHaveLength(2)
  expect(tabs.get('[role=tab]').classes()).toContain(`${dsPrefix}-tab--xl`)
  expect(tabs.get('[role=tab]').findAll(`.${dsPrefix}-tab__slot`)).toHaveLength(2)
  expect(tabs.get('[role=tab]').get('[data-slot=trailing]').text()).toBe('12')
  expect(tabs.get('[role=tab]').findAll('[aria-hidden=true]')).toHaveLength(1)
  const disabled = tabs.findAll('button')[1]!
  expect(disabled.attributes()).toHaveProperty('disabled')
  await disabled.trigger('click')
  expect(tabs.emitted('update:modelValue')).toBeUndefined()
  await tabs.setProps({ size: 'lg' })
  expect(tabs.get('[role=tab]').classes()).toContain(`${dsPrefix}-tab--lg`)
  tabs.unmount()
})

for (const scrollMode of ['scroll-only', 'first-visible'] as const)
  it(`snaps without stealing focus and uses ${scrollMode} selection semantics`, async () => {
    const tabs = mount(Tabs, {
      props: {
        modelValue: 'a',
        label: 'Sections',
        scrollMode,
        items: [
          { value: 'a', label: 'First' },
          { value: 'disabled', label: 'Disabled', disabled: true },
          { value: 'b', label: 'Second' },
        ],
      },
      attachTo: document.body,
    })
    const list = tabs.get('[role=tablist]')
    Object.defineProperty(list.element, 'clientWidth', { value: 200 })
    Object.defineProperty(list.element, 'scrollWidth', { value: 600 })
    list.element.getBoundingClientRect = () => new DOMRect(0, 0, 200, 40)
    const scrollTo = vi.fn()
    list.element.scrollTo = scrollTo
    const triggers = tabs.findAll<HTMLButtonElement>('[role=tab]')
    triggers[0]!.element.focus()
    triggers.forEach((trigger, index) => {
      // The disabled item is closest, and must never be selected by scrolling.
      trigger.element.getBoundingClientRect = () => new DOMRect([-220, 0, 10][index], 0, 180, 40)
    })
    // Layout/focus restoration can dispatch scroll too; it must not select a tab.
    await list.trigger('scroll')
    await list.trigger('scrollend')
    expect(tabs.emitted('update:modelValue')).toBeUndefined()
    scrollTo.mockClear()
    await list.trigger('wheel', { deltaX: 100 })
    await list.trigger('scroll')
    await list.trigger('scrollend')
    expect(scrollTo).toHaveBeenCalledWith({ left: 10, behavior: 'instant' })
    expect(document.activeElement).toBe(triggers[0]!.element)
    if (scrollMode === 'first-visible') {
      expect(tabs.emitted('update:modelValue')?.[0]).toEqual(['b'])
      expect(tabs.emitted('valueChange')?.[0]).toEqual([
        { value: 'b', source: 'scroll', direction: 1 },
      ])
    } else expect(tabs.emitted('update:modelValue')).toBeUndefined()
    await tabs.setProps({ scrollSuspended: true })
    await list.trigger('scroll')
    await list.trigger('scrollend')
    expect(tabs.emitted('update:modelValue')?.length ?? 0).toBe(
      scrollMode === 'first-visible' ? 1 : 0,
    )
    tabs.unmount()
  })

it('aligns an existing non-first selection when enabling first-visible on a list that fits', async () => {
  const tabs = mount(Tabs, {
    props: {
      modelValue: 'b',
      label: 'Sections',
      items: ['a', 'b', 'c'].map((value) => ({ value, label: value })),
    },
    attachTo: document.body,
  })
  const list = tabs.get('[role=tablist]')
  Object.defineProperty(list.element, 'clientWidth', { value: 300 })
  Object.defineProperty(list.element, 'scrollWidth', {
    get: () =>
      Math.max(
        300,
        parseFloat(tabs.get(`.${dsPrefix}-tabs__scroll-end`).attributes('style')!.slice(6)) + 1,
      ),
  })
  list.element.getBoundingClientRect = () => new DOMRect(0, 0, 300, 40)
  list.element.scrollTo = vi.fn((options?: ScrollToOptions | number) => {
    list.element.scrollLeft = typeof options === 'object' ? (options.left ?? 0) : (options ?? 0)
  })
  tabs.findAll('[role=tab]').forEach((trigger, index) => {
    trigger.element.getBoundingClientRect = () =>
      new DOMRect(index * 100 - list.element.scrollLeft, 0, 100, 40)
  })
  await tabs.setProps({ scrollMode: 'first-visible' })
  await nextTick()
  expect(list.element.scrollLeft).toBe(100)
  expect(tabs.emitted('update:modelValue')).toBeUndefined()
  tabs.unmount()
})

it('reports the backwards scroll direction independently of the selected value', async () => {
  const tabs = mount(Tabs, {
    props: {
      modelValue: 'b',
      label: 'Sections',
      scrollMode: 'first-visible',
      items: ['a', 'b'].map((value) => ({ value, label: value })),
    },
    attachTo: document.body,
  })
  const list = tabs.get('[role=tablist]')
  Object.defineProperty(list.element, 'clientWidth', { value: 200 })
  list.element.getBoundingClientRect = () => new DOMRect(0, 0, 200, 40)
  tabs.findAll('[role=tab]').forEach((trigger, index) => {
    trigger.element.getBoundingClientRect = () => new DOMRect(index * 200, 0, 180, 40)
  })
  await list.trigger('wheel', { deltaX: -120 })
  await list.trigger('scroll')
  await list.trigger('scrollend')
  expect(tabs.emitted('valueChange')?.[0]).toEqual([
    { value: 'a', source: 'scroll', direction: -1 },
  ])
  tabs.unmount()
})

for (const scrollMode of ['scroll-only', 'first-visible'] as const)
  it(`limits a fast swipe to the adjacent enabled tab in ${scrollMode}`, async () => {
    const tabs = mount(Tabs, {
      props: {
        modelValue: 'a',
        label: 'Sections',
        scrollMode,
        items: ['a', 'b', 'c', 'd'].map((value) => ({ value, label: value })),
      },
      attachTo: document.body,
    })
    const list = tabs.get('[role=tablist]')
    Object.defineProperty(list.element, 'clientWidth', { value: 100 })
    Object.defineProperty(list.element, 'scrollWidth', { value: 400 })
    list.element.getBoundingClientRect = () => new DOMRect(0, 0, 100, 40)
    list.element.scrollTo = vi.fn((options?: ScrollToOptions | number) => {
      list.element.scrollLeft = typeof options === 'object' ? (options.left ?? 0) : (options ?? 0)
    })
    tabs.findAll('[role=tab]').forEach((trigger, index) => {
      trigger.element.getBoundingClientRect = () =>
        new DOMRect(index * 100 - list.element.scrollLeft, 0, 100, 40)
    })
    await list.trigger('touchstart')
    list.element.scrollLeft = 260
    await list.trigger('scroll')
    await list.trigger('touchend')
    await list.trigger('scrollend')
    expect(list.element.scrollLeft).toBe(100)
    expect(tabs.emitted('update:modelValue')?.[0]).toEqual(
      scrollMode === 'first-visible' ? ['b'] : undefined,
    )
    tabs.unmount()
  })

it('supports an external carousel panel and host attributes while preserving native tab semantics', async () => {
  const tabs = mount(Tabs, {
    props: {
      modelValue: 'a',
      label: 'Areas',
      size: 'xl',
      listOnly: true,
      panelId: 'external-panel',
      ids: { trigger: (value) => `area-${value}` },
      listAttributes: { 'data-area-list': '' },
      tabAttributes: (_item, index) => ({ 'data-index': index }),
      items: [
        { value: 'a', label: 'Chemistry' },
        { value: 'b', label: 'Energy' },
      ],
    },
    attachTo: document.body,
  })
  expect(tabs.get('[role=tablist]').attributes()).toHaveProperty('data-area-list')
  expect(tabs.find('[role=tabpanel]').exists()).toBe(false)
  const triggers = tabs.findAll('[role=tab]')
  expect(triggers[0]!.attributes('id')).toBe('area-a')
  expect(triggers[0]!.attributes('aria-controls')).toBe('external-panel')
  expect(triggers[1]!.attributes('data-index')).toBe('1')
  await triggers[1]!.trigger('click')
  await nextTick()
  expect(tabs.emitted('update:modelValue')?.[0]).toEqual(['b'])
  tabs.unmount()
})
