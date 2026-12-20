import { dsPrefix } from '@alma-tokens/tokens/prefix'
import { enableAutoUnmount, mount } from '@vue/test-utils'
import { afterEach, expect, it, vi } from 'vitest'
import {
  Button,
  ButtonGroup,
  IconButton,
  InfoButton,
  Menu,
  SplitButton,
  Toggle,
  ToggleGroup,
} from '../index'

enableAutoUnmount(afterEach)

it('Button exposes independent surface facets and preserves native submit semantics', async () => {
  const wrapper = mount(Button, {
    props: {
      intent: 'danger',
      treatment: 'subtle',
      prominence: 'low',
      radiusStrategy: 'full',
      size: 'xl',
      type: 'submit',
      pressed: false,
    },
    slots: {
      default: 'Delete',
      'leading-slot': '<span>!</span>',
      'trailing-slot': '<span>›</span>',
    },
  })
  expect(wrapper.attributes()).toMatchObject({
    type: 'submit',
    'data-button-intent': 'danger',
    'data-button-treatment': 'subtle',
    'data-button-prominence': 'low',
    'data-button-radius': 'full',
    'aria-pressed': 'false',
  })
  expect(wrapper.classes()).toContain(`${dsPrefix}-button--xl`)
  const slots = wrapper.findAll(`.${dsPrefix}-button__slot`)
  expect(slots.map(slot => slot.attributes('data-slot'))).toEqual(['leading', 'trailing'])
  expect(slots.map(slot => slot.text())).toEqual(['!', '›'])
  expect(slots.every(slot => slot.attributes('aria-hidden') === undefined)).toBe(true)
  await wrapper.setProps({ state: 'disabled', intent: 'debug', prominence: 'low' })
  expect(wrapper.element.disabled).toBe(true)
  expect(wrapper.attributes('data-button-prominence')).toBe('high')
  await wrapper.trigger('click')
  expect(wrapper.emitted('click')).toBeUndefined()
})

it('ButtonGroup labels its native buttons and propagates orientation changes', async () => {
  const wrapper = mount(ButtonGroup, {
    props: { label: 'Alignment' },
    slots: { default: '<button>Left</button><button>Right</button>' },
  })
  expect(wrapper.attributes()).toMatchObject({
    role: 'group',
    'aria-label': 'Alignment',
    'data-orientation': 'horizontal',
  })
  expect(wrapper.findAll('button').map((button) => button.text())).toEqual(['Left', 'Right'])
  await wrapper.setProps({ orientation: 'vertical' })
  expect(wrapper.attributes('data-orientation')).toBe('vertical')
})

it('IconButton uses an accessible label, compact size and native pressed/disabled states', async () => {
  const wrapper = mount(IconButton, {
    props: { label: 'Pin', name: 'check', size: 'xs', pressed: true },
  })
  expect(wrapper.attributes()).toMatchObject({
    'aria-label': 'Pin',
    'aria-pressed': 'true',
    'data-icon-button-size': 'xs',
  })
  expect(wrapper.classes()).toContain(`${dsPrefix}-button--sm`)
  expect(wrapper.find('svg').exists()).toBe(true)
  await wrapper.setProps({ disabled: true, pressed: false })
  expect(wrapper.get('button').element.disabled).toBe(true)
  expect(wrapper.attributes('aria-pressed')).toBe('false')
})

it('InfoButton supplies a click-open tooltip and respects disabled state', async () => {
  const wrapper = mount(InfoButton, {
    props: { label: 'Help' },
    slots: { default: 'More details' },
    attachTo: document.body,
  })
  await wrapper.get('button').trigger('click')
  await vi.waitFor(() =>
    expect(document.body.querySelector('[role=tooltip]')?.textContent).toContain('More details'),
  )
  await wrapper.setProps({ disabled: true })
  expect(wrapper.get('button').element.disabled).toBe(true)
})

it('SplitButton keeps the main action independent from selection and disables an empty menu', async () => {
  const items = [
    { value: 'save', label: 'Save' },
    { value: 'export', label: 'Export' },
  ]
  const wrapper = mount(SplitButton, {
    props: { label: 'Action', items, selectedValue: 'save' },
    attachTo: document.body,
  })
  expect(wrapper.get(`.${dsPrefix}-split-button__main`).text()).toBe('Save')
  await wrapper.get(`.${dsPrefix}-split-button__main`).trigger('click')
  expect(wrapper.emitted('click')).toHaveLength(1)
  expect(wrapper.emitted('select')).toBeUndefined()
  // Exercise the public Menu event forwarded by this wrapper.
  wrapper.getComponent(Menu).vm.$emit('select', items[1]!)
  expect(wrapper.emitted('update:selectedValue')).toEqual([['export']])
  expect(wrapper.emitted('select')).toEqual([[items[1]]])
  await wrapper.setProps({ selectedValue: 'export', items: [{ ...items[1]!, disabled: true }] })
  expect(wrapper.get<HTMLButtonElement>(`.${dsPrefix}-split-button__main`).element.disabled).toBe(true)
  expect(wrapper.get<HTMLButtonElement>(`.${dsPrefix}-split-button__trigger`).element.disabled).toBe(true)
})

it('Toggle emits both boolean transitions and cannot toggle while disabled', async () => {
  const wrapper = mount(Toggle, { slots: { default: 'Bold' } })
  expect(wrapper.attributes('aria-pressed')).toBe('false')
  await wrapper.trigger('click')
  expect(wrapper.attributes('aria-pressed')).toBe('true')
  await wrapper.trigger('click')
  expect(wrapper.emitted('update:modelValue')).toEqual([[true], [false]])
  await wrapper.setProps({ disabled: true })
  await wrapper.trigger('click')
  expect(wrapper.emitted('update:modelValue')).toHaveLength(2)
})

it('ToggleGroup supports multiple selection and preserves disabled options', async () => {
  const wrapper = mount(ToggleGroup, {
    props: {
      label: 'Formatting',
      multiple: true,
      options: [
        { value: 'bold', label: 'Bold' },
        { value: 'italic', label: 'Italic' },
        { value: 'lock', label: 'Locked', disabled: true },
      ],
    },
    attachTo: document.body,
  })
  const [bold, italic, locked] = wrapper.findAll('button')
  await bold!.trigger('click')
  await italic!.trigger('click')
  expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual([['bold', 'italic']])
  expect(locked!.element.disabled).toBe(true)
  await locked!.trigger('click')
  expect(wrapper.emitted('update:modelValue')).toHaveLength(2)
  await bold!.trigger('click')
  expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual([['italic']])
})
