// @vitest-environment node
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { expect, it } from 'vitest'
import { AlmaThemeProvider } from '../composables/useAlmaTheme'
import Button from '../components/actions/button/Button.vue'
import { brandTheme, editorTheme } from '../storybook/theme/alma.theme'
import { dsPrefix } from '@alma-tokens/tokens/prefix'

it('renders isolated, deterministic presets without browser globals', async () => {
  const render = (theme: typeof brandTheme | typeof editorTheme) => renderToString(createSSRApp({
    render: () => h(AlmaThemeProvider, { theme, mode: 'system' }, () => h(Button)),
  }))
  const [brand, editor] = await Promise.all([render(brandTheme), render(editorTheme)])
  expect(brand).toContain('data-theme="light"')
  expect(brand).toContain(dsPrefix + '-button--md')
  expect(editor).toContain(dsPrefix + '-button--sm')
  expect(editor).toContain('<style>@scope')
  expect(await render(brandTheme)).toBe(brand)
})

it('renders the standard material fallback without requiring DOM or WebGL', async () => {
  const html = await renderToString(createSSRApp({ render: () => h(Button, { material: 'liquidGlass' }, () => 'Save') }))
  expect(html).toContain('data-renderer="standard"')
  expect(html).not.toContain('<canvas')
  expect(html).toContain('Save')
})
