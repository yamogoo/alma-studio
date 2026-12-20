import { h } from 'vue'
import { afterEach, expect, it } from 'vitest'
import { mount, type DOMWrapper, type VueWrapper } from '@vue/test-utils'
import { renderToString } from 'vue/server-renderer'
import Accordion from './Accordion.vue'
import AccordionItem from './AccordionItem.vue'
import AccordionTrigger from './AccordionTrigger.vue'
import AccordionContent from './AccordionContent.vue'

const wrappers: VueWrapper[] = []
afterEach(() => wrappers.splice(0).forEach((wrapper) => wrapper.unmount()))

function items() {
  return ['first', 'disabled', 'last'].map((value) =>
    h(AccordionItem, { value, disabled: value === 'disabled' ? true : undefined }, () => [
      h(AccordionTrigger, { headingLevel: 4 }, () => value),
      h(AccordionContent, {}, () => [
        h('p', `Answer for ${value}`),
        h('input', { 'aria-label': `Notes for ${value}` }),
      ]),
    ]),
  )
}

function render(props: Record<string, unknown> = {}) {
  const wrapper = mount(Accordion, {
    props,
    slots: { default: items },
    attachTo: document.body,
  })
  wrappers.push(wrapper)
  return wrapper
}

async function click(button: Pick<DOMWrapper<Element>, 'element' | 'trigger'>) {
  // A real pointer click focuses the native button before Ark handles activation.
  ;(button.element as HTMLElement).focus()
  await button.trigger('click')
}

it('links native heading buttons to hidden panels and retains slot state across disclosure', async () => {
  const wrapper = render({
    defaultValue: ['first'],
    ids: { item: (value: string) => `anchor-${value}` },
  })
  expect(wrapper.get('#anchor-first').find('button').exists()).toBe(true)
  const trigger = wrapper.get('h4 button')
  const panel = wrapper.get('[data-part="item-content"]')
  expect(trigger.attributes('aria-expanded')).toBe('true')
  expect(trigger.attributes('aria-controls')).toBe(panel.attributes('id'))
  expect(panel.attributes('aria-labelledby')).toBe(trigger.attributes('id'))
  const input = panel.get('input')
  await input.setValue('Keep this note')
  await click(trigger)
  expect(trigger.attributes('aria-expanded')).toBe('false')
  await expect.poll(() => panel.attributes()).toHaveProperty('hidden')
  await click(trigger)
  expect(trigger.attributes('aria-expanded')).toBe('true')
  expect((input.element as HTMLInputElement).value).toBe('Keep this note')
})

it('supports single, multiple and non-collapsible disclosure without activating disabled items', async () => {
  const single = render({ defaultValue: ['first'], collapsible: false })
  const buttons = single.findAll('button')
  await click(buttons[0]!)
  expect(buttons[0]!.attributes('aria-expanded')).toBe('true')
  await click(buttons[1]!)
  expect(buttons[1]!.attributes()).toHaveProperty('disabled')
  expect(single.emitted('update:modelValue')).toBeUndefined()
  await click(buttons[2]!)
  expect(buttons[0]!.attributes('aria-expanded')).toBe('false')
  expect(buttons[2]!.attributes('aria-expanded')).toBe('true')

  const multiple = render({ multiple: true, defaultValue: ['first'] })
  await click(multiple.findAll('button')[2]!)
  expect(multiple.findAll('button').map((b) => b.attributes('aria-expanded'))).toEqual([
    'true',
    'false',
    'true',
  ])
})

it('keeps the controlled model authoritative and responds to external anchor updates', async () => {
  const wrapper = render({ modelValue: ['first'], multiple: true })
  await click(wrapper.findAll('button')[2]!)
  expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([['first', 'last']])
  expect(wrapper.emitted('valueChange')?.[0]).toEqual([{ value: ['first', 'last'] }])
  expect(wrapper.findAll('button')[2]!.attributes('aria-expanded')).toBe('false')
  await wrapper.setProps({ modelValue: ['last'] })
  expect(wrapper.findAll('button')[0]!.attributes('aria-expanded')).toBe('false')
  expect(wrapper.findAll('button')[2]!.attributes('aria-expanded')).toBe('true')
})

it('disables the entire group without removing expanded content', async () => {
  const wrapper = render({ disabled: true, defaultValue: ['first'] })
  for (const button of wrapper.findAll('button'))
    expect(button.attributes()).toHaveProperty('disabled')
  await click(wrapper.get('button'))
  expect(wrapper.get('button').attributes('aria-expanded')).toBe('true')
  expect(wrapper.emitted('update:modelValue')).toBeUndefined()
})

it('renders unique, repeatable SSR relationships for multiple groups', async () => {
  const app = () =>
    h('main', [h(Accordion, { defaultValue: ['first'] }, items), h(Accordion, {}, items)])
  const html = await renderToString(app())
  expect(await renderToString(app())).toBe(html)
  const document = new DOMParser().parseFromString(html, 'text/html')
  const ids = [...document.querySelectorAll('[id]')].map((node) => node.id)
  expect(new Set(ids).size).toBe(ids.length)
  for (const button of document.querySelectorAll('button')) {
    const panel = document.getElementById(button.getAttribute('aria-controls')!)
    expect(panel).not.toBeNull()
    expect(panel?.getAttribute('aria-labelledby')).toBe(button.id)
  }
})
