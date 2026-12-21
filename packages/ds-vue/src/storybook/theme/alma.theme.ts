import { defaultTheme, defineTheme, token } from '@alma-tokens/ds-vue/theme'

export const brandTheme = defineTheme({
  name: 'brand',
  extends: defaultTheme,
  defaults: { control: { size: 'md' } },
  tokens: {
    'color.role.accent.650': token('color.palette.blue.500'),
    'color.surface.accent.solid.high.default.bg': token('color.role.accent.650'),
    'color.surface.accent.solid.high.default.fg': '#090B13',
  },
  modes: {
    dark: { tokens: { 'color.role.accent.650': '#91A7FF' } },
  },
  components: {
    Button: { defaults: { intent: 'accent', treatment: 'solid', prominence: 'high', radiusStrategy: 'full' } },
    IconButton: { defaults: { treatment: 'subtle' } },
    Input: { defaults: { treatment: 'subtle' } },
  },
})

export const editorTheme = defineTheme({
  name: 'editor',
  extends: brandTheme,
  defaults: { control: { size: 'sm' } },
  components: { Button: { defaults: { radiusStrategy: 'system' } } },
})

export default editorTheme
