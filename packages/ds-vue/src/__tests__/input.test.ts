import { expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import type { Component } from 'vue'
import Input from '../components/forms/input/Input.vue'
import TextInput from '../components/forms/text-input/TextInput.vue'
import PasswordInput from '../components/forms/password-input/PasswordInput.vue'
import NumberInput from '../components/forms/number-input/NumberInput.vue'
import ColorInput from '../components/forms/color-input/ColorInput.vue'
import ColorPicker from '../components/forms/color-picker/ColorPicker.vue'
import SearchInput from '../components/forms/search-input/SearchInput.vue'
import SearchField from '../components/forms/search-input/SearchField.vue'
import OpacityInput from '../components/forms/opacity-input/OpacityInput.vue'
import InputGroup from '../components/forms/input-group/InputGroup.vue'

const aliases: { name: string; component: Component; props?: Record<string, unknown> }[] = [
  { name: 'TextInput', component: TextInput },
  { name: 'PasswordInput', component: PasswordInput, props: { showLabel: 'Show', hideLabel: 'Hide' } },
  { name: 'NumberInput', component: NumberInput },
  { name: 'ColorInput', component: ColorInput },
  { name: 'SearchInput', component: SearchInput },
  { name: 'SearchField', component: SearchField, props: { modelValue: '' } },
  { name: 'OpacityInput', component: OpacityInput, props: { modelValue: 0.5 } },
  { name: 'InputGroup', component: InputGroup },
]

it.each(aliases)('$name exposes and forwards the shared Input size', async ({ component, props }) => {
  const v = mount(component, { props })
  expect(v.attributes('data-size')).toBe('md')
  for (const size of ['sm', 'lg', 'md'] as const) {
    await v.setProps({ size })
    expect(v.props('size')).toBe(size)
    expect(v.attributes('data-size')).toBe(size)
  }
  v.unmount()
})

it('forwards native input attributes, events and native ref methods with controlled updates', async () => {
  const v = mount(Input, {
    props: { modelValue: 'a' },
    attrs: {
      id: 'field',
      name: 'email',
      type: 'email',
      autocomplete: 'email',
      required: true,
      'aria-describedby': 'help',
    },
    attachTo: document.body,
  })
  expect(v.get('input').attributes()).toMatchObject({
    id: 'field',
    name: 'email',
    type: 'email',
    autocomplete: 'email',
    'aria-describedby': 'help',
  })
  v.vm.focus()
  expect(document.activeElement).toBe(v.get('input').element)
  await v.get('input').setValue('b')
  expect(v.emitted('update:modelValue')?.at(-1)).toEqual(['b'])
  await v.setProps({ modelValue: 'c' })
  expect(v.get('input').element.value).toBe('c')
  v.vm.blur()
  expect(document.activeElement).not.toBe(v.get('input').element)
  expect(v.vm.input).toBe(v.get('input').element)
  v.unmount()
})
it('keeps uncontrolled content and allows filled, invalid and focus simultaneously', async () => {
  const v = mount(Input, {
    props: { defaultValue: 'initial', invalid: true },
    attachTo: document.body,
  })
  await v.get('input').setValue('edited')
  v.vm.focus()
  expect(v.attributes('data-filled')).toBe('true')
  expect(v.attributes('data-invalid')).toBe('true')
  expect(v.get('input').attributes('aria-invalid')).toBe('true')
  expect(v.get('input').element.value).toBe('edited')
  v.unmount()
})
it('TextInput clears through the shared input, respects read-only/disabled native flags', async () => {
  const v = mount(TextInput, {
    props: { defaultValue: 'kept', clearLabel: 'Clear' },
    attrs: { readonly: '' },
  })
  expect(v.get('button').attributes('disabled')).toBeDefined()
  v.unmount()
  const editable = mount(TextInput, { props: { defaultValue: 'kept', clearLabel: 'Clear' } })
  await editable.get('button').trigger('click')
  expect(editable.get('input').element.value).toBe('')
  expect(editable.emitted('update:modelValue')?.at(-1)).toEqual([''])
  editable.unmount()
})
it('PasswordInput reveals the same native node without changing value or autocomplete', async () => {
  const v = mount(PasswordInput, {
    props: { modelValue: 'secret', showLabel: 'Show', hideLabel: 'Hide' },
    attrs: { autocomplete: 'current-password' },
  })
  const node = v.get('input').element
  await v.get('button').trigger('click')
  expect(v.get('input').element).toBe(node)
  expect(node.type).toBe('text')
  expect(node.value).toBe('secret')
  expect(node.autocomplete).toBe('current-password')
  expect(v.get('button').attributes('aria-label')).toBe('Hide')
  v.unmount()
})
it('NumberInput preserves native min/max/step and emits finite numbers or empty values', async () => {
  const v = mount(NumberInput, { attrs: { min: -10, max: 10, step: 0.5 } })
  await v.get('input').setValue('-2.5')
  expect(v.emitted('update:modelValue')?.at(-1)).toEqual([-2.5])
  await v.get('input').setValue('')
  expect(v.emitted('update:modelValue')?.at(-1)).toEqual([''])
  expect(v.get('input').attributes()).toMatchObject({
    type: 'number',
    min: '-10',
    max: '10',
    step: '0.5',
  })
  v.unmount()
})
it('NumberInput steps within native bounds and disables both buttons when read-only', async () => {
  const v = mount(NumberInput, { props: { defaultValue: 0.5, size: 'sm' }, attrs: { min: 0, max: 1, step: 0.5 } })
  const increase = v.get<HTMLButtonElement>('[aria-label="Increase value"]')
  const decrease = v.get<HTMLButtonElement>('[aria-label="Decrease value"]')
  await increase.trigger('click')
  expect(v.emitted('update:modelValue')?.at(-1)).toEqual([1])
  expect(increase.element.disabled).toBe(true)
  await increase.trigger('click')
  expect(v.emitted('update:modelValue')).toHaveLength(1)
  await decrease.trigger('click')
  expect(v.emitted('update:modelValue')?.at(-1)).toEqual([0.5])
  await decrease.trigger('click')
  expect(v.emitted('update:modelValue')?.at(-1)).toEqual([0])
  expect(decrease.element.disabled).toBe(true)
  v.unmount()

  const readonly = mount(NumberInput, { props: { defaultValue: 1 }, attrs: { readonly: true } })
  expect(readonly.findAll('button').every(button => button.element.disabled)).toBe(true)
  readonly.unmount()
})
it('inherits input axes and applies independent stepper overrides without changing the field', async () => {
  const v = mount(Input, { props: {
    type: 'number', size: 'sm', intent: 'accent', treatment: 'subtle', radiusStrategy: 'full',
    stepper: { treatment: 'inherit', prominence: 'medium' },
  } })
  const stepper = v.get('.alma-input-stepper')
  expect(stepper.attributes('data-size')).toBe('sm')
  for (const button of stepper.findAll('button')) {
    expect(button.attributes()).toMatchObject({
      'data-intent': 'accent', 'data-treatment': 'subtle', 'data-prominence': 'medium', 'data-radius-strategy': 'full',
    })
  }
  await v.setProps({ size: 'lg', invalid: true })
  expect(stepper.attributes('data-size')).toBe('lg')
  expect(stepper.get('button').attributes('data-intent')).toBe('danger')
  await v.setProps({ stepper: { size: 'xs', intent: 'action', radiusStrategy: 'system' } })
  expect(stepper.attributes('data-size')).toBe('xs')
  expect(stepper.get('button').attributes()).toMatchObject({
    'data-intent': 'action', 'data-treatment': 'transparent', 'data-radius-strategy': 'system',
  })
  expect(v.attributes('data-size')).toBe('lg')
  v.unmount()
})

it('NumberInput steps an unrestricted value by one without throwing or rounding fractional input', async () => {
  const v = mount(NumberInput, { props: { defaultValue: 0.25 }, attrs: { step: 'any', max: 2 } })
  await v.get('[aria-label="Increase value"]').trigger('click')
  expect(v.emitted('update:modelValue')?.at(-1)).toEqual([1.25])
  await v.get('[aria-label="Increase value"]').trigger('click')
  expect(v.emitted('update:modelValue')?.at(-1)).toEqual([2])
  expect(v.get<HTMLButtonElement>('[aria-label="Increase value"]').element.disabled).toBe(true)
  v.unmount()
})
it('ColorInput uses the shared textual value and rebuilt picker without coercing invalid manual drafts', async () => {
  const v = mount(ColorInput, {
    props: { defaultValue: '#00c951', pickerLabel: 'Choose color' },
    attrs: { 'aria-label': 'Color' },
  })
  const text = v.get('input[type="text"]')
  await text.setValue('unfinished')
  expect(v.emitted('update:modelValue')?.at(-1)).toEqual(['unfinished'])
  v.getComponent(ColorPicker).vm.$emit('update:modelValue', '#112233')
  expect(v.emitted('update:modelValue')?.at(-1)).toEqual(['#112233'])
  await v.setProps({ size: 'sm' })
  expect(v.getComponent(ColorPicker).props('size')).toBe('sm')
  v.unmount()
})


it('uses the same Input recipe and shortcut slot for search entry and native activation', async () => {
  const search = mount(SearchInput, { props: { modelValue: '', shortcut: '⌘K' }, attrs: { 'aria-label': 'Filter styles' } })
  const activate = vi.fn()
  const trigger = mount(SearchInput, {
    props: { trigger: true, shortcut: '⌘K' },
    attrs: { 'aria-label': 'Open search', 'aria-haspopup': 'dialog', onClick: activate },
    attachTo: document.body,
  })
  for (const wrapper of [search, trigger]) {
    expect(wrapper.classes()).toContain('alma-input')
    expect(wrapper.classes()).toContain('alma-search-input')
    expect(wrapper.attributes()).toMatchObject({ 'data-type': 'search', 'data-size': 'md', 'data-intent': 'plain', 'data-treatment': 'transparent' })
    expect(wrapper.get('.alma-input__leading-slot svg').attributes('aria-hidden')).toBe('true')
    expect(wrapper.get('.alma-input__trailing-slot kbd').text()).toBe('⌘K')
  }
  await search.get('input').setValue('heading')
  expect(search.emitted('update:modelValue')).toEqual([['heading']])
  expect(trigger.element.tagName).toBe('BUTTON')
  expect(trigger.attributes()).toMatchObject({ type: 'button', 'aria-label': 'Open search', 'aria-haspopup': 'dialog' })
  expect(trigger.find('input').exists()).toBe(false)
  trigger.vm.focus()
  expect(document.activeElement).toBe(trigger.element)
  await trigger.trigger('click')
  expect(activate).toHaveBeenCalledOnce()
  search.unmount()
  trigger.unmount()
})
