import { dsPrefix } from '@alma-tokens/tokens/prefix'
import { enableAutoUnmount, mount } from '@vue/test-utils'
import { afterEach, expect, it, vi } from 'vitest'
import { h, nextTick } from 'vue'
import {
  Calendar,
  ColorPicker,
  ColorPickerSlider,
  DatePicker,
  AlmaThemeProvider,
  Input,
  InputGroup,
  InputOTP,
  Label,
  LabeledCheckbox,
  NativeSelect,
  Questionnaire,
  RadioButton,
  RadioGroup,
  SegmentedControl,
  Select,
  Slider,
  Switch,
  Textarea,
  ThemePicker,
} from '../index'
import type { QuestionnaireQuestion } from '../components/forms/questionnaire/questionnaire'
import { DatePicker as ArkDatePicker, parseDate } from '@ark-ui/vue/date-picker'
import { PinInput } from '@ark-ui/vue/pin-input'
import { RadioGroup as ArkRadioGroup } from '@ark-ui/vue/radio-group'
import { Switch as ArkSwitch } from '@ark-ui/vue/switch'
import { Combobox } from '@ark-ui/vue/combobox'

enableAutoUnmount(afterEach)
afterEach(() => vi.restoreAllMocks())

it('NativeSelect forwards form attributes, renders options and emits the selected value', async () => {
  const wrapper = mount(NativeSelect, {
    props: { modelValue: 'json', invalid: true, size: 'lg' },
    attrs: { name: 'format', required: true, 'aria-label': 'Format' },
    slots: { default: '<option value="json">JSON</option><option value="css">CSS</option>' },
  })
  const select = wrapper.get('select')
  expect(select.attributes()).toMatchObject({
    name: 'format',
    'aria-label': 'Format',
    'aria-invalid': 'true',
    'data-size': 'lg',
  })
  expect(select.element.required).toBe(true)
  expect(select.element.value).toBe('json')
  await select.setValue('css')
  expect(wrapper.emitted('update:modelValue')).toEqual([['css']])
  await wrapper.setProps({ modelValue: 'css' })
  await wrapper.setProps({ modelValue: 'json' })
  expect(select.element.value).toBe('json')
})

it('Textarea preserves multiline input, native validation and controlled value changes', async () => {
  const wrapper = mount(Textarea, {
    props: { modelValue: 'First', treatment: 'subtle', invalid: true },
    attrs: { name: 'notes', required: true, readonly: true },
  })
  expect(wrapper.element.readOnly).toBe(true)
  expect(wrapper.attributes()).toMatchObject({
    name: 'notes',
    'aria-invalid': 'true',
    'data-treatment': 'subtle',
  })
  await wrapper.setProps({ modelValue: 'External', invalid: false })
  expect(wrapper.element.value).toBe('External')
  expect(wrapper.attributes('aria-invalid')).toBeUndefined()
  await wrapper.get('textarea').setValue('First\nSecond')
  expect(wrapper.emitted('update:modelValue')).toEqual([['First\nSecond']])
})

it('Label and LabeledCheckbox preserve native label associations, form attributes and disabled state', async () => {
  const label = mount(Label, { props: { for: 'name', required: true }, slots: { default: 'Name' } })
  expect(label.element.tagName).toBe('LABEL')
  expect(label.attributes('for')).toBe('name')
  expect(label.get('[aria-hidden=true]').text()).toContain('*')
  const wrapper = mount(LabeledCheckbox, {
    props: { label: 'Accept terms', size: 'sm', modelValue: false },
    attrs: { name: 'terms', required: true },
    attachTo: document.body,
  })
  const input = wrapper.get('input')
  expect(wrapper.text()).toBe('Accept terms')
  expect(input.attributes('name')).toBe('terms')
  expect(input.element.required).toBe(true)
  await input.setValue(true)
  expect(wrapper.emitted('update:modelValue')).toEqual([[true]])
  await wrapper.setProps({ disabled: true })
  expect(input.element.disabled).toBe(true)
})

