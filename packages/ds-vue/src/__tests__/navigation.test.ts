import { dsPrefix } from '@alma-tokens/tokens/prefix'
import { enableAutoUnmount, mount } from '@vue/test-utils'
import { afterEach, expect, it, vi } from 'vitest'
import { h } from 'vue'
import {
  Breadcrumb,
  Command,
  HistoryPanel,
  MainMenu,
  MainMenuItem,
  Menu,
  Menubar,
  NavigationMenu,
} from '../index'

enableAutoUnmount(afterEach)

it('Breadcrumb exposes previous links and marks only the final item as the current page', () => {
  const wrapper = mount(Breadcrumb, {
    props: {
      label: 'Location',
      items: [
        { label: 'Home', href: '/' },
        { label: 'Projects', href: '/projects' },
        { label: 'Alma', href: '/projects/alma' },
      ],
    },
  })
  expect(wrapper.get('nav').attributes('aria-label')).toBe('Location')
  expect(wrapper.findAll('a').map((link) => link.attributes('href'))).toEqual(['/', '/projects'])
  expect(wrapper.get('[aria-current=page]').text()).toBe('Alma')
  expect(wrapper.findAll('[aria-current=page]')).toHaveLength(1)
})

it('HistoryPanel emits enabled undo and redo actions and updates native disabled states', async () => {
  const wrapper = mount(HistoryPanel, { props: { canUndo: true, canRedo: false, size: 'sm' } })
  const undo = wrapper.get<HTMLButtonElement>('button[aria-label=Undo]')
  const redo = wrapper.get<HTMLButtonElement>('button[aria-label=Redo]')
  expect(redo.element.disabled).toBe(true)
  await undo.trigger('click')
  await redo.trigger('click')
  expect(wrapper.emitted('undo')).toHaveLength(1)
  expect(wrapper.emitted('redo')).toBeUndefined()
  await wrapper.setProps({ canUndo: false, canRedo: true })
  expect(undo.element.disabled).toBe(true)
  await redo.trigger('click')
  expect(wrapper.emitted('redo')).toHaveLength(1)
})

it('MainMenu renders navigable items and preserves the active page, disabled state and custom icon', () => {
  const wrapper = mount(MainMenu, {
    slots: {
      default: () => [
        h(MainMenuItem, { label: 'Home', active: true }, { 'leading-slot': () => h('span', { 'aria-hidden': 'true' }, 'H') }),
        h(MainMenuItem, { label: 'Settings', disabled: true }),
      ],
    },
  })
  expect(wrapper.element.tagName).toBe('NAV')
  const [home, settings] = wrapper.findAll('button')
  expect(home!.attributes('aria-current')).toBe('page')
  expect(home!.attributes('aria-pressed')).toBe('true')
  expect(home!.get('[aria-hidden=true]').text()).toBe('H')
  expect(settings!.element.disabled).toBe(true)
  expect(settings!.attributes('aria-current')).toBeUndefined()
})

it('Command filters hidden and unmatched commands, skips disabled results and emits selection after closing', async () => {
  const items = [
    { value: 'open', label: 'Open project' },
    { value: 'close', label: 'Close project', disabled: true },
    { value: 'hidden', label: 'Hidden project', hidden: true },
  ]
  const wrapper = mount(Command, {
    props: { title: 'Commands', open: true, items },
    attachTo: document.body,
    global: { stubs: { teleport: true } },
  })
  const search = wrapper.get('input[type=search]')
  await search.setValue('close')
  expect(wrapper.get(`.${dsPrefix}-command__results`).text()).toBe('Close project')
  expect(wrapper.get(`.${dsPrefix}-command__results button`).attributes('disabled')).toBeDefined()
  await search.setValue('missing')
  expect(wrapper.get('[role=status]').text()).toBe('No commands found')
  await search.setValue('project')
  expect(wrapper.get(`.${dsPrefix}-command__results`).text()).not.toContain('Hidden')
  await search.trigger('keydown', { key: 'ArrowDown' })
  expect(document.activeElement?.textContent).toBe('Open project')
  await wrapper.get(`.${dsPrefix}-command__results button:not(:disabled)`).trigger('click')
  expect(wrapper.emitted('update:open')).toEqual([[false]])
  expect(wrapper.emitted('select')).toEqual([[items[0]]])
})

it('Menubar moves roving tabindex with keyboard navigation and forwards the owning group', async () => {
  const groups = [
    { id: 'file', label: 'File', items: [{ value: 'open', label: 'Open' }] },
    { id: 'edit', label: 'Edit', items: [{ value: 'copy', label: 'Copy' }] },
  ]
  const wrapper = mount(Menubar, {
    props: { label: 'Application', groups },
    attachTo: document.body,
  })
  const triggers = wrapper.findAll('[role=menuitem]')
  expect(triggers.map((trigger) => trigger.attributes('tabindex'))).toEqual(['0', '-1'])
  await triggers[0]!.trigger('keydown', { key: 'ArrowRight' })
  expect(triggers.map((trigger) => trigger.attributes('tabindex'))).toEqual(['-1', '0'])
  expect(document.activeElement).toBe(triggers[1]!.element)
  wrapper.findAllComponents(Menu)[1]!.vm.$emit('select', groups[1]!.items[0]!)
  expect(wrapper.emitted('select')).toEqual([[groups[1]!.items[0], groups[1]]])
})

it('NavigationMenu names its group triggers and reveals link destinations and active link state', async () => {
  const wrapper = mount(NavigationMenu, {
    props: {
      label: 'Website',
      groups: [
        {
          value: 'docs',
          label: 'Documentation',
          links: [
            { label: 'Guide', href: '/guide', current: true },
            { label: 'API', href: '/api' },
          ],
        },
      ],
    },
    attachTo: document.body,
  })
  const trigger = wrapper.get('button')
  expect(trigger.text()).toBe('Documentation')
  await trigger.trigger('click')
  await vi.waitFor(() => expect(wrapper.get('a[href="/guide"]').text()).toBe('Guide'))
  expect(wrapper.get('a[href="/api"]').text()).toBe('API')
  expect(wrapper.get('a[href="/guide"]').attributes('aria-current')).toBe('page')
  expect(wrapper.get('a[href="/api"]').attributes('aria-current')).toBeUndefined()
})
