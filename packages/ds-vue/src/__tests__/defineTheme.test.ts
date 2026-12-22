import { expect, it } from 'vitest'
import { dsPrefix } from '@alma-tokens/tokens/prefix'
import { defaultTheme, defineTheme, token, type AlmaThemeInput } from '@alma-tokens/ds-vue/theme'
import { brandTheme, editorTheme } from '../storybook/theme/alma.theme'
import { axes } from '../contracts/visual'
import button from '../contracts/button.json'

const role = 'color.role.accent.650'
const surface = 'color.surface.accent.solid.high.default.bg'
const height = 'sizing.archetype.control.md.height'
const fromJS = (input: unknown) => defineTheme(input as AlmaThemeInput)

it('rejects aliases across geometry families in theme patches', () => {
  const radius = 'sizing.archetype.control.md.radius'
  expect(() => fromJS({ name: 'invalid', tokens: { [radius]: token(height) } })).toThrow(/radius/)
  expect(() => defineTheme({ name: 'valid', tokens: {
    [radius]: token('sizing.archetype.control.sm.radius'),
    [height]: token('sizing.archetype.control.md.minheight'),
  } })).not.toThrow()
})

it('keeps the lightweight axes aligned with Figma and separates fallback from inheritance', () => {
  expect(button.axes).toMatchObject(axes.Button)
  expect(defineTheme({ name: 'implicit' }).components).toEqual(defaultTheme.components)
  expect(defaultTheme.overrides.components?.Button?.defaults?.size).toBeUndefined()
  expect(defaultTheme.value(role)).toBe(`var(--${dsPrefix}-color-palette-deepblue-650)`)
  const parent = defineTheme({ name: 'specific', components: { Button: { defaults: { size: 'lg' } } } })
  const child = defineTheme({ name: 'child', extends: parent, defaults: { control: { size: 'sm' } } })
  expect(child.components.Button.size).toBe('lg')
  expect(child.components.Input.size).toBe('sm')
  expect(child.components.Badge).toEqual({ intent: 'accent' })
})

it('merges only explicit leaves, preserves mode precedence and isolates same-name branches', () => {
  const input = {
    name: 'editor', extends: editorTheme,
    components: { Button: { defaults: { intent: undefined, prominence: 'medium' } } },
    tokens: { [role]: '#123456', [height]: '0px', [surface]: undefined },
  } satisfies AlmaThemeInput
  const child = defineTheme(input)
  const sibling = defineTheme({ name: 'editor', extends: editorTheme, modes: {
    dark: { tokens: { [role]: 'oklch(50% 0.2 270 / 50%)' } },
  } })
  expect(child.components.Button).toEqual({ ...editorTheme.components.Button, prominence: 'medium' })
  expect(child.value(role)).toBe('#123456')
  expect(child.value(height)).toBe('0px')
  expect(child.value(role, 'dark')).toBe('#91A7FF')
  expect(sibling.value(role, 'dark')).toBe('oklch(50% 0.2 270 / 50%)')
  expect(child.value(surface)).toBe(`var(--${dsPrefix}-color-role-accent-650)`)
  expect(brandTheme.components.Button.size).toBe('md')
  expect(editorTheme.components.Button.prominence).toBe('high')
  expect(Object.isFrozen(input.components.Button.defaults)).toBe(false)
  expect(Object.isFrozen(child.components.Button)).toBe(true)
  expect(Object.isFrozen(child.overrides.tokens)).toBe(true)
})

it('reports JS inheritance cycles, invalid axes and inherited debug conflicts', () => {
  const loop = { name: 'a', extends: {} }
  loop.extends = { name: 'b', extends: loop }
  expect(() => fromJS(loop)).toThrow(/a.extends.*circular/)
  for (const defaults of [{ pressed: false }, { variant: 'solid' }, { size: null }, { size: 'xs' }]) {
    expect(() => fromJS({ name: 'bad', components: { Button: { defaults } } })).toThrow(/bad.components.Button.defaults/)
  }
  const debug = defineTheme({ name: 'debug', components: { Button: { defaults: { intent: 'debug' } } } })
  expect(() => defineTheme({ name: 'bad', extends: debug, components: {
    Button: { defaults: { prominence: 'low' } },
  } })).toThrow('bad.components.Button.defaults.prominence')
})

it('checks both final graphs including standard aliases and diagnoses full dependency routes', () => {
  expect(() => defineTheme({ name: 'loop', extends: brandTheme, modes: {
    dark: { tokens: { [role]: token(surface) } },
  } })).toThrow(/loop.dark.tokens.*color.role.accent.650 → color.surface.accent.solid.high.default.bg → color.role.accent.650/)
  expect(() => defineTheme({ name: 'profile', tokens: {
    'color.palette.deepblue.650': token(role),
  } })).toThrow(/profile.light.tokens.*deepblue.650 → color.role.accent.650 → color.palette.deepblue.650/)
  for (const value of [null, '#000; }body{', 'oklch(200% 0 0)', 'var(--unsafe)', token(height), { path: 'missing' }]) {
    expect(() => fromJS({ name: 'bad', tokens: { [role]: value } })).toThrow(/bad.*light.*tokens.color.role.accent.650/)
  }
  expect(() => fromJS({ name: 'bad', tokens: { [height]: '-1px' } })).toThrow(height)
  expect(() => fromJS({ name: 'bad', tokens: { missing: '#fff' } })).toThrow('missing')
})

it('inherits gradient definitions and binds backgrounds independently of colors', async () => {
  const { themeStyles } = await import('../composables/themeStyles')
  const sky = { name: 'Sky', layers: [{ type: 'linear' as const, angle: 110, x: 50, y: 50, stops: [
    { color: 'info/500', position: 0, opacity: 100 }, { color: 'accent/500', position: 100, opacity: 20 },
  ] }] }
  const parent = defineTheme({ name: 'sky', gradients: { sky }, modes: {
    light: { backgrounds: { 'surface/solid': { gradient: 'sky' } } },
  } })
  const child = defineTheme({ name: 'child', extends: parent, backgrounds: { 'button/solid': { gradient: 'none' } } })
  sky.layers[0].angle = 12
  expect(parent.gradients.sky.layers[0].angle).toBe(110)
  expect(Object.isFrozen(parent.gradients.sky.layers[0])).toBe(true)
  const css = themeStyles(child, defaultTheme)
  expect(css).toContain('--alma-gradient-sky:linear-gradient(110deg')
  expect(css).toContain('--alma-effect-background-surface-treatment-solid-image:var(--alma-gradient-sky)')
  expect(css).toContain('--alma-effect-background-button-treatment-solid-image:none')
  expect(css).not.toContain('undefined;')
  expect(() => defineTheme({ name:'bad', backgrounds:{card:{image:'missing'}} })).toThrow(/Unknown image/)
})