it('Slider and ColorPickerSlider emit numeric range updates and expose their bounds', async () => {
  const slider = mount(Slider, {
    props: { min: -10, max: 10, step: 0.5, modelValue: 0, label: 'Offset' },
  })
  expect(slider.attributes()).toMatchObject({
    type: 'range',
    min: '-10',
    max: '10',
    step: '0.5',
    'aria-label': 'Offset',
  })
  await slider.get('input').setValue('2.5')
  expect(slider.emitted('update:modelValue')).toEqual([[2.5]])
  const colorSlider = mount(ColorPickerSlider, { props: { modelValue: 0.25, label: 'Hue' } })
  const input = colorSlider.get('input')
  expect(input.attributes()).toMatchObject({
    min: '0',
    max: '1',
    step: '0.001',
    'aria-label': 'Hue',
  })
  await input.setValue('0.8')
  expect(colorSlider.emitted('update:modelValue')?.at(-1)).toEqual([0.8])
  expect(colorSlider.emitted('changeEnd')).toHaveLength(1)
  await colorSlider.setProps({ disabled: true })
  expect(input.element.disabled).toBe(true)
})

it('Switch exposes checked and disabled native states and forwards boolean updates', async () => {
  const wrapper = mount(Switch, { props: { label: 'Notifications' }, attachTo: document.body })
  const input = wrapper.get<HTMLInputElement>('[role=switch]')
  expect(input.attributes('aria-checked')).toBe('false')
  wrapper.getComponent(ArkSwitch.Root).vm.$emit('update:checked', true)
  await nextTick()
  expect(wrapper.emitted('update:modelValue')).toEqual([[true]])
  expect(input.attributes('aria-checked')).toBe('true')
  await wrapper.setProps({ modelValue: true })
  await wrapper.setProps({ modelValue: false, disabled: true })
  expect(input.element.disabled).toBe(true)
  expect(input.attributes('aria-checked')).toBe('false')
})

it('RadioGroup labels its native inputs and forwards a single enabled option', async () => {
  const wrapper = mount(RadioGroup, {
    props: {
      label: 'Format',
      name: 'format',
      modelValue: 'json',
      options: [
        { value: 'json', label: 'JSON' },
        { value: 'css', label: 'CSS' },
        { value: 'xml', label: 'XML', disabled: true },
      ],
    },
    attachTo: document.body,
  })
  const radios = wrapper.findAll<HTMLInputElement>('input[type=radio]')
  expect(radios[0]!.element.checked).toBe(true)
  expect(radios[2]!.element.disabled).toBe(true)
  expect(radios[1]!.attributes('name')).toBe('format')
  wrapper.getComponent(ArkRadioGroup.Root).vm.$emit('update:modelValue', 'css')
  expect(wrapper.emitted('update:modelValue')).toEqual([['css']])
  await wrapper.setProps({ modelValue: 'css' })
  expect(radios[1]!.element.checked).toBe(true)
})

it('RadioButton renders labeled and icon-only choices inside a slotted RadioGroup', async () => {
  const wrapper = mount(RadioGroup, {
    props: { label: 'Layout', name: 'layout', modelValue: 'grid' },
    slots: { default: () => [
      h(RadioButton, { value: 'grid', label: 'Grid' }),
      h(RadioButton, { value: 'list', ariaLabel: 'List view' }),
      h(RadioButton, { value: 'locked', label: 'Unavailable', disabled: true }),
    ] },
    attachTo: document.body,
  })
  const buttons = wrapper.findAllComponents(RadioButton)
  const inputs = wrapper.findAll<HTMLInputElement>('input[type=radio]')
  expect(buttons).toHaveLength(3)
  expect(inputs[0]!.element.checked).toBe(true)
  expect(inputs[1]!.attributes('name')).toBe('layout')
  expect(document.getElementById(inputs[1]!.attributes('aria-labelledby')!)?.textContent).toBe('List view')
  expect(inputs[2]!.element.disabled).toBe(true)
  await wrapper.setProps({ modelValue: 'list' })
  expect(inputs[0]!.element.checked).toBe(false)
  expect(inputs[1]!.element.checked).toBe(true)
  await wrapper.setProps({ disabled: true })
  expect(inputs.every(input => input.element.disabled)).toBe(true)
})

