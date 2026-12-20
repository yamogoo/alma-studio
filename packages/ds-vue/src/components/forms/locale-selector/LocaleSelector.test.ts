import { expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import LocaleSelector from './LocaleSelector.vue'
it('emits native selections without owning locale definitions, persistence or routing', async () => {
  const view = mount(LocaleSelector, {
    props: {
      modelValue: 'en',
      label: 'Language',
      compact: true,
      options: [
        { value: 'en', label: 'English', shortLabel: 'En' },
        { value: 'fr', label: 'Français', shortLabel: 'Fr' },
      ],
    },
  })
  expect(view.get('select').attributes('aria-label')).toBe('Language')
  expect(view.findAll('option').map((option) => option.text())).toEqual(['En', 'Fr'])
  await view.get('select').setValue('fr')
  expect(view.emitted('update:modelValue')).toEqual([['fr']])
  await view.setProps({ modelValue: 'fr', label: 'Langue', compact: false })
  expect((view.get('select').element as HTMLSelectElement).value).toBe('fr')
  expect(view.findAll('option').map((option) => option.text())).toEqual(['English', 'Français'])
  view.unmount()
})
