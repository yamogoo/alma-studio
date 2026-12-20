import { expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import InteractiveCard from './InteractiveCard.vue'
import source from '../../../contracts/interactiveCard.json'

it('retains unitless Figma opacity without a second percentage conversion', () => {
  for (const variant of source.variants.filter((item) => item.treatment === 'outline')) {
    for (const role of Object.values(variant.roles)) {
      for (const mode of ['light', 'dark'] as const) {
        expect(role[mode].a).toBeGreaterThan(0.0799)
        expect(role[mode].a).toBeLessThan(0.4001)
      }
    }
  }
  const neutral = source.variants.find(
    (item) => item.intent === 'neutral' && item.treatment === 'outline' && item.state === 'default',
  )!
  expect(neutral.roles.background.light.a).toBeCloseTo(0.12, 5)
})

it('uses native action and navigation semantics without submitting its surrounding form', async () => {
  const action = mount(InteractiveCard, {
    props: { selected: false },
    slots: { default: 'Select module' },
  })
  expect(action.element.tagName).toBe('BUTTON')
  expect(action.attributes('type')).toBe('button')
  expect(action.attributes('aria-pressed')).toBe('false')
  await action.setProps({ selected: true })
  expect(action.attributes('aria-pressed')).toBe('true')
  expect(action.attributes('data-state')).toBe('selected')
  const link = mount(InteractiveCard, {
    props: { href: '/academy', selected: true },
    slots: { default: 'Open module' },
  })
  expect(link.element.tagName).toBe('A')
  expect(link.attributes('href')).toBe('/academy')
  expect(link.attributes('aria-current')).toBe('true')
  expect(link.attributes('aria-pressed')).toBeUndefined()
})

it.each([{ disabled: true }, { state: 'disabled' as const }])(
  'blocks disabled link navigation and consumer click handlers: %j',
  async (disabled) => {
    const onClick = vi.fn()
    const wrapper = mount(InteractiveCard, {
      props: { href: '/academy', ...disabled },
      attrs: { onClick },
      slots: { default: 'Unavailable module' },
    })
    expect(wrapper.attributes('href')).toBeUndefined()
    expect(wrapper.attributes('role')).toBe('link')
    expect(wrapper.attributes('aria-disabled')).toBe('true')
    expect(wrapper.attributes('tabindex')).toBe('-1')
    const event = new MouseEvent('click', { bubbles: true, cancelable: true })
    wrapper.element.dispatchEvent(event)
    expect(event.defaultPrevented).toBe(true)
    expect(onClick).not.toHaveBeenCalled()
  },
)

it('strips executable destinations and isolates links opening a new window', async () => {
  const card = mount(InteractiveCard, { props: { href: 'java\nscript:alert(1)' }, attrs: { target: '_blank', rel: 'opener' } })
  expect(card.attributes('href')).toBeUndefined()
  expect(card.attributes('rel')).toBe('noopener')
  await card.setProps({ href: '/academy' })
  expect(card.attributes('href')).toBe('/academy')
})