it('SegmentedControl forwards selection, ignores disabled items and updates indicator availability', async () => {
  const items = [
    { value: 'a', label: 'A' },
    { value: 'b', label: 'B' },
    { value: 'locked', label: 'Locked', disabled: true },
  ]
  const wrapper = mount(SegmentedControl, {
    props: { label: 'Mode', modelValue: 'a', items, size: 'md', radiusStrategy: 'system' },
    attachTo: document.body,
  })
  expect(wrapper.attributes()).toMatchObject({
    'aria-label': 'Mode',
    'data-radius-strategy': 'system',
  })
  const radios = wrapper.findAll<HTMLInputElement>('input[type=radio]')
  expect(radios[0]!.element.checked).toBe(true)
  expect(radios[2]!.element.disabled).toBe(true)
  wrapper.getComponent(ArkRadioGroup.Root).vm.$emit('update:modelValue', 'b')
  expect(wrapper.emitted('update:modelValue')).toEqual([['b']])
  await wrapper.setProps({
    size: 'sm', intent: 'accent', orientation: 'vertical', widthStrategy: 'fill', name: 'mode',
    items: [{ value: 'a', label: 'Light', icon: 'sun' }, { value: 'b', label: 'Dark', icon: 'moon' }],
    disabled: true,
  })
  expect(wrapper.attributes()).toMatchObject({
    'data-size': 'sm', 'data-intent': 'accent', 'aria-orientation': 'vertical', 'data-width-strategy': 'fill',
  })
  expect(wrapper.findAll('.' + dsPrefix + '-icon')).toHaveLength(2)
  expect(wrapper.findAll<HTMLInputElement>('input[type=radio]').every(input =>
    input.element.name === 'mode' && input.element.disabled)).toBe(true)
  await wrapper.setProps({ modelValue: 'missing' })
  expect(
    wrapper.get<HTMLElement>(`.${dsPrefix}-segmented-control__indicator`).element.style.visibility,
  ).toBe('hidden')
})

it('ThemePicker conditionally exposes system mode and forwards the selected theme', async () => {
  const wrapper = mount(ThemePicker, {
    props: { modelValue: 'light', isSystemMode: false },
    attachTo: document.body,
  })
  expect(wrapper.findAll('input[type=radio]')).toHaveLength(2)
  const control = wrapper.getComponent(SegmentedControl)
  expect(control.props()).toMatchObject({ label: 'Interface theme', size: 'md', intent: 'neutral' })
  const items = control.props('items')
  await wrapper.setProps({ modelValue: 'dark' })
  expect(control.props('items')).toBe(items)
  expect(control.props('modelValue')).toBe('dark')
  control.vm.$emit('update:modelValue', 'system')
  expect(wrapper.emitted('update:modelValue')).toBeUndefined()
  await wrapper.setProps({ isSystemMode: true, systemLabel: 'Device theme' })
  expect(wrapper.text()).toContain('Device theme')
  control.vm.$emit('update:modelValue', 'system')
  expect(wrapper.emitted('update:modelValue')).toEqual([['system']])
})

it('ThemePicker delegates presentation and form behavior to SegmentedControl', () => {
  const options = {
    label: 'Appearance', name: 'theme', size: 'sm', intent: 'accent', orientation: 'vertical',
    widthStrategy: 'fill', radiusStrategy: 'harmonic', disabled: true,
  } as const
  const wrapper = mount(ThemePicker, { props: { modelValue: 'system', ...options } })
  expect(wrapper.getComponent(SegmentedControl).props()).toMatchObject(options)
  const inputs = wrapper.findAll<HTMLInputElement>('input[type=radio]')
  expect(inputs).toHaveLength(3)
  expect(inputs.every(({ element }) => element.disabled && element.name === 'theme')).toBe(true)
})

