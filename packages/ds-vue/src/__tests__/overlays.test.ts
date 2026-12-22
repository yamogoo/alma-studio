import { dsPrefix } from '@alma-tokens/tokens/prefix'
import { enableAutoUnmount, mount } from '@vue/test-utils'
import { afterEach, expect, it, vi } from 'vitest'
import { h } from 'vue'
import {
  ActionSheet,
  ActionSheetHeader,
  AlertDialog,
  ContextMenu,
  Drawer,
  HoverCard,
  Menu,
  MenuItem,
  Popover,
  Sheet,
  Tooltip,
} from '../index'
import { Menu as ArkMenu } from '@ark-ui/vue/menu'

enableAutoUnmount(afterEach)

const inline = { stubs: { teleport: true } }

it('ActionSheet exposes a titled panel and emits an open model update on close', async () => {
  const wrapper = mount(ActionSheet, {
    props: { title: 'Inspector', open: true, closeLabel: 'Close inspector' },
    slots: { default: 'Content' },
    attachTo: document.body,
  })
  const panel = wrapper.get('[role=dialog]')
  expect(panel.attributes('aria-labelledby')).toBe(
    wrapper.get(`.${dsPrefix}-action-sheet__title`).attributes('id'),
  )
  expect(panel.text()).toContain('Content')
  await wrapper.get('button[aria-label="Close inspector"]').trigger('click')
  expect(wrapper.emitted('update:open')).toEqual([[false]])
})

it('ActionSheetHeader emits close and respects its closable option', async () => {
  const wrapper = mount(ActionSheetHeader, {
    props: { title: 'Edit', subtitle: 'Changes', divider: true },
    slots: { actions: '<button>Apply</button>' },
  })
  expect(wrapper.get('h2').text()).toBe('Edit')
  expect(wrapper.text()).toContain('Changes')
  await wrapper.get('[aria-label="Close panel"]').trigger('click')
  expect(wrapper.emitted('close')).toHaveLength(1)
  await wrapper.setProps({ closable: false })
  expect(wrapper.find('[aria-label="Close panel"]').exists()).toBe(false)
  expect(wrapper.get('button').text()).toBe('Apply')
})

it('AlertDialog distinguishes cancel and confirm and prevents a disabled confirmation', async () => {
  const wrapper = mount(AlertDialog, {
    props: {
      title: 'Delete item?',
      open: true,
      destructive: true,
      confirmLabel: 'Delete',
      disabled: true,
    },
    attachTo: document.body,
    global: inline,
  })
  const dialog = wrapper.get('[role=alertdialog]')
  expect(dialog.text()).toContain('Delete item?')
  const confirm = dialog.findAll('button').find((button) => button.text() === 'Delete')!
  expect(confirm.element.disabled).toBe(true)
  expect(confirm.attributes('data-button-intent')).toBe('danger')
  await confirm.trigger('click')
  expect(wrapper.emitted('confirm')).toBeUndefined()
  await wrapper.setProps({ disabled: false })
  const enabled = wrapper.findAll('button').find((button) => button.text() === 'Delete')!
  expect(enabled.element.disabled).toBe(false)
  await enabled.trigger('click')
  expect(wrapper.emitted('confirm')).toHaveLength(1)
  expect(wrapper.emitted('update:open')).toEqual([[false]])
  await wrapper.setProps({ open: false })
  await wrapper.setProps({ open: true })
  await wrapper
    .findAll('button')
    .find((button) => button.text() === 'Cancel')!
    .trigger('click')
  expect(wrapper.emitted('cancel')).toHaveLength(1)
})

it('Drawer and Sheet forward close requests and preserve their directional placement', async () => {
  const drawer = mount(Drawer, {
    props: { title: 'Options', open: true, closeLabel: 'Done' },
    slots: { default: 'Drawer content' },
    attachTo: document.body,
    global: inline,
  })
  expect(drawer.get('[role=dialog]').text()).toContain('Drawer content')
  expect(drawer.find('[data-side=bottom]').exists()).toBe(true)
  await drawer
    .findAll('button')
    .find((button) => button.text() === 'Done')!
    .trigger('click')
  expect(drawer.emitted('update:open')).toEqual([[false]])
  drawer.unmount()
  const sheet = mount(Sheet, {
    props: { title: 'Settings', side: 'start', open: true },
    slots: { default: 'Sheet content' },
    attachTo: document.body,
    global: inline,
  })
  expect(sheet.get(`.${dsPrefix}-dialog__positioner`).attributes('data-side')).toBe('start')
  expect(sheet.get('[role=dialog]').text()).toContain('Settings')
  await sheet.get('[data-part=close-trigger]').trigger('click')
  expect(sheet.emitted('update:open')).toEqual([[false]])
})

it('Popover links its title and description and exposes the scoped close action', async () => {
  const wrapper = mount(Popover, {
    props: { title: 'Settings', description: 'Configure your project', size: 'sm', open: true },
    slots: {
      trigger: '<button>Open</button>',
      default: ({ close }: { close: () => void }) => h('button', { onClick: close }, 'Apply'),
    },
    attachTo: document.body,
  })
  const panel = wrapper.get(`.${dsPrefix}-floating-panel`)
  expect(panel.attributes('data-popover-size')).toBe('sm')
  expect(wrapper.get(`[id="${panel.attributes('aria-labelledby')}"]`).text()).toBe('Settings')
  expect(wrapper.get(`[id="${panel.attributes('aria-describedby')}"]`).text()).toBe(
    'Configure your project',
  )
  await panel.get('button').trigger('click')
  expect(wrapper.emitted('update:open')).toEqual([[false]])
})

