import { propertyKind, type CompatibleDimensions } from './recipeTokenKinds.ts'
import { scopeDeclarations, validateCssGraph } from '@alma-tokens/core-tokens/css-scopes'
import { publicCssName } from '@alma-tokens/core-tokens/public-naming'
import { dsPrefix } from './prefix.ts'
import { paths, internal, base, dark, compact, comfortable } from './themeProfile.ts'

export type TokenPath = typeof paths[number]
type Color = Extract<TokenPath, `color.${string}`>
type Dimension = Exclude<TokenPath, Color>
type Reference<P extends TokenPath> = { readonly path: P }
export type TokenOverrides = {
  readonly [P in TokenPath]?: P extends Color
    ? `#${string}` | `oklch(${string})` | 'transparent' | Reference<Color>
    : `${number}px` | Reference<CompatibleDimensions<P, Dimension>>
}
export type Appearance = 'light' | 'dark'
export type Density = 'default' | 'compact' | 'comfortable'

export function token<P extends TokenPath>(path: P): Reference<P> {
  return Object.freeze({ path })
}

const names = new Map<string, string>(paths.map(path => [path, publicCssName(dsPrefix + '.' + path)]))
const reverse = new Map([...names].map(([path, name]) => [name, path]))

export function isTokenPath(path: string): path is TokenPath {
  return names.has(path)
}

export const themeColorSteps = Object.freeze([...new Set(paths.flatMap(path =>
  path.startsWith('color.role.') ? [Number(path.split('.').at(-1))] : []))].sort((a, b) => a - b))

function validColor(value: string) {
  if (value === 'transparent' || /^#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i.test(value)) return true
  const match = /^oklch\((\d*\.?\d+%?) +(\d*\.?\d+%?) +(-?\d*\.?\d+)(?:deg)?(?: *\/ *(\d*\.?\d+%?))?\)$/.exec(value)
  const unit = (s: string) => parseFloat(s) <= (s.endsWith('%') ? 100 : 1)
  return !!match && unit(match[1]) && Number.isFinite(parseFloat(match[2])) &&
    Number.isFinite(Number(match[3])) && unit(match[4] ?? '1')
}

export function tokenPatch(values: TokenOverrides = {}, context: string): TokenOverrides {
  if (!values || typeof values !== 'object' || Array.isArray(values)) throw Error(context + ': expected tokens')
  return Object.freeze(Object.fromEntries(Object.entries(values).flatMap<[string, string | Reference<TokenPath>]>(([path, value]) => {
    const error = (detail: string) => Error(`${context}.tokens.${path}: ${detail}`)
    if (!names.has(path)) throw error('unknown Vue token')
    if (value === undefined) return []
    const color = path.startsWith('color.')
    if (typeof value === 'string') {
      const pixels = /^\d*\.?\d+px$/.test(value) && Number.isFinite(parseFloat(value))
      if (!(color ? validColor(value) : pixels)) throw error(color ? 'invalid color' : 'expected non-negative px')
      return [[path, value]]
    }
    if (!value || typeof value !== 'object' || Object.keys(value).length !== 1 ||
        typeof value.path !== 'string' || !names.has(value.path)) throw error('unknown reference ' + value?.path)
    if (color !== value.path.startsWith('color.')) throw error('incompatible reference ' + value.path)
    if (!color) {
      const target = propertyKind(path.split('.').at(-1)!)
      const source = propertyKind(value.path.split('.').at(-1)!)
      if (target && source !== target) throw error('expected a ' + target + ' token, received ' + value.path)
    }
    return [[path, token(value.path)]]
  })))
}

const cssNames = [...names.values(), ...internal.map(name => '--' + dsPrefix + '-' + name)]
function decode(rows: string) {
  return new Map(rows.replace(/\$(\d+)/g, (_, index) => cssNames[index]).split('\n').map(row => {
    const end = row.indexOf(':')
    return [cssNames[Number(row.slice(0, end))], row.slice(end + 1)]
  }))
}
const standard = decode(base)
const variants = { light: new Map<string, string>(), dark: decode(dark), default: new Map<string, string>(),
  compact: decode(compact), comfortable: decode(comfortable) }

export function profileValue(name: string, mode: Appearance, density: Density) {
  return variants[density].get(name) ?? variants[mode].get(name) ?? standard.get(name)
}

export type Scope = Readonly<Record<string, string>>
export function resolveScope(values: TokenOverrides, mode: Appearance, theme: string, generated?: ReadonlyMap<string, string>): Scope {
  const patch = new Map(generated)
  for (const [path, value] of Object.entries(values)) {
    if (value !== undefined) patch.set(names.get(path)!, typeof value === 'string' ? value : `var(${names.get(value.path)})`)
  }
  if (!patch.size) return Object.freeze({})
  const profile = new Map([...standard, ...variants[mode]])
  try {
    validateCssGraph(new Map([...profile, ...patch]))
  } catch (error) {
    const detail = String(error).replace(/--[\w-]+/g, name => reverse.get(name) ?? name)
    throw Error(`${theme}.${mode}.tokens: ${detail}`)
  }
  return Object.freeze(Object.fromEntries(scopeDeclarations(profile, patch)))
}

export function tokenValue(scope: Scope, path: TokenPath, mode: Appearance, density: Density) {
  const name = names.get(path)
  if (!name) throw Error('Unknown Vue token ' + path)
  return scope[name] ?? profileValue(name, mode, density)!
}
