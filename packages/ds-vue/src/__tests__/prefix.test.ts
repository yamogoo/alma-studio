import { enableAutoUnmount, mount } from '@vue/test-utils'
import { afterEach, expect, it, vi } from 'vitest'
import { h } from 'vue'
import { Button, ColorInput, Input, Layout, Tab, Tabs, Text, Toggle, dsPrefix } from '../index'

vi.mock('@alma-tokens/tokens/prefix', () => ({ dsPrefix: 'custom-ds' }))

enableAutoUnmount(afterEach)

it('uses the configured namespace for rendered controls, slots and CSS variable references', () => {
  expect(dsPrefix).toBe('custom-ds')
  const wrapper = mount(Layout, {
    props: { gap: 'sm' },
    slots: {
      default: () => [
        h(Button, { size: 'sm', intent: 'accent' }, () => 'Save'),
        h(Toggle, { size: 'md' }, () => 'Bold'),
        h(Input, { size: 'sm', modelValue: 'Value' }),
        h(ColorInput, { size: 'sm', modelValue: '#abcdef' }),
        h(Text, { variant: 'label-sm' }, () => 'Label'),
      ],
    },
  })
  expect(wrapper.classes()).toContain('custom-ds-layout')
  expect(wrapper.element.style.gap).toBe('var(--custom-ds-sizing-spacing-4)')
  expect(wrapper.get('.custom-ds-button').classes()).toContain('custom-ds-button--sm')
  expect(wrapper.findAll('.custom-ds-input')).toHaveLength(2)
  expect(wrapper.get('.custom-ds-swatch').attributes('data-size')).toBe('sm')
  expect(wrapper.get<HTMLElement>('.custom-ds-text').element.style.fontSize).toBe(
    'var(--custom-ds-typography-label-sm-fontsize)',
  )
  expect(wrapper.html()).not.toMatch(/(?:--|class="[^" ]*)alma-/)
})

it('keeps the tab selector and size modifier in the same custom namespace', async () => {
  const wrapper = mount(Tabs, {
    props: {
      modelValue: 'first',
      size: 'md',
      label: 'Views',
      items: [{ value: 'first', label: 'First' }, { value: 'second', label: 'Second' }],
    },
    attachTo: document.body,
  })
  expect(wrapper.getComponent(Tab).classes()).toContain('custom-ds-tab--md')
  await wrapper.findAll('[role=tab]')[1]!.trigger('click')
  expect(wrapper.emitted('update:modelValue')).toEqual([['second']])
})
