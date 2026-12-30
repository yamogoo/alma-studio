import { expect, it } from 'vitest'
import { dsPrefix } from '@alma-tokens/tokens/prefix'
import { defaultTheme, defineTheme, token, type AlmaDefineTheme } from '@alma-tokens/alma-ui/theme'
import { brandTheme, editorTheme } from '../storybook/theme/alma.theme'
import { axes } from '../contracts/visual'
import button from '../contracts/button.json'

const role = 'color.role.accent.650'
const surface = 'color.surface.accent.solid.high.default.bg'
const height = 'sizing.archetype.control.md.height'
const fromJS = (input: unknown) => defineTheme(input as AlmaDefineTheme)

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
  } satisfies AlmaDefineTheme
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

it('regenerates palettes and typography from the base and binds extensions in both modes', async () => {
  const { themeScopes, almaFrostTheme } = await import('../theme')
  const cssName = (suffix: string) => '--' + dsPrefix + '-' + suffix
  const reference = (suffix: string) => 'var(' + cssName(suffix) + ')'
  const base = defineTheme({
    name: 'Base', base: almaFrostTheme, colors: { lime: '#D7F75B', ocean: '#123456' },
    roles: { accent: 'lime' }, font: { sans: 'Inter', mono: 'IBM Plex Mono', baseSize: 16 },
    extends: { roles: { promo: 'ocean' }, tokens: { 'brand.gap': '8px', 'brand.ink': { path: 'color.role.promo.500' } } },
  })
  const child = defineTheme({
    name: 'Child', base, colors: { ocean: '#ABCDEF' }, roles: { accent: 'ocean' },
    font: { baseSize: 18 }, modes: { dark: { font: { sans: 'Arial' }, tokens: { [role]: '#121212' } } },
    extends: { tokens: { 'brand.border': token('color.role.accent.500') } },
  })
  expect(base.value('brand.gap')).toBe('8px')
  expect(child.value('brand.gap')).toBe('8px')
  expect(child.value('color.role.promo.500')).toBe(reference('color-palette-ocean-500'))
  expect(child.value('color.palette.ocean.500')).toBe('#ABCDEF')
  expect(base.value(role)).toBe(reference('color-palette-lime-650'))
  expect(child.value(role)).toBe(reference('color-palette-ocean-650'))
  expect(child.value(role, 'dark')).toBe('#121212')
  expect(child.value('brand.border')).toBe(reference('color-role-accent-500'))
  expect(themeScopes(child).light).toMatchObject({
    [cssName('color-palette-ocean-500')]: '#ABCDEF',
    [cssName('color-role-promo-500')]: reference('color-palette-ocean-500'),
    [cssName('brand-ink')]: reference('color-role-promo-500'),
    [cssName('typography-body-md-fontfamily')]: '"Inter"',
    [cssName('typography-body-md-fontsize')]: '18px',
    [cssName('effect-background-page-blur')]: '12px',
  })
  expect(themeScopes(child).dark[cssName('typography-body-md-fontfamily')]).toBe('"Arial"')
  expect(themeScopes(base).dark[cssName('color-palette-ocean-500')]).toBe('#123456')
  expect(Object.isFrozen(child.overrides.extends?.tokens)).toBe(true)
})

it('validates generated settings, extension references and CSS values', () => {
  for (const patch of [
    { colors: { blue: '#zzz' } }, { roles: { accent: 'missing' } },
    { extends: { roles: { accent: 'blue' } } },
    { extends: { tokens: { 'color.role.accent.500': '#fff' } } },
    { extends: { tokens: { danger: '1px;}</style>' } } },
    { extends: { tokens: { self: { path: 'self' } } } },
    { font: { sans: '</style>' } }, { font: { baseSize: -1 } },
    { base: defaultTheme, extends: defaultTheme },
  ]) expect(() => fromJS({ name: 'bad', ...patch })).toThrow()
})

it('resolves each role by appearance, then local default, then the parent appearance', () => {
  const base = defineTheme({
    name: 'Alma', base: defaultTheme,
    colors: { lime: '#D7F75B', violet: '#8B5CF6', gray: '#737576', slate: '#64748B', cyan: '#00CDCD', spare: '#102030' },
    roles: { accent: 'lime', action: 'violet', neutral: 'gray' },
    light: { roles: { accent: 'violet' } },
    dark: { roles: { action: 'cyan', neutral: 'slate', promo: 'slate' } },
    extends: { roles: { promo: 'lime' } },
  })
  const ref = (name: string) => 'var(--' + dsPrefix + '-color-palette-' + name + '-500)'
  expect(base.value('color.role.accent.500')).toBe(ref('violet'))
  expect(base.value('color.role.action.500')).toBe(ref('violet'))
  expect(base.value('color.role.neutral.500')).toBe(ref('gray'))
  expect(base.value('color.role.accent.500', 'dark')).toBe(ref('lime'))
  expect(base.value('color.role.action.500', 'dark')).toBe(ref('cyan'))
  expect(base.value('color.role.promo.500', 'dark')).toBe(ref('slate'))
  expect(base.value('color.palette.spare.500', 'dark')).toBe('#102030')
  const child = defineTheme({ name: 'Child', base, roles: { action: 'lime' },
    light: { roles: { action: 'gray' } }, extends: { roles: { promo: 'cyan' } } })
  expect(child.value('color.role.action.500')).toBe(ref('gray'))
  expect(child.value('color.role.action.500', 'dark')).toBe(ref('lime'))
  expect(child.value('color.role.neutral.500', 'dark')).toBe(ref('slate'))
  expect(child.value('color.role.promo.500', 'dark')).toBe(ref('cyan'))
  const legacy = defineTheme({ name: 'Legacy', extends: child, dark: { roles: { promo: 'spare' } } })
  expect(legacy.value('color.role.promo.500', 'dark')).toBe(ref('spare'))
  expect(Object.isFrozen(child.overrides.light.roles)).toBe(true)
  expect(() => defineTheme({ name: 'Bad', dark: { roles: { accent: 'missing' } } })).toThrow(/dark.roles.*missing/)
  expect(() => defineTheme({ name: 'Bad', base, light: { roles: { typo: 'lime' } } })).toThrow(/unknown role/)
  expect(() => fromJS({ name: 'Bad', dark: null })).toThrow()
})

it('accepts explicit InteractiveCard pairs without broadening the shared Card vocabulary',()=>{
  const base={revision:51 as const,intents:['panel','neutral']}
  const custom={intent:'ocean',treatment:'quiet'}
  const theme=(pairs:typeof custom[])=>defineTheme({name:'cards',cardSurface:{...base,interactivePairs:pairs}})
  expect(theme([custom]).overrides.cardSurface?.intents).toEqual(base.intents)
  expect(()=>theme([custom,custom])).toThrow('Invalid InteractiveCard')
  expect(()=>theme([{intent:'neutral',treatment:'solid'}])).toThrow('Invalid InteractiveCard')
  expect(()=>theme([{...custom,treatment:'quiet]'}])).toThrow('Invalid InteractiveCard')
  expect(()=>theme([{...custom,intent:'item'}])).toThrow('Invalid InteractiveCard')
})