it('uses the initial Select default once and respects an explicit controlled value', async () => {
  const items = [{ value: 'a', label: 'Alpha' }, { value: 'b', label: 'Beta' }]
  const wrapper = mount(Select, { props: { items, defaultValue: 'a' } })
  expect(wrapper.get('[role=combobox]').text()).toContain('Alpha')
  await wrapper.setProps({ defaultValue: 'b' })
  expect(wrapper.get('[role=combobox]').text()).toContain('Alpha')
  const controlled = mount(Select, { props: { items, defaultValue: 'a', modelValue: 'b' } })
  expect(controlled.get('[role=combobox]').text()).toContain('Beta')
  await controlled.setProps({ modelValue: '' })
  expect(controlled.get('[role=combobox]').text()).not.toContain('Alpha')
})

it('Select filters hidden options, preserves disabled options and emits the original value selected from its popup', async () => {
  const wrapper = mount(Select, {
    props: {
      modelValue: 'a',
      label: 'Format',
      items: [
        { value: 'a', label: 'JSON' },
        { value: 'b', label: 'CSS' },
        { value: 'c', label: 'Locked', disabled: true },
        { value: 'hidden', label: 'Hidden', hidden: true },
      ],
    },
    attachTo: document.body,
    global: { stubs: { teleport: true } },
  })
  const trigger = wrapper.get('[role=combobox]')
  expect(trigger.text()).toContain('JSON')
  await trigger.trigger('click')
  await vi.waitFor(() => expect(wrapper.emitted('open')).toHaveLength(1))
  const options = wrapper.findAll('[role=option]')
  expect(options.map((option) => option.text())).toEqual(['JSON', 'CSS', 'Locked'])
  expect(options[2]!.attributes('data-disabled')).toBeDefined()
  await options[1]!.trigger('click')
  expect(wrapper.emitted('update:modelValue')).toEqual([['b']])
  await wrapper.setProps({ modelValue: 'b' })
  expect(trigger.text()).toContain('CSS')
})

it('Searchable Select exposes a creatable option for a new query and keeps matching values', async () => {
  const wrapper = mount(Select, {
    props: {
      modelValue: '',
      label: 'Token',
      searchable: true,
      creatable: true,
      items: [
        { value: 'alpha', label: 'Alpha' },
        { value: 'beta', label: 'Beta' },
      ],
    },
    attachTo: document.body,
    global: { stubs: { teleport: true } },
  })
  const search = wrapper.get<HTMLInputElement>('input[role=combobox]')
  search.element.focus()
  await search.setValue('Al')
  await vi.waitFor(() => expect(wrapper.emitted('open')).toHaveLength(1))
  const combobox = wrapper.getComponent(Combobox.Root)
  combobox.vm.$emit('inputValueChange', { inputValue: 'Al' })
  await vi.waitFor(() =>
    expect(wrapper.findAll('[role=option]').map((option) => option.text())).toEqual([
      'Alpha',
      'Al',
    ]),
  )
  combobox.vm.$emit('inputValueChange', { inputValue: 'custom' })
  await vi.waitFor(() =>
    expect(wrapper.findAll('[role=option]').map((option) => option.text())).toEqual(['custom']),
  )
  await wrapper.get('[role=option]').trigger('click')
  expect(wrapper.emitted('update:modelValue')).toEqual([['custom']])
})

