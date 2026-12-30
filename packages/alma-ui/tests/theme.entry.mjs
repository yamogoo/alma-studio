import assert from 'node:assert/strict'
import { defineTheme, token } from '@alma-tokens/alma-ui/theme'

const theme = defineTheme({
  name: 'node',
  tokens: { 'color.role.accent.650': token('color.palette.blue.500') },
})
assert.match(theme.value('color.role.accent.650'), /^var\(--[\w-]+-color-palette-blue-500\)$/)
