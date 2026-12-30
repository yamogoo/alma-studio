import { enableAutoUnmount, mount } from '@vue/test-utils'
import { afterEach, expect, it } from 'vitest'
import type { Component } from 'vue'
import IconGallery from '../components/data-display/icon/IconGallery.vue'

enableAutoUnmount(afterEach)

const glyphs = import.meta.glob<Component>('../icons/glyphs/*.vue', {
  eager: true,
  import: 'default',
})
const cases = Object.entries(glyphs).map(([path, component]) => ({
  name: path.split('/').at(-1)!.replace('.vue', ''),
  component,
}))

it.each(cases)(
  '$name renders its SVG and forwards dimensions and accessible naming',
  ({ name, component }) => {
    const wrapper = mount(component, { attrs: { width: 18, height: 18 } })
    const svg = wrapper.get('svg')
    expect(svg.attributes()).toMatchObject({
      width: '18',
      height: '18',
      'aria-hidden': 'true',
      focusable: 'false',
    })
    expect(svg.attributes('viewBox')).toBeTruthy()
    expect(svg.element.childElementCount).toBeGreaterThan(0)
    const labelled = mount(component, { attrs: { title: name, decorative: false } })
    expect(labelled.get('svg').attributes('role')).toBe('img')
    expect(labelled.get('title').text()).toBe(name)
  },
)

it('IconGallery paginates icon variants, searches by name and retains the license link', async () => {
  const wrapper = mount(IconGallery)
  const count = () => wrapper.findAll('.icon-gallery__item').length
  expect(count()).toBe(96)
  const first = wrapper.get('.icon-gallery__item code').text()
  await wrapper
    .findAll('button')
    .find((button) => button.text() === 'Next')!
    .trigger('click')
  expect(wrapper.get('.icon-gallery__item code').text()).not.toBe(first)
  const search = wrapper.get('input[type=search]')
  await search.setValue(first)
  expect(wrapper.findAll('.icon-gallery__item code').map((item) => item.text())).toContain(first)
  await search.setValue('no-matching-icon-000')
  expect(count()).toBe(0)
  expect(wrapper.text()).toContain('No matching icons.')
  expect(wrapper.get('a[download]').attributes('download')).toBe('alma-icons-LICENSE.txt')
})