it('InputOTP shares Input theme defaults through InputGroup and exposes native focus', async () => {
  const defaults = { intent: 'accent', treatment: 'subtle', prominence: 'medium', size: 'sm' } as const
  const wrapper = mount(AlmaThemeProvider, {
    props: { overrides: { components: { Input: { defaults } } } },
    slots: { default: () => h(InputOTP, { label: 'Code', length: 3, modelValue: ['0', '2'] }) },
    attachTo: document.body,
  })
  const group = wrapper.getComponent(InputGroup)
  const cells = group.findAllComponents(Input)
  expect(cells).toHaveLength(3)
  expect(group.findAll('input')).toHaveLength(3)
  for (const cell of cells) {
    expect(cell.attributes()).toMatchObject({
      'data-intent': 'accent', 'data-treatment': 'subtle', 'data-prominence': 'medium', 'data-size': 'sm',
    })
  }
  expect(cells.map(cell => cell.attributes('data-filled'))).toEqual(['true', 'true', 'false'])
  cells[1].vm.focus()
  expect(document.activeElement).toBe(cells[1].get('input').element)
})

it('forwards informational feedback to every InputOTP cell without marking it invalid', async () => {
  const wrapper = mount(InputOTP, { props: { label: 'Code', length: 3, info: true } })
  const cells = wrapper.findAllComponents(Input)
  expect(cells).toHaveLength(3)
  for (const cell of cells) {
    expect(cell.attributes('data-validation')).toBe('info')
    expect(cell.get('input').attributes('aria-invalid')).not.toBe('true')
  }
  await wrapper.setProps({ invalid: true })
  expect(cells.map(cell => cell.attributes('data-validation'))).toEqual(['invalid', 'invalid', 'invalid'])
  await wrapper.setProps({ invalid: false, info: false })
  expect(cells.map(cell => cell.attributes('data-validation'))).toEqual(['none', 'none', 'none'])
})

it('updates every managed PIN field without replacing the native inputs', async () => {
  const wrapper = mount(InputOTP, { props: { label: 'Code', length: 2 } })
  const original = wrapper.findAllComponents(Input).map(cell => cell.get('input').element)
  await wrapper.setProps({
    intent: 'accent', treatment: 'transparent', prominence: 'high', size: 'lg',
    radiusStrategy: 'full', readonly: true, invalid: true,
  })
  wrapper.findAllComponents(Input).forEach((cell, index) => {
    expect(cell.attributes()).toMatchObject({
      'data-intent': 'accent', 'data-treatment': 'transparent', 'data-prominence': 'high',
      'data-size': 'lg', 'data-radius-strategy': 'full', 'data-validation': 'invalid',
    })
    expect(cell.get('input').element).toBe(original[index])
    expect(original[index].readOnly).toBe(true)
  })
})

it('InputOTP clamps its length, forwards the value model and the complete code event', async () => {
  const wrapper = mount(InputOTP, {
    props: { label: 'Code', length: 0, name: 'otp' },
    attachTo: document.body,
  })
  expect(wrapper.findAll(`.${dsPrefix}-input-otp__cells input`)).toHaveLength(1)
  await wrapper.setProps({ length: 4 })
  expect(wrapper.findAll(`.${dsPrefix}-input-otp__cells input`)).toHaveLength(4)
  // PinInput's public events carry the already assembled value from the native fields.
  const pin = wrapper.getComponent(PinInput.Root)
  pin.vm.$emit('update:modelValue', ['1', '2', '3', '4'])
  pin.vm.$emit('valueComplete', { value: ['1', '2', '3', '4'], valueAsString: '1234' })
  expect(wrapper.emitted('update:modelValue')).toEqual([[['1', '2', '3', '4']]])
  expect(wrapper.emitted('complete')).toEqual([['1234']])
  await wrapper.setProps({ length: 100, disabled: true })
  expect(wrapper.findAll(`.${dsPrefix}-input-otp__cells input`)).toHaveLength(32)
  expect(wrapper.get<HTMLInputElement>(`.${dsPrefix}-input-otp__cells input`).element.disabled).toBe(true)
})

