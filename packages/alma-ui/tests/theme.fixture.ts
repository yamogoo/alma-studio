import { createApp, h, ref } from 'vue'

import { dsPrefix, Text, Button, Badge, MenuItem, IconButton, Input, AlmaThemeProvider, Dialog, applyTheme, defaultTheme, defineTheme } from '@alma-tokens/alma-ui'
import { brandTheme, editorTheme } from '../src/storybook/theme/alma.theme'

createApp({
  render: () => [
    h(Button, { id: 'plain' }, () => 'Alma'),
    h(Button, { id: 'legacy', variant: 'transparent' }, () => 'Legacy'),
    h(Button, { id: 'modern', intent: 'accent' }, () => 'Modern'),
    h(IconButton, { id: 'icon', label: 'Settings' }),
    h(Input, { 'aria-label': 'Base' }),
    h('div', { 'data-theme':'alma-frost-dark', style:{ '--alma-color-text-primary-fg':'var(--alma-color-ink-50)' } }, [
      h(MenuItem, { id:'frostSelection', selected:true, label:'Export CSS' }),
      h('div', { 'data-theme':'light' }, [h(MenuItem, { id:'nestedSelection', selected:true, label:'Export JSON' })]),
    ]),
    h(Badge, { id: 'badge' }, () => 'Base'),
  ],
}).mount('#base')

const generated = defineTheme({
  name: 'generated', base: defaultTheme, font: { sans: 'Arial', baseSize: 19 },
  colors: { ocean: '#123456', plum: '#8B5CF6' }, roles: { accent: 'ocean' },
  light: { roles: { accent: 'plum', promo: 'plum' } },
  extends: { roles: { promo: 'ocean' }, tokens: { 'brand.ink': { path: 'color.role.promo.500' } } },
})
const palette = defineTheme({ name: 'brand', tokens: { 'color.palette.deepblue.650': '#126456' } })
const geometry = defineTheme({ name: 'custom', extends: brandTheme, tokens: {
  'sizing.archetype.control.md.height': '51px',
  'color.surface.accent.solid.high.hover.bg': '#123456',
} })
const clicks = ref(0)
const mode = ref<'light' | 'dark'>('dark')
const density = ref<'compact' | 'comfortable'>('compact')
const action = (id: string, props = {}) => h(Button, { id, ...props }, () => id)
createApp({
  render: () => [
    h(AlmaThemeProvider, { theme: brandTheme }, () => [
      action('brand'),
      action('instance', { style: { [`--${dsPrefix}-button-surface-default-background`]: '#112233' } }),
      h(IconButton, { id: 'tiny', size: 'xs', name: 'check', label: 'Confirm', pressed: false,
        onClick: () => { clicks.value++ } }),
      h('output', { id: 'clicks' }, clicks.value),
      h(AlmaThemeProvider, { theme: editorTheme, mode: mode.value, density: density.value }, () => [
        action('editor'), action('danger', { size: 'lg', intent: 'danger' }),
        h(Input, { 'aria-label': 'Editor' }),
        h(AlmaThemeProvider, { id: 'local', overrides: { components: { Button: { defaults: { size: 'md' } } } } }, () => [
          h(Dialog, { title: 'Scoped dialog' }, {
            trigger: () => action('confirm'), default: () => action('inside'),
          }),
        ]),
        h(AlmaThemeProvider, { theme: defaultTheme }, () => [action('reset'), action('resetModern', { intent: 'accent' })]),
        h('div', { 'data-theme': 'light' }, [action('htmlLight')]),
      ]),
      h(AlmaThemeProvider, { theme: geometry }, () => [
        action('custom'),
        h(AlmaThemeProvider, { theme: defaultTheme }, () => action('resetSize', { intent: 'accent', size: 'md' })),
      ]),
    ]),
    h(AlmaThemeProvider, { theme: generated, mode: mode.value }, () => [
      h(Text, { id: 'generated' }, () => 'Preview'),
      h(AlmaThemeProvider, { theme: defaultTheme }, () => h(Text, { id: 'plainText' }, () => 'Reset')),
    ]),
    h(AlmaThemeProvider, { theme: palette }, () => action('palette', { intent: 'accent' })),
    h(AlmaThemeProvider, { overrides: { defaults: { control: { size: 'md' } } } }, () => action('sizeOnly', { intent: 'accent' })),
    h('div', { 'data-theme': mode.value, 'data-density': density.value }, [
      action('refSmall', { intent: 'accent', size: 'sm' }), action('reference', { intent: 'accent' }), action('refDanger', { intent: 'danger' }), action('refLegacy'),
    ]),
    h('button', { id: 'change', onClick() {
      mode.value = 'light'
      density.value = 'comfortable'
      applyTheme('dark')
    } }, 'Change'),
  ],
}).mount('#app')