it('HoverCard displays its content only when its controlled open model is enabled', async () => {
  const wrapper = mount(HoverCard, {
    props: { open: false },
    slots: { trigger: '<a href="/profile">Profile</a>', default: 'User details' },
    attachTo: document.body,
  })
  expect(wrapper.find(`.${dsPrefix}-floating-panel`).exists()).toBe(false)
  await wrapper.setProps({ open: true })
  await vi.waitFor(() => expect(wrapper.get(`.${dsPrefix}-floating-panel`).text()).toBe('User details'))
  await wrapper.setProps({ open: false })
  await vi.waitFor(() => expect(wrapper.find(`.${dsPrefix}-floating-panel`).exists()).toBe(false))
})

it('Tooltip associates the custom bubble ID and closes after an outside click', async () => {
  const wrapper = mount(Tooltip, {
    props: { text: 'Tip text', openOnClick: true, bubbleId: 'tip-bubble' },
    slots: { default: '<button>Show</button>' },
    attachTo: document.body,
    global: inline,
  })
  await wrapper.get('button').trigger('click')
  expect(wrapper.emitted('update:open')).toEqual([[true]])
  await vi.waitFor(() => expect(wrapper.get('#tip-bubble').text()).toBe('Tip text'))
  expect(wrapper.get('#tip-bubble').attributes('data-size')).toBe('md')
  await wrapper.setProps({ size: 'sm' })
  expect(wrapper.get('#tip-bubble').attributes('data-size')).toBe('sm')
  expect(wrapper.get('button').attributes('aria-describedby')).toBe('tip-bubble')
  document.body.click()
  expect(wrapper.emitted('update:open')).toEqual([[true], [false]])
})

it('Menu exposes grouped, selected and disabled entries, omits hidden items and emits original item identities', async () => {
  const items = [
    { value: 1, label: 'Open', groupTitle: 'File' },
    { value: 2, label: 'Save', metaLabel: 'Ctrl+S', dividerBefore: true },
    { value: 3, label: 'Locked', disabled: true },
    { value: 4, label: 'Hidden', hidden: true },
  ]
  const wrapper = mount(Menu, {
    props: { items, selectedValue: 2, open: true, menuWidth: 240, label: 'File menu' },
    attachTo: document.body,
    global: inline,
  })
  const content = wrapper.get<HTMLElement>('[role=menu]')
  expect(content.element.style.inlineSize).toBe('240px')
  expect(content.text()).toContain('File')
  expect(content.text()).not.toContain('Hidden')
  const entries = content.findAll('[role=menuitem]')
  expect(entries).toHaveLength(3)
  expect(entries[1]!.attributes('aria-current')).toBe('true')
  expect(entries[2]!.attributes('data-disabled')).toBeDefined()
  const root = wrapper.getComponent(ArkMenu.Root)
  root.vm.$emit('select', { value: '3' })
  root.vm.$emit('select', { value: '4' })
  expect(wrapper.emitted('select')).toBeUndefined()
  root.vm.$emit('select', { value: '2' })
  expect(wrapper.emitted('select')).toEqual([[items[1]]])
})

it('MenuItem distinguishes standalone button selection from embedded item semantics', async () => {
  const wrapper = mount(MenuItem, {
    props: { label: 'Copy', metaLabel: 'Ctrl+C', selected: true, disabled: true },
  })
  expect(wrapper.element.tagName).toBe('BUTTON')
  expect(wrapper.attributes()).toMatchObject({
    'aria-pressed': 'true',
    'data-intent': 'accent',
    type: 'button',
  })
  expect(wrapper.attributes('disabled')).toBeDefined()
  expect(wrapper.text()).toContain('Ctrl+C')
  await wrapper.setProps({ as: 'div' })
  expect(wrapper.element.tagName).toBe('DIV')
  expect(wrapper.attributes('aria-pressed')).toBeUndefined()
  expect(wrapper.attributes('disabled')).toBeUndefined()
})

it('ContextMenu delegates selection to Menu and removes menu semantics for a disabled context target', async () => {
  const item = { value: 'copy', label: 'Copy' }
  const wrapper = mount(ContextMenu, {
    props: { items: [item], label: 'Actions' },
    slots: { default: '<button>Target</button>' },
    attachTo: document.body,
    global: inline,
  })
  expect(wrapper.get('button').attributes('aria-haspopup')).toBe('menu')
  await wrapper.get('button').trigger('contextmenu', { clientX: 10, clientY: 20 })
  expect(wrapper.emitted('update:open')).toEqual([[true]])
  wrapper.getComponent(Menu).vm.$emit('select', item)
  expect(wrapper.emitted('select')).toEqual([[item]])
  await wrapper.setProps({ disabled: true })
  expect(wrapper.get('button').attributes('aria-haspopup')).toBeUndefined()
})
