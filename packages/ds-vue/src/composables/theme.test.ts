import { afterEach, expect, it } from 'vitest'
import { applyTheme, preferredTheme } from './theme'

const root = document.documentElement
const initialTheme = root.getAttribute('data-theme')
const initialColorScheme = root.style.colorScheme

afterEach(() => {
  if (initialTheme === null) root.removeAttribute('data-theme')
  else root.setAttribute('data-theme', initialTheme)
  root.style.colorScheme = initialColorScheme
})

it('applyTheme synchronizes the document theme attribute and native color scheme', () => {
  applyTheme('dark')
  expect(root.dataset.theme).toBe('dark')
  expect(root.style.colorScheme).toBe('dark')

  applyTheme('light')
  expect(root.dataset.theme).toBe('light')
  expect(root.style.colorScheme).toBe('light')
})

it('applyTheme accepts an independent root and preserves other attributes and styles', () => {
  applyTheme('light')
  const preview = document.createElement('section')
  preview.dataset.density = 'compact'
  preview.style.width = '240px'

  applyTheme('dark', preview)
  expect(preview.dataset.theme).toBe('dark')
  expect(preview.style.colorScheme).toBe('dark')
  expect(preview.dataset.density).toBe('compact')
  expect(preview.style.width).toBe('240px')
  expect(root.dataset.theme).toBe('light')
  expect(root.style.colorScheme).toBe('light')
})

it.each([
  { value: 'light', systemDark: true, expected: 'light' },
  { value: 'dark', systemDark: false, expected: 'dark' },
  { value: 'system', systemDark: true, expected: 'dark' },
  { value: 'system', systemDark: false, expected: 'light' },
  { value: null, systemDark: true, expected: 'dark' },
  { value: undefined, systemDark: false, expected: 'light' },
  { value: 'DARK', systemDark: false, expected: 'light' },
  { value: {}, systemDark: true, expected: 'dark' },
])(
  'preferredTheme resolves $value with systemDark=$systemDark to $expected',
  ({ value, systemDark, expected }) => {
    expect(preferredTheme(value, systemDark)).toBe(expected)
  },
)