it('Calendar parses valid dates, drops invalid dates and emits ISO strings from the picker', async () => {
  const wrapper = mount(Calendar, {
    props: {
      label: 'December calendar',
      locale: 'en-US',
      modelValue: ['2026-12-19', 'invalid'],
      min: '2026-12-01',
      max: '2026-12-31',
      nextLabel: 'Next month',
    },
    attachTo: document.body,
  })
  const root = wrapper.getComponent(ArkDatePicker.Root)
  expect(root.props('modelValue')?.map((value) => value.toString())).toEqual(['2026-12-19'])
  expect(wrapper.get('[aria-label="Next month"]').attributes('disabled')).toBeDefined()
  root.vm.$emit('valueChange', { value: [parseDate('2026-12-20')], valueAsString: ['2026-12-20'] })
  expect(wrapper.emitted('update:modelValue')).toEqual([[['2026-12-20']]])
})

it('DatePicker renders the selected date and forwards open and value changes', async () => {
  const wrapper = mount(DatePicker, {
    props: { label: 'Choose date', locale: 'en-US', modelValue: ['2026-06-15'] },
    attachTo: document.body,
  })
  expect(wrapper.get('button').text()).toContain('6/15/2026')
  await wrapper.get('button').trigger('click')
  expect(wrapper.emitted('update:open')).toEqual([[true]])
  const root = wrapper.getComponent(ArkDatePicker.Root)
  root.vm.$emit('valueChange', { value: [parseDate('2026-06-16')], valueAsString: ['2026-06-16'] })
  expect(wrapper.emitted('update:modelValue')).toEqual([[['2026-06-16']]])
})

it('Questionnaire requires answers, preserves earlier answers on back and removes skipped answers on submit', async () => {
  const questions: QuestionnaireQuestion[] = [
    { id: 'name', type: 'text', label: 'Name', required: true },
    { id: 'note', type: 'text', label: 'Note' },
  ]
  const wrapper = mount(Questionnaire, { props: { questions }, attachTo: document.body })
  const button = (label: string) => wrapper.findAll('button').find((item) => item.text() === label)!
  expect(button('Next').element.disabled).toBe(true)
  await wrapper.get('textarea').setValue('Alice')
  await button('Next').trigger('click')
  expect(wrapper.get('h3').text()).toBe('Note')
  expect(wrapper.get('progress').element.value).toBe(2)
  await wrapper.get('textarea').setValue('Draft')
  await button('Back').trigger('click')
  expect(wrapper.get('textarea').element.value).toBe('Alice')
  await button('Next').trigger('click')
  expect(wrapper.get('textarea').element.value).toBe('Draft')
  await button('Skip').trigger('click')
  expect(wrapper.emitted('submit')).toEqual([[{ name: 'Alice' }]])
})

it('ColorPicker preserves partial hex drafts, commits valid colors and normalizes opacity', async () => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
  const wrapper = mount(ColorPicker, {
    props: { modelValue: '#ff0000', alpha: 1 },
    attachTo: document.body,
    global: { stubs: { teleport: true } },
  })
  wrapper.vm.open()
  await vi.waitFor(() => expect(wrapper.find('input[aria-label="Hex color"]').exists()).toBe(true))
  const hex = wrapper.get<HTMLInputElement>('input[aria-label="Hex color"]')
  await hex.setValue('#12')
  expect(hex.attributes('aria-invalid')).toBe('true')
  expect(wrapper.emitted('update:modelValue')).toBeUndefined()
  await hex.trigger('blur')
  expect(hex.element.value).toBe('#FF0000')
  await hex.setValue('#112233')
  expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual(['#112233'])
  await wrapper.get('input[aria-label=Opacity]').setValue('0.4')
  expect(wrapper.emitted('update:alpha')?.at(-1)).toEqual([0.4])
  await wrapper.setProps({ disabled: true })
  await nextTick()
  expect(wrapper.get(`.${dsPrefix}-color-picker__trigger`).attributes('disabled')).toBeDefined()
})
