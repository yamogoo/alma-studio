import { materialFields, materialOwners, validateMaterials, type MaterialConfig, type MaterialOwner } from '@alma-tokens/tokens/materials'
import { backgroundDeclarations, libraryDeclarations, type BackgroundBindings, type BackgroundTarget, type PaintLibrary } from '@alma-tokens/tokens/backgrounds'
import { dsPrefix } from '@alma-tokens/tokens/prefix'
import {
  resolveScope, tokenPatch, tokenValue, type Appearance, type Density,
  type Scope, type TokenOverrides, type TokenPath,
} from '@alma-tokens/tokens/theme'
import { axes, builtins, type ControlSize, type Visual } from './contracts/visual.ts'

export { token, type TokenPath, type TokenOverrides, type Density } from '@alma-tokens/tokens/theme'

type Defaults<C extends keyof Visual> = C extends 'Button' | 'IconButton'
  ? Partial<Visual[C]> & (
      | { readonly intent?: Exclude<Visual[C]['intent'], 'debug'> }
      | { readonly intent: 'debug', readonly prominence?: 'high' }
    )
  : Partial<Visual[C]>
type Components = { readonly [C in keyof Visual]?: { readonly defaults?: Defaults<C> } }
export interface AlmaThemeOverrides extends PaintLibrary {
  readonly materials?: MaterialConfig['materials']
  readonly materialRecipes?: MaterialConfig['materialRecipes']
  readonly backgrounds?: BackgroundBindings
  readonly icons?: { readonly library?: string }
  readonly defaults?: { readonly control?: { readonly size?: ControlSize } }
  readonly components?: Components
  readonly tokens?: TokenOverrides
  readonly modes?: { readonly [M in Appearance]?: { readonly materials?: NonNullable<NonNullable<MaterialConfig['modes']>['light']>['materials']; readonly tokens?: TokenOverrides; readonly backgrounds?: BackgroundBindings } }
}
export interface AlmaThemeInput extends AlmaThemeOverrides {
  readonly name: string
  readonly extends?: AlmaTheme
}
const resolved = Symbol('Alma theme')
export interface AlmaTheme {
  readonly name: string
  readonly gradients: NonNullable<PaintLibrary['gradients']>
  readonly assets: NonNullable<PaintLibrary['assets']>
  readonly overrides: AlmaThemeOverrides
  readonly icons: { readonly library: string }
  readonly components: Visual
  readonly [resolved]: Readonly<Record<Appearance, Scope>>
  value(path: TokenPath, mode?: Appearance, density?: Density): string
}

export function themeScopes(theme: AlmaTheme) {
  return theme[resolved]
}

function check(object: object | undefined, allowed: readonly string[], path: string) {
  if (object === undefined) return
  if (!object || typeof object !== 'object' || Array.isArray(object)) throw Error(path + ': expected object')
  for (const key of Object.keys(object)) {
    if (!allowed.includes(key)) throw Error(path + '.' + key + ': unknown field')
  }
}

function mergeAxes<T extends object>(contract: { [K in keyof T]: readonly T[K][] },
  inherited: Partial<T> | undefined, patch: Partial<T> | undefined, path: string) {
  check(patch, Object.keys(contract), path)
  const result: Partial<T> = { ...inherited }
  for (const key of Object.keys(contract) as (keyof T)[]) {
    const value = patch?.[key]
    if (value === undefined) continue
    if (!contract[key].includes(value)) throw Error(path + '.' + String(key) + ': unsupported value')
    result[key] = value
  }
  return Object.freeze(result)
}

function freezeCopy<T extends object>(value: T): T {
  const copy = Array.isArray(value) ? value.map(freezeValue) :
    Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, freezeValue(entry)]))
  return Object.freeze(copy) as T
}
function freezeValue(value: unknown): unknown {
  return value && typeof value === 'object' ? freezeCopy(value) : value
}

function mergeBackgrounds(base: BackgroundBindings = {}, patch: BackgroundBindings = {}) {
  const result = { ...base }
  for (const target of Object.keys(patch) as BackgroundTarget[]) {
    result[target] = Object.freeze({ ...base[target], ...patch[target] })
  }
  return Object.freeze(result)
}

function mergePresets<T extends object>(base?: Record<string, T>, patch?: Record<string, T>) {
  return freezeCopy({ ...base, ...Object.fromEntries(Object.entries(patch ?? {}).map(([id, value]) =>
    [id, { ...base?.[id], ...value }])) }) as Record<string, T>
}

