import QuestionmarkFill300 from 'alma-icons/vue/icons/HelpCircleFill300'
import { dsPrefix } from '@alma-tokens/tokens/prefix'
import { enableAutoUnmount, mount } from '@vue/test-utils'
import { h } from 'vue'
import { afterEach, expect, it, vi } from 'vitest'
import {
  AlmaThemeProvider,
  Button,
  ButtonGroup,
  IconButton,
  InfoButton,
  Menu,
  Separator,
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

it.each(['leading-slot', 'default', 'trailing-slot'])('keeps a nested button independent in %s', async slot => {
  const outer = vi.fn()
  const inner = vi.fn()
  const listeners = (handler: () => void) => ({
    onPointerdown: handler, onPointerup: handler, onClick: handler, onKeydown: handler, onKeyup: handler,
  })
  const group = mount(Button, {
    props: { as: 'div', intent: 'neutral' },
    attrs: listeners(outer),
    slots: {
      [slot]: () => [
        h('span', { class: 'outer-label' }, 'Collection'),
        h(Button, listeners(inner), { default: () => h('span', { class: 'inner-label' }, 'Edit') }),
      ],
    },
  })
  const nested = group.get('.inner-label')
  await nested.trigger('pointerdown')
  await nested.trigger('pointerup')
  await nested.trigger('click')
  await group.get('button').trigger('keydown', { key: 'Enter' })
  await group.get('button').trigger('keyup', { key: 'Enter' })
  expect(inner).toHaveBeenCalledTimes(5)
  expect(outer).not.toHaveBeenCalled()
  await group.get('.outer-label').trigger('click')
  expect(outer).toHaveBeenCalledOnce()
})

it('defaults pressed to false and emits aria-pressed only for toggle semantics', async () => {
  const button = mount(Button, { slots: { default: 'Save' } })
  expect(button.props('pressed')).toBe(false)
  expect(button.attributes('aria-pressed')).toBeUndefined()
  await button.setProps({ pressed: false })
  expect(button.attributes('aria-pressed')).toBe('false')
  await button.setProps({ pressed: true })
  expect(button.attributes('aria-pressed')).toBe('true')
  await button.setProps({ pressed: undefined, state: 'selected' })
  expect(button.attributes('aria-pressed')).toBe('true')
  await button.setProps({ state: 'default' })
  expect(button.props('pressed')).toBe(false)
  expect(button.attributes('aria-pressed')).toBeUndefined()

  const icon = mount(IconButton, { props: { label: 'Settings', name: 'check' } })
  expect(icon.props('pressed')).toBe(false)
  expect(icon.attributes('aria-pressed')).toBeUndefined()
  await icon.setProps({ pressed: false })
  expect(icon.attributes('aria-pressed')).toBe('false')
  await icon.setProps({ pressed: true })
  expect(icon.attributes('aria-pressed')).toBe('true')
  await icon.setProps({ pressed: undefined })
  expect(icon.attributes('aria-pressed')).toBeUndefined()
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

it('InfoButton defaults to a small button with the filled question mark', () => {
  const wrapper = mount(InfoButton)
  expect(wrapper.get('button').attributes('data-icon-button-size')).toBe('sm')
  expect(wrapper.findComponent(QuestionmarkFill300).exists()).toBe(true)
})

it('InfoButton supplies a click-open tooltip and respects disabled state', async () => {
  const wrapper = mount(InfoButton, {
    props: { label: 'Help', size: 'md', tooltipSize: 'sm' },
    slots: { default: 'More details' },
    attachTo: document.body,
  })
  await wrapper.get('button').trigger('click')
  await vi.waitFor(() =>
    expect(document.body.querySelector('[role=tooltip]')?.textContent).toContain('More details'),
  )
  expect(document.body.querySelector('[role=tooltip]')?.getAttribute('data-size')).toBe('sm')
  expect(wrapper.get('button').attributes('data-icon-button-size')).toBe('md')
  await wrapper.setProps({ disabled: true })
  expect(wrapper.get('button').element.disabled).toBe(true)
})

it('SplitButton shares its intent with the vertical separator and both actions', async () => {
  const wrapper = mount(SplitButton, { props: { label: 'Export', items: [{ value: 'css', label: 'CSS' }] } })
  const separator = wrapper.getComponent(Separator)
  expect(separator.attributes('aria-orientation')).toBe('vertical')
  expect(separator.props('intent')).toBe('action')
  expect(separator.attributes('data-tone')).toBe('darker')
  await wrapper.setProps({ intent: 'success', separatorTone: 'lighter' })
  expect(separator.attributes('data-tone')).toBe('lighter')
  expect(wrapper.findAll('button, [role=separator]').map(part => part.attributes('data-intent')))
    .toEqual(['success', 'success', 'success'])
})

it('uses one prominence for both SplitButton actions', async () => {
  const wrapper = mount(SplitButton, {
    props: { label: 'Export', items: [{ value: 'css', label: 'CSS' }] },
  })
  const levels = () => wrapper.findAll('button').map(button => button.attributes('data-button-prominence'))
  for (const prominence of ['low', 'medium', 'high'] as const) {
    await wrapper.setProps({ prominence })
    expect(levels()).toEqual([prominence, prominence])
  }
  await wrapper.setProps({ intent: 'debug', prominence: 'low' })
  expect(levels()).toEqual(['high', 'high'])
})

it('uses the Button theme prominence even when IconButton has a different default', () => {
  const wrapper = mount(AlmaThemeProvider, {
    props: { overrides: { components: { Button: { defaults: { prominence: 'medium' } } } } },
    slots: { default: () => h(SplitButton, { label: 'Export', items: [{ value: 'css', label: 'CSS' }] }) },
  })
  expect(wrapper.findAll('button').map(button => button.attributes('data-button-prominence')))
    .toEqual(['medium', 'medium'])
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
