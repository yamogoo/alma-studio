import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { expect, it } from 'vitest'
import { Checkbox } from '../../../index'
import check14 from '../../../icons/checkbox/check-14.svg'

it('supports native labels, form values, required validation and uncontrolled reset', async () => {
  const wrapper = mount(
    {
      components: { Checkbox },
      template:
        '<form><label for="consent">Consent</label><Checkbox id="consent" name="consent" value="yes" required /></form>',
    },
    { attachTo: document.body },
  )
  const input = wrapper.get('input').element
  const form = wrapper.get('form').element
  expect(input.labels?.[0]?.textContent).toBe('Consent')
  expect(input.checkValidity()).toBe(false)
  expect(new FormData(form).has('consent')).toBe(false)
  await wrapper.get('input').setValue(true)
  expect(new FormData(form).get('consent')).toBe('yes')
  expect(input.checkValidity()).toBe(true)
  form.reset()
  await nextTick()
  await nextTick()
  expect(input.checked).toBe(false)
  expect(wrapper.find('img').exists()).toBe(false)
  wrapper.unmount()
})

it('emits boolean model updates and renders controlled changes', async () => {
  const checkbox = mount(Checkbox, { props: { modelValue: false } })
  await checkbox.get('input').setValue(true)
  expect(checkbox.emitted('update:modelValue')).toEqual([[true]])
  await checkbox.setProps({ modelValue: true, size: 'lg', tone: 'secondary' })
  expect(checkbox.get('input').element.checked).toBe(true)
  expect(checkbox.get('img').attributes('src')).toBe(check14)
  await checkbox.setProps({ modelValue: false })
  expect(checkbox.find('img').exists()).toBe(false)
  checkbox.unmount()
})

it('preserves disabled native semantics and exposes focus', async () => {
  const checkbox = mount(Checkbox, {
    props: { disabled: true, defaultValue: true },
    attachTo: document.body,
  })
  checkbox.get('input').element.click()
  expect(checkbox.emitted('update:modelValue')).toBeUndefined()
  expect(checkbox.get('input').element.checked).toBe(true)
  await checkbox.setProps({ disabled: false })
  checkbox.vm.focus()
  expect(document.activeElement).toBe(checkbox.get('input').element)
  checkbox.unmount()
})
