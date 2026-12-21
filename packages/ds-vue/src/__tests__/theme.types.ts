import { defineTheme, token, type AlmaThemeOverrides } from '@alma-tokens/ds-vue/theme'

const patch = {
  components: { Button: { defaults: { size: 'xl' } }, IconButton: { defaults: { size: 'xs' } } },
  tokens: { 'sizing.archetype.control.sm.gap': '0px' },
} satisfies AlmaThemeOverrides
const theme = defineTheme({ name: 'checked', ...patch })
const literal: 'checked' = theme.name
const xl: 'xl' = theme.overrides.components.Button.defaults.size

defineTheme({ name: literal, components: {
  // @ts-expect-error unknown component
  Link: {},
} })
defineTheme({ name: literal, components: { Button: { defaults: {
  // @ts-expect-error misspelled attribute
  raduisStrategy: 'full',
} } } })
defineTheme({ name: literal, components: { Button: { defaults: {
  // @ts-expect-error xs belongs to IconButton
  size: 'xs',
} } } })
defineTheme({ name: literal, components: { Input: { defaults: {
  // @ts-expect-error unsupported Input treatment
  treatment: 'transparent',
} } } })
defineTheme({ name: literal, components: { Badge: { defaults: {
  // @ts-expect-error unsupported Badge intent
  intent: 'danger',
} } } })
defineTheme({ name: literal, components: { Button: { defaults: {
  // @ts-expect-error behavior cannot be themed
  disabled: false,
} } } })
defineTheme({ name: literal, tokens: {
  // @ts-expect-error outside the Vue palette
  'color.palette.blue.501': '#abc',
} })
// @ts-expect-error non-existent token target
token('color.role.accent.648')
defineTheme({ name: literal, tokens: {
  // @ts-expect-error incompatible reference
  'color.role.accent.650': token('sizing.archetype.control.md.height'),
} })
defineTheme({ name: literal, tokens: {
  // @ts-expect-error geometry requires px
  'sizing.archetype.control.md.height': '2rem',
} })

defineTheme({ name: literal, components: { Button: {
  // @ts-expect-error debug supports high prominence only
  defaults: { intent: 'debug', prominence: 'medium' },
} } })