function resolve(name: string, parent: AlmaTheme | undefined, patch: AlmaThemeOverrides): AlmaTheme {
  check(patch, ['materials', 'materialRecipes', 'icons', 'defaults', 'components', 'tokens', 'modes', 'gradients', 'assets', 'backgrounds'], name)
  check(patch.defaults, ['control'], name + '.defaults')
  check(patch.components, Object.keys(axes), name + '.components')
  check(patch.modes, ['light', 'dark'], name + '.modes')
  check(patch.icons, ['library'], name + '.icons')
  const library = patch.icons?.library
  if (library !== undefined && (typeof library !== 'string' || !/^[a-z][a-z0-9-]*$/.test(library))) {
    throw Error(name + '.icons.library: expected a library name')
  }
  const base = parent?.overrides
  const materials = mergePresets(base?.materials, patch.materials)
  const materialRecipes = freezeCopy(Object.fromEntries(materialOwners.flatMap(owner => {
    const inherited = base?.materialRecipes?.[owner], local = patch.materialRecipes?.[owner]
    if (!inherited && !local) return []
    for (const key of ['material', ...materialFields] as const) {
      if (!inherited?.locked?.[key]) continue
      const value = key === 'material' ? local?.material : local?.overrides?.[key]
      if (value !== undefined || local?.locked?.[key] === false)
        throw Error(name + '.materialRecipes.' + owner + '.' + key + ': locked by parent')
    }
    return [[owner, { ...inherited, ...local, overrides: { ...inherited?.overrides, ...local?.overrides },
      locked: { ...inherited?.locked, ...local?.locked } }]]
  }))) as MaterialConfig['materialRecipes']
  check(patch.materialRecipes, materialOwners, name + '.materialRecipes')
  const gradients = Object.freeze({ ...base?.gradients, ...freezeCopy(patch.gradients ?? {}) })
  const assets = Object.freeze({ ...base?.assets, ...freezeCopy(patch.assets ?? {}) })
  const backgrounds = mergeBackgrounds(base?.backgrounds, patch.backgrounds)
  const paintLibrary = { gradients, assets }
  const paints = libraryDeclarations(paintLibrary, dsPrefix)
  const icons = library === undefined ? base?.icons : Object.freeze({ library })
  const control = mergeAxes<{ size: ControlSize }>({ size: axes.Input.size },
    base?.defaults?.control, patch.defaults?.control, name + '.defaults.control')
  const components: Components = Object.freeze(Object.fromEntries(Object.entries(axes).map(([key, contract]) => {
    const component = key as keyof Visual
    const path = name + '.components.' + key
    const entry = patch.components?.[component]
    check(entry, ['defaults'], path)
    const supportsMaterial = materialOwners.includes(component as MaterialOwner)
    const inherited = base?.components?.[component]?.defaults
    const values = entry?.defaults
    const requested = patch.components?.[component as MaterialOwner]?.defaults?.material
    const material = requested === undefined ? base?.components?.[component as MaterialOwner]?.defaults?.material : requested
    const defaults = mergeAxes<Visual[keyof Visual]>(
      contract, inherited, supportsMaterial && values
        ? Object.fromEntries(Object.entries(values).filter(([key]) => key !== 'material')) : values, path + '.defaults')
    if ('intent' in defaults && defaults.intent === 'debug' && 'prominence' in defaults && defaults.prominence && defaults.prominence !== 'high') {
      throw Error(path + '.defaults.prominence: debug requires high')
    }
    return [key, Object.freeze({ defaults: material === undefined ? defaults : Object.freeze({ ...defaults, material }) })]
  })))
  const size = control.size === undefined ? {} : { size: control.size }
  const effective = Object.freeze({
    Surface: components.Surface!.defaults!, Popover: components.Popover!.defaults!, Sidebar: components.Sidebar!.defaults!,
    Button: Object.freeze({ ...builtins.Button, ...size, ...components.Button?.defaults }),
    Group: Object.freeze({ ...builtins.Group, ...components.Group?.defaults }),
    Tooltip: Object.freeze({ ...builtins.Tooltip, ...components.Tooltip?.defaults }),
    Icon: Object.freeze({ ...builtins.Icon, ...components.Icon?.defaults }),
    AlmaBrand: Object.freeze({ ...builtins.AlmaBrand, ...components.AlmaBrand?.defaults }),
    Image: Object.freeze({ ...builtins.Image, ...components.Image?.defaults }),
    IconButton: Object.freeze({ ...builtins.IconButton, ...size, ...components.IconButton?.defaults }),
    InputStepper: Object.freeze({ ...builtins.InputStepper, ...components.InputStepper?.defaults }),
    Input: Object.freeze({ ...builtins.Input, ...size, ...components.Input?.defaults }),
    Badge: Object.freeze({ ...builtins.Badge, ...components.Badge?.defaults }),
  })
  const tokens = Object.freeze({ ...base?.tokens, ...tokenPatch(patch.tokens, name + '.light/dark') })
  function modePatch(mode: Appearance) {
    const path = name + '.modes.' + mode
    check(patch.modes?.[mode], ['tokens', 'backgrounds', 'materials'], path)
    return Object.freeze({
      materials: mergePresets(base?.modes?.[mode]?.materials, patch.modes?.[mode]?.materials),
      backgrounds: mergeBackgrounds(base?.modes?.[mode]?.backgrounds, patch.modes?.[mode]?.backgrounds),
      tokens: Object.freeze({
        ...base?.modes?.[mode]?.tokens, ...tokenPatch(patch.modes?.[mode]?.tokens, path),
      }),
    })
  }
  const modes = Object.freeze({ light: modePatch('light'), dark: modePatch('dark') })
  const overrides = Object.freeze({ materials, materialRecipes, icons, defaults: Object.freeze({ control }), components, tokens, modes, gradients, assets, backgrounds })
  validateMaterials({ materials, materialRecipes,
    components: Object.fromEntries(materialOwners.map(owner => [owner, { defaults: { material: components[owner]?.defaults?.material } }])),
    modes: {
    light: { materials: modes.light.materials }, dark: { materials: modes.dark.materials },
  } }, name)
  function scope(mode: Appearance) {
    const values = resolveScope({ ...tokens, ...modes[mode].tokens }, mode, name)
    const bindings = mergeBackgrounds(backgrounds, modes[mode].backgrounds)
    const layers = backgroundDeclarations(paintLibrary, bindings, Object.keys(bindings) as BackgroundTarget[], dsPrefix)
    return Object.freeze({ ...values, ...Object.fromEntries(paints), ...Object.fromEntries(layers) })
  }
  const reuseScopes = parent && patch.tokens === undefined && patch.modes === undefined &&
    patch.gradients === undefined && patch.assets === undefined && patch.backgrounds === undefined
  const scopes = reuseScopes ? parent[resolved] : Object.freeze({
    light: scope('light'),
    dark: scope('dark'),
  })
  return Object.freeze({
    name, gradients, assets, icons: Object.freeze({ library: icons?.library ?? 'alma' }), components: effective, overrides, [resolved]: scopes,
    value(path: TokenPath, mode: Appearance = 'light', density: Density = 'default') {
      return tokenValue(scopes[mode], path, mode, density)
    },
  })
}

