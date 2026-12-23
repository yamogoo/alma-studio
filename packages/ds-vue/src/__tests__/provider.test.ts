import { mount } from '@vue/test-utils'
import { createSSRApp, h, nextTick, ref, shallowRef } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { expect, it, vi } from 'vitest'
import { AlmaThemeProvider as Provider, useAlmaTheme, Badge, Button, IconButton, Input, dsPrefix } from '../index'
import { defaultTheme, defineTheme, type AlmaTheme } from '../theme'
import { brandTheme, editorTheme } from '../storybook/theme/alma.theme'

it('reacts to removal, replacement and reset without affecting a second app', async () => {
  const theme = shallowRef<AlmaTheme>(brandTheme)
  const explicit = ref(true)
  const Probe = {
    setup() {
      const { theme, components } = useAlmaTheme()
      return () => h('output', theme.value.name + '/' + components.value.Button.size)
    },
  }
  const app = mount({ render: () => h(Provider, { theme: theme.value, as: 'section' }, () => [
    h(Probe), h(Button, explicit.value ? { size: 'xl', intent: 'danger' } : {}),
    h(Input, explicit.value ? { treatment: 'solid' } : {}),
    h(Provider, { overrides: { components: { Badge: { defaults: { intent: 'success' } } } } }, () => h(Badge)),
  ]) })
  const other = mount(Probe)
  expect(app.element.tagName).toBe('SECTION')
  expect(app.get('button').classes()).toContain(dsPrefix + '-button--xl')
  expect(app.get('button').attributes('data-button-intent')).toBe('danger')
  expect(app.get('.' + dsPrefix + '-input[data-treatment]').attributes('data-treatment')).toBe('solid')
  expect(app.get('span').classes()).toContain(dsPrefix + '-badge--success')
  explicit.value = false
  await nextTick()
  expect(app.get('button').attributes('data-button-intent')).toBe('accent')
  expect(app.get('button').classes()).toContain(dsPrefix + '-button--md')
  expect(app.get('.' + dsPrefix + '-input[data-treatment]').attributes('data-treatment')).toBe('subtle')
  theme.value = editorTheme
  await nextTick()
  expect(app.get('output').text()).toBe('editor/sm')
  expect(other.text()).toBe('Alma/md')
  expect(app.get('button').classes()).toContain(dsPrefix + '-button--sm')
  theme.value = defaultTheme
  await nextTick()
  expect(app.find('style').exists()).toBe(false)
  expect(app.get('button').attributes('data-button-contract')).toBeUndefined()
  expect(app.get('.' + dsPrefix + '-input[data-treatment]').attributes('data-treatment')).toBe('solid')
  app.unmount()
  other.unmount()
})

it('isolates the inner Button, legacy aliases, dynamic debug and toggle semantics', async () => {
  const theme = defineTheme({ name: 'test', components: {
    Button: { defaults: { intent: 'danger', radiusStrategy: 'full', prominence: 'low', insetInlineEnd: 'default' } },
    IconButton: { defaults: { size: 'xs' } },
  } })
  const app = mount(Provider, { props: { theme }, slots: { default: () => [
    h(IconButton, { label: 'Icon', pressed: false }),
    h(Button, { variant: 'transparent' }),
    h(Button, { variant: 'transparent', intent: 'debug', treatment: 'solid', disabled: true,
      insetInlineStart: 'default', insetInlineEnd: 'insetVertical' }),
  ] } })
  const [icon, legacy, debug] = app.findAll('button')
  expect(icon.attributes()).toMatchObject({
    'data-icon-button-size': 'xs', 'aria-label': 'Icon', 'aria-pressed': 'false',
    'data-button-intent': 'action', 'data-button-radius': 'system', 'data-button-prominence': 'high',
  })
  expect(icon.classes()).toContain(dsPrefix + '-button--sm')
  expect(legacy.attributes()).toMatchObject({ 'data-button-intent': 'action', 'data-button-treatment': 'transparent' })
  expect(legacy.attributes()).toMatchObject({ 'data-button-inset-start': 'insetVertical', 'data-button-inset-end': 'default' })
  expect(debug.attributes()).toMatchObject({ 'data-button-inset-start': 'default', 'data-button-inset-end': 'insetVertical' })
  expect(debug.attributes()).toMatchObject({ 'data-button-intent': 'debug', 'data-button-treatment': 'solid',
    'data-button-prominence': 'high', 'data-button-state': 'disabled' })
  app.unmount()
})

it('hydrates system in light before subscribing and releasing the local media listener', async () => {
  const media = { matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() }
  vi.mocked(window.matchMedia).mockReturnValueOnce(media as unknown as MediaQueryList)
  const app = () => createSSRApp({
    render: () => h(Provider, { theme: brandTheme, mode: 'system' }, () => h(Button)),
  })
  const host = document.createElement('div')
  host.innerHTML = await renderToString(app())
  const boundary = host.firstElementChild!
  expect(boundary.getAttribute('data-theme')).toBe('light')
  const client = app()
  client.mount(host)
  await nextTick()
  expect(host.firstElementChild).toBe(boundary)
  expect(boundary.getAttribute('data-theme')).toBe('dark')
  expect(media.addEventListener).toHaveBeenCalledOnce()
  client.unmount()
  expect(media.removeEventListener).toHaveBeenCalledWith('change', media.addEventListener.mock.calls[0][1])
})

it('switches the provider appearance using the same precomputed palette and CSS', async () => {
  const theme = defineTheme({ name: 'Aliases', colors: { one: '#ABCDEF', two: '#123456' },
    roles: { accent: 'one' }, dark: { roles: { accent: 'two' } } })
  const app = mount(Provider, { props: { theme, mode: 'light' } })
  const style = app.get('style').element
  const css = style.textContent
  expect(css?.match(/--alma-color-palette-one-500:/g)).toHaveLength(1)
  for (const seed of ['one', 'two'])
    expect(css).toContain('--alma-color-role-accent-500:var(--alma-color-palette-' + seed + '-500)')
  await app.setProps({ mode: 'dark' })
  expect(app.attributes('data-theme')).toBe('dark')
  expect(app.get('style').element).toBe(style)
  expect(style.textContent).toBe(css)
  app.unmount()
})
