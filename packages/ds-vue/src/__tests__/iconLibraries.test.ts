import { mount } from '@vue/test-utils'
import { createSSRApp, h, nextTick, ref } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { expect, it, vi } from 'vitest'
import { Camera, Check, X } from '@lucide/vue'
import { CheckIcon } from '@heroicons/vue/24/outline'
import { IconCheck } from '@tabler/icons-vue'
import { AlmaThemeProvider, Icon, IconButton, Input, defineIconLibrary, defineTheme, defaultTheme } from '../index'

const lucide = defineIconLibrary('lucide', { check: Check, close: X, camera: Camera })
const hero = defineIconLibrary('hero', { check: CheckIcon })
const tabler = defineIconLibrary('tabler', { check: IconCheck })
const theme = defineTheme({ name: 'brand', icons: { library: lucide.name } })

it('resolves Icon size independently from controls for built-in and external glyphs', () => {
  const preset = defineTheme({ name: 'symbols', defaults: { control: { size: 'sm' } },
    components: { Icon: { defaults: { size: 'lg' } } } })
  expect(defaultTheme.components.Icon.size).toBe('md')
  const app = mount(AlmaThemeProvider, { props: { theme: preset }, slots: { default: () => [
    h(Icon, { name: 'check' }), h(Icon, { icon: Camera }), h(Icon, { name: 'check', size: 'sm' }),
    h(Icon, { name: 'check', size: 20 }),
  ] } })
  expect(app.findAll('.alma-icon').map(icon => icon.attributes('data-size'))).toEqual(['lg', 'lg', 'sm', '20'])
  expect(app.findAll('svg').at(-1)?.attributes('width')).toBe('20')
  app.unmount()
})

it('supports local library selection, named icons, explicit reset and Alma fallback', async () => {
  const selected = ref('hero')
  const app = mount({ render: () => h(AlmaThemeProvider, {
    theme, iconLibraries: [lucide, hero, tabler],
  }, () => [
    h(Icon, { name: 'check' }),
    h(Icon, { name: 'alma:check' }),
    h(Icon, { name: lucide.icon('camera') }),
    h(Icon, { name: 'tabler:check' }),
    h(AlmaThemeProvider, { overrides: { icons: { library: selected.value } } }, () => h(Icon, { name: 'check' })),
    h(AlmaThemeProvider, { theme: defaultTheme }, () => h(Icon, { name: 'check' })),
    h(Input, { type: 'number' }),
  ]) })
  expect(app.findAll('.lucide-check')).toHaveLength(1)
  expect(app.findAll('.lucide-camera')).toHaveLength(1)
  expect(app.findAll('.tabler-icon-check')).toHaveLength(1)
  expect(app.find('[data-slot=icon]').exists()).toBe(true)
  expect(app.findAll('button svg')).toHaveLength(2)
  expect(app.findAll('svg')).toHaveLength(8)
  selected.value = 'tabler'
  await nextTick()
  expect(app.findAll('.tabler-icon-check')).toHaveLength(2)
  app.unmount()
})

it('keeps direct Vue icons decorative in a named button and labels standalone icons', async () => {
  const click = vi.fn()
  const button = mount(IconButton, { props: { icon: Camera, name: 'close', label: 'Photo' }, attrs: { onClick: click } })
  expect(button.get('.lucide-camera').attributes('aria-hidden')).toBe('true')
  expect(button.attributes('aria-label')).toBe('Photo')
  await button.trigger('click')
  expect(click).toHaveBeenCalledOnce()
  const labeled = mount(Icon, { props: { icon: CheckIcon, size: 22, label: 'Done', disabled: true } })
  expect(labeled.attributes()).toMatchObject({ 'aria-label': 'Done', role: 'img', 'data-disabled': 'true' })
  expect(labeled.attributes('style')).toContain('width: 22px')
  button.unmount()
  labeled.unmount()
})

it('isolates identically named libraries between SSR roots and validates names', async () => {
  const render = (component: typeof Check | typeof IconCheck) => renderToString(createSSRApp({
    render: () => h(AlmaThemeProvider, { iconLibraries: [defineIconLibrary('product', { check: component })] },
      () => h(Icon, { name: 'product:check' })),
  }))
  const [first, second] = await Promise.all([render(Check), render(IconCheck)])
  expect(first).toContain('lucide-check')
  expect(second).toContain('tabler-icon-check')
  expect(() => defineIconLibrary('alma', { check: Check })).toThrow(/reserved/)
  expect(() => defineTheme({ name: 'test', icons: { library: 'bad:name' } })).toThrow(/icons.library/)
  expect(defineTheme({ name: 'child', extends: theme }).icons.library).toBe('lucide')
})