export const defaultTheme = resolve('Alma', undefined, {})

// Preserve literal leaves without admitting extra configuration keys through
// a generic constraint. Stop at a resolved parent and at primitive leaves.
type Checked<T, Shape> = {
  [K in keyof T]: K extends keyof Shape
    ? T[K] extends object
      ? K extends 'extends' ? T[K] : Checked<T[K], Extract<Shape[K], object>>
      : T[K]
    : never
}
type Explicit<T> = {
  readonly [K in keyof T as undefined extends T[K] ? never : K]:
    T[K] extends object ? Explicit<T[K]> : T[K]
}
type DefinedTheme<T extends AlmaThemeInput> = AlmaTheme & {
  readonly name: T['name']
  readonly overrides: Explicit<Omit<T, 'name' | 'extends'>>
}

export function defineTheme<const T extends AlmaThemeInput>(input: T & Checked<T, AlmaThemeInput>): DefinedTheme<T> {
  const { name, extends: parent = defaultTheme, ...patch } = input
  if (typeof name !== 'string' || !name.trim()) throw Error('Expected theme name')
  // Resolved parents are immutable and flattened. Check raw JS chains before rejecting them.
  const seen = new Set<object>([input])
  for (let node: object | undefined = parent; node; node = (node as AlmaThemeInput).extends) {
    if (seen.has(node)) throw Error(name + '.extends: circular theme')
    seen.add(node)
  }
  if (!parent?.[resolved]) throw Error(name + '.extends: expected a defined theme')
  return resolve(name, parent, patch) as DefinedTheme<T>
}

export function withOverrides(parent: AlmaTheme, patch: AlmaThemeOverrides) {
  return resolve(parent.name, parent, patch)
}
