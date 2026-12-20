import { expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import Pagination from './Pagination.vue'

it('navigates with a one-based model and exposes localized page relationships', async () => {
  const pagination = mount(Pagination, {
    props: {
      count: 3,
      modelValue: 1,
      label: 'Modules de formation',
      pageLabel: (page) => `Page du module ${page}`,
      controls: 'modules',
    },
  })
  expect(pagination.get('nav').attributes('aria-label')).toBe('Modules de formation')
  const buttons = pagination.findAll('button')
  expect(buttons).toHaveLength(3)
  expect(buttons[0]!.attributes('aria-current')).toBe('page')
  expect(buttons[2]!.attributes('aria-label')).toBe('Page du module 3')
  expect(buttons[2]!.attributes('aria-controls')).toBe('modules')
  await buttons[0]!.trigger('click')
  expect(pagination.emitted('update:modelValue')).toBeUndefined()
  await buttons[2]!.trigger('click')
  expect(pagination.emitted('update:modelValue')).toEqual([[3]])
  await pagination.setProps({ modelValue: 3 })
  expect(pagination.get('[aria-current=page]').attributes('aria-label')).toBe('Page du module 3')
  expect(buttons[0]!.attributes('aria-current')).toBeUndefined()
  pagination.unmount()
})

it('supports disabled controls and changing page counts without emitting a navigation', async () => {
  const pagination = mount(Pagination, {
    props: { count: 4, modelValue: 1, label: 'Pages', disabled: true },
  })
  expect(pagination.findAll('button').every((button) => button.element.disabled)).toBe(true)
  await pagination.findAll('button')[1]!.trigger('click')
  expect(pagination.emitted('update:modelValue')).toBeUndefined()
  await pagination.setProps({ disabled: false, count: 2 })
  expect(pagination.findAll('button')).toHaveLength(2)
  await pagination.setProps({ count: 0 })
  expect(pagination.find('nav').exists()).toBe(false)
  expect(pagination.emitted('update:modelValue')).toBeUndefined()
  pagination.unmount()
})
