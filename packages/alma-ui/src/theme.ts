import {canonicalTreatments,isClassicVersion} from '@alma-tokens/tokens/recipe-facets'
import {mergeCorners} from "@alma-tokens/tokens/corners"
import {compilePlatform,type PlatformContext} from '@alma-tokens/compiler'
import { inputBindings } from './inputBindings.ts'
import { frostDeclarations, fontDeclarations, themeDeclarations, variable, type ThemeSettings, type ThemeExtensions, type ThemeFont } from './themeSettings.ts'
import { materialFields, materialOwners, validateMaterials, type MaterialConfig, type MaterialOwner } from '@alma-tokens/tokens/materials'
import { backgroundDeclarations, libraryDeclarations, type BackgroundBindings, type BackgroundTarget, type PaintLibrary } from '@alma-tokens/tokens/backgrounds'
import { dsPrefix } from '@alma-tokens/tokens/prefix'
import {
  isTokenPath, profileValue, resolveScope, tokenPatch, tokenValue, type Appearance, type Density,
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
export interface AlmaThemeOverrides extends PaintLibrary, ThemeSettings {
  readonly platform?:PlatformContext
  readonly cardSurface?: {
    readonly interactivePairs?:readonly {readonly intent:string;readonly treatment:string}[]
    readonly treatments?:SurfaceTreatments;readonly itemTreatments?:SurfaceTreatments;readonly revision?:47|49|50|51;readonly intents:readonly string[]}
  readonly controlSurface?: {
    readonly treatments?:SurfaceTreatments
    readonly inputTreatments?:SurfaceTreatments
    readonly revision?:47|50|51
    readonly separator?: 'semantic'|'surface'
    readonly intents: readonly string[]
    readonly inputIntents?: readonly string[]
    readonly buttonIntents?: readonly string[]
    readonly prominence?: 'low' | 'high' | false
  }
  readonly cornerGeometry?: import('@alma-tokens/tokens/corners').CornerGeometry
  readonly shapes?: import('@alma-tokens/tokens/shapes').ShapeLibrary
  readonly shapeBindings?:Record<string,import('@alma-tokens/tokens/shapes').ShapeReference>
  readonly materials?: MaterialConfig['materials']
  readonly materialRecipes?: MaterialConfig['materialRecipes']
  readonly backgrounds?: BackgroundBindings
  readonly icons?: { readonly library?: string }
  readonly defaults?: { readonly control?: { readonly size?: ControlSize } }
  readonly components?: Components
  readonly tokens?: TokenOverrides
  readonly modes?: { readonly [M in Appearance]?: { readonly font?: ThemeFont; readonly materials?: NonNullable<NonNullable<MaterialConfig['modes']>['light']>['materials']; readonly tokens?: TokenOverrides; readonly backgrounds?: BackgroundBindings } }
}
export interface AlmaDefineTheme extends Omit<AlmaThemeOverrides, 'extends'> {
  readonly name: string
  readonly base?: AlmaTheme
  readonly extends?: ThemeExtensions | AlmaTheme
}
const frost = Symbol('AlmaFrost')
const resolved = Symbol('Alma theme')
export interface AlmaTheme {
  readonly platform?:ReturnType<typeof compilePlatform>
  readonly name: string
  readonly gradients: NonNullable<PaintLibrary['gradients']>
  readonly assets: NonNullable<PaintLibrary['assets']>
  readonly overrides: AlmaThemeOverrides
  readonly icons: { readonly library: string }
  readonly components: Visual
  readonly [frost]: boolean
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

function mergePreset<T extends object>(base:T|undefined,local:T){
  const inherited=base as import('@alma-tokens/tokens/materials').MaterialPatch|undefined
  const patch=local as import('@alma-tokens/tokens/materials').MaterialPatch
  if(!inherited?.procedure||!patch.procedure)return {...base,...local}
  return {...base,...local,procedure:{...inherited.procedure,...patch.procedure,
    values:{...inherited.procedure.values,...patch.procedure.values}}}
}

function mergePresets<T extends object>(base?: Record<string, T>, patch?: Record<string, T>) {
  return freezeCopy({ ...base, ...Object.fromEntries(Object.entries(patch ?? {}).map(([id, value]) =>
    [id, mergePreset(base?.[id],value)])) }) as Record<string, T>
}

function mergeFields<T extends object>(base: T | undefined, patch: T | undefined, path: string): T | undefined {
  if (patch === undefined) return base
  if (!patch || typeof patch !== 'object' || Array.isArray(patch)) throw Error(path + ': expected object')
  return freezeCopy({ ...base, ...Object.fromEntries(Object.entries(patch).filter(([, value]) => value !== undefined)) }) as T
}

function mergeFont(base: ThemeFont | undefined, patch: ThemeFont | undefined, path: string) {
  check(patch, ['semanticScale','readingProfile','sans', 'display', 'heading', 'mono', 'baseSize', 'scale', 'model', 'weights', 'calibration', 'enabledRoles', 'lineHeightMode'], path)
  if (!patch) return base
  return Object.freeze({ ...mergeFields(base, patch, path),
    weights: mergeFields(base?.weights, patch.weights, path + '.weights'),
    calibration: mergeFields(base?.calibration, patch.calibration, path + '.calibration') })
}

function resolve(name: string, parent: AlmaTheme | undefined, patch: AlmaThemeOverrides, useFrost = parent?.[frost] ?? false): AlmaTheme {
  check(patch, ['platform', 'cardSurface', 'controlSurface', 'colors', 'roles', 'light', 'dark', 'colorProfile', 'font', 'extends', 'cornerGeometry','shapes','shapeBindings','materials', 'materialRecipes', 'icons', 'defaults', 'components', 'tokens', 'modes', 'gradients', 'assets', 'backgrounds'], name)
  check(patch.defaults, ['control'], name + '.defaults')
  check(patch.components, Object.keys(axes), name + '.components')
  check(patch.modes, ['light', 'dark'], name + '.modes')
  check(patch.icons, ['library'], name + '.icons')
  const library = patch.icons?.library
  if (library !== undefined && (typeof library !== 'string' || !/^[a-z][a-z0-9-]*$/.test(library))) {
    throw Error(name + '.icons.library: expected a library name')
  }
  const base = parent?.overrides
  const authored=patch.platform===undefined?base?.platform:freezeCopy(patch.platform)
  const platform=patch.platform===undefined?parent?.platform:compilePlatform(authored!,dsPrefix)
  check(patch.cardSurface,['intents','revision','treatments','itemTreatments','interactivePairs'],name+'.cardSurface')
  const cardSurface=patch.cardSurface?freezeCopy({...base?.cardSurface,...patch.cardSurface}):base?.cardSurface
  if(cardSurface){
    checkTreatments(cardSurface.treatments,cardSurface.revision,base?.cardSurface?.treatments,['solid','transparent'])
    checkTreatments(cardSurface.itemTreatments,cardSurface.revision,base?.cardSurface?.itemTreatments,['solid','transparent'])
    const ids=cardSurface.intents
    if(cardSurface.revision!==undefined&&cardSurface.revision!==47&&cardSurface.revision!==49&&!isClassicVersion(cardSurface.revision))throw Error('Unsupported CardSurface revision')
    if((base?.cardSurface?.revision!==undefined||cardSurface.revision!==undefined)&&((!isClassicVersion(cardSurface.revision)&&!ids.includes('item'))||!ids.includes('panel')))
      throw Error('Missing mandatory CardSurface profile')
    if(!Array.isArray(ids)||!ids.length||new Set(ids).size!==ids.length||
      ids.some(id=>typeof id!=='string'||!/^[a-z][a-z0-9-]*$/.test(id)||base?.cardSurface&&!base.cardSurface.intents.includes(id)))
      throw Error('Invalid CardSurface intents')
    const pairs=cardSurface.interactivePairs
    if(pairs!==undefined){
      if(cardSurface.revision!==51||!Array.isArray(pairs))throw Error('InteractiveCard pairs require Classic 51')
      const keys=new Set<string>()
      for(const pair of pairs){
        check(pair,['intent','treatment'],name+'.cardSurface.interactivePairs')
        if(!pair||![pair.intent,pair.treatment].every(id=>typeof id==='string'&&/^[a-z][a-z0-9-]*$/.test(id))||
          pair.intent==='item'||ids.includes(pair.intent)&&canonicalTreatments.some(value=>value===pair.treatment)||
          keys.has(pair.intent+'/'+pair.treatment)||base?.cardSurface&&!base.cardSurface.interactivePairs?.some(
            source=>source.intent===pair.intent&&source.treatment===pair.treatment))throw Error('Invalid InteractiveCard pair')
        keys.add(pair.intent+'/'+pair.treatment)
      }
    }
  }
  check(patch.controlSurface, ['revision','intents','treatments','inputTreatments', 'inputIntents', 'buttonIntents', 'prominence', 'separator'], name + '.controlSurface')
  const controlSurface = patch.controlSurface ? freezeCopy({ ...base?.controlSurface, ...patch.controlSurface }) : base?.controlSurface
  if (controlSurface) {
    if(controlSurface.separator!==undefined && !['semantic','surface'].includes(controlSurface.separator))
      throw Error('Invalid Separator source')
    checkTreatments(controlSurface.treatments,controlSurface.revision,base?.controlSurface?.treatments,['solid'])
    checkTreatments(controlSurface.inputTreatments,controlSurface.revision,base?.controlSurface?.inputTreatments,['solid','outline'])
    const ids = controlSurface.intents
    if(controlSurface.revision!==undefined&&controlSurface.revision!==47&&!isClassicVersion(controlSurface.revision))throw Error('Unsupported ControlSurface revision')
    if(controlSurface.revision!==undefined&&((controlSurface.revision!==51&&ids.includes('action'))||!ids.includes('neutral')||controlSurface.prominence!==undefined))
      throw Error('Invalid Core 47 ControlSurface')
    if (!Array.isArray(ids) || !ids.length || ids.some(id => typeof id !== 'string' || !id.trim()) || new Set(ids).size !== ids.length)
      throw Error(name + '.controlSurface.intents requires unique active intents')
    if (controlSurface.prominence !== undefined && ![false, 'low', 'high'].includes(controlSurface.prominence))
      throw Error('Invalid ControlSurface prominence')
    const inputs = controlSurface.inputIntents
    if (inputs && (!Array.isArray(inputs) || !inputs.length || new Set(inputs).size !== inputs.length ||
      inputs.some(id => id === 'primary' || id === 'plain' || (isClassicVersion(controlSurface.revision)?!/^[a-z][a-z0-9-]*$/.test(id):!ids.includes(id)) ||
        base?.controlSurface?.inputIntents && !base.controlSurface.inputIntents.includes(id))))
      throw Error('Invalid Input intent selection')
    const supported = controlSurface.buttonIntents
    if (supported && (!Array.isArray(supported) || !supported.length || new Set(supported).size !== supported.length ||
      supported.some(id => !ids.includes(id) || base?.controlSurface?.buttonIntents && !base.controlSurface.buttonIntents.includes(id))))
      throw Error('Invalid Button intent selection')
    if (base?.controlSurface && ids.some(id => !base.controlSurface!.intents.includes(id)))
      throw Error('A derived theme may only narrow the inherited control intents')
  }
  check(patch.extends, ['roles', 'tokens'], name + '.extends')
  const colors = mergeFields(base?.colors, patch.colors, name + '.colors')
  const roles = mergeFields(base?.roles, patch.roles, name + '.roles')
  const colorProfile = patch.colorProfile === undefined ? base?.colorProfile : patch.colorProfile
  const font = mergeFont(base?.font, patch.font, name + '.font')
  const extensions = patch.extends === undefined ? base?.extends : Object.freeze({
    roles: mergeFields(base?.extends?.roles, patch.extends.roles, name + '.extends.roles'),
    tokens: mergeFields(base?.extends?.tokens, patch.extends.tokens, name + '.extends.tokens'),
  })
  const localRoles: Readonly<Record<string, string | undefined>> = { ...patch.roles, ...patch.extends?.roles }
  function appearancePatch(mode: Appearance) {
    const path = name + '.' + mode
    check(patch[mode], ['roles'], path)
    // Keep only inherited exceptions that were not replaced by a local default.
    const inherited = Object.entries(base?.[mode]?.roles ?? {}).filter(([role]) =>
      !Object.hasOwn(localRoles, role) || localRoles[role] === undefined)
    const roles = mergeFields(Object.fromEntries(inherited), patch[mode]?.roles, path + '.roles')
    return roles && Object.keys(roles).length ? Object.freeze({ roles }) : undefined
  }
  const light = appearancePatch('light')
  const dark = appearancePatch('dark')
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
    const sparse=controlSurface?.revision!==undefined
    const active=sparse&&key==='Button'?controlSurface.buttonIntents??controlSurface.intents:
      sparse&&key==='IconButton'?controlSurface.intents:undefined
    const axesForRevision=active?{...contract,intent:active}:contract
    if(sparse&&['Button','IconButton','Input'].includes(key)&&values&&
      ('prominence' in values&&values.prominence!==undefined||'treatment' in values&&values.treatment==='subtle'))
      throw Error('Unavailable Core 47 surface selection for '+key)
    const defaults = mergeAxes<Visual[keyof Visual]>(
      axesForRevision, inherited, supportsMaterial && values
        ? Object.fromEntries(Object.entries(values).filter(([key]) => key !== 'material')) : values, path + '.defaults')
    if ('intent' in defaults && defaults.intent === 'debug' && 'prominence' in defaults && defaults.prominence && defaults.prominence !== 'high') {
      throw Error(path + '.defaults.prominence: debug requires high')
    }
    return [key, Object.freeze({ defaults: material === undefined ? defaults : Object.freeze({ ...defaults, material }) })]
  })))
  const size = control.size === undefined ? {} : { size: control.size }
  // The unconfigured icon action uses Transparent on historical themes.
  // Select the preset's Solid only for an implicit default, never an authored value.
  const iconTreatment=controlSurface?.treatments&&!controlSurface.treatments.includes('transparent')
    ? 'solid' as const : builtins.IconButton.treatment
  const effective = Object.freeze({
    Surface: components.Surface!.defaults!, Popover: components.Popover!.defaults!, Sidebar: components.Sidebar!.defaults!,
    Button: Object.freeze({ ...builtins.Button, ...size, ...components.Button?.defaults }),
    Group: Object.freeze({ ...builtins.Group, ...components.Group?.defaults }),
    Tooltip: Object.freeze({ ...builtins.Tooltip, ...components.Tooltip?.defaults }),
    Icon: Object.freeze({ ...builtins.Icon, ...components.Icon?.defaults }),
    AlmaBrand: Object.freeze({ ...builtins.AlmaBrand, ...components.AlmaBrand?.defaults }),
    Image: Object.freeze({ ...builtins.Image, ...components.Image?.defaults }),
    IconButton: Object.freeze({ ...builtins.IconButton, treatment:iconTreatment, ...size, ...components.IconButton?.defaults }),
    InputStepper: Object.freeze({ ...builtins.InputStepper,
      ...(controlSurface?.revision===51 ? {treatment:iconTreatment} : {}),
      ...components.InputStepper?.defaults }),
    Input: Object.freeze({ ...builtins.Input, ...size, ...components.Input?.defaults }),
    Badge: Object.freeze({ ...builtins.Badge, ...components.Badge?.defaults }),
  })
  const tokens = Object.freeze({ ...base?.tokens, ...tokenPatch(patch.tokens, name + '.light/dark') })
  function modePatch(mode: Appearance) {
    const path = name + '.modes.' + mode
    check(patch.modes?.[mode], ['tokens', 'backgrounds', 'materials', 'font'], path)
    return Object.freeze({
      font: mergeFont(base?.modes?.[mode]?.font, patch.modes?.[mode]?.font, path + '.font'),
      materials: mergePresets(base?.modes?.[mode]?.materials, patch.modes?.[mode]?.materials),
      backgrounds: mergeBackgrounds(base?.modes?.[mode]?.backgrounds, patch.modes?.[mode]?.backgrounds),
      tokens: Object.freeze({
        ...base?.modes?.[mode]?.tokens, ...tokenPatch(patch.modes?.[mode]?.tokens, path),
      }),
    })
  }
  const modes = Object.freeze({ light: modePatch('light'), dark: modePatch('dark') })
  if(controlSurface?.revision===51){
    for(const owner of ['Button','IconButton','InputStepper','Input'] as const){
      const choices=owner==='Input'?controlSurface.inputTreatments:controlSurface.treatments
      const treatment=effective[owner].treatment
      if(choices&&treatment!=='inherit'&&!choices.some(t=>t===treatment))throw Error(owner+' default requires active treatment '+treatment)
    }
  }
  if (controlSurface && effective.Input.intent === 'accent' && !(controlSurface.inputIntents ?? controlSurface.intents).includes('accent'))
    throw Error('Input default requires ControlSurface.accent')
  if (controlSurface) for (const owner of ['Button', 'IconButton', 'InputStepper'] as const) {
    const intent = effective[owner].intent
    const available = owner === 'Button' ? controlSurface.buttonIntents ?? controlSurface.intents : controlSurface.intents
    if (intent !== 'inherit' && !available.includes(intent === 'neutralInverse' ? 'neutral-inverse' : intent))
      throw Error(owner + ' default requires ControlSurface.' + intent)
  }
  const corners=mergeCorners(base?.cornerGeometry,patch.cornerGeometry)
  const shapes=patch.shapes?freezeCopy({...base?.shapes,...patch.shapes}):base?.shapes
  const shapeBindings=patch.shapeBindings?freezeCopy({...base?.shapeBindings,...patch.shapeBindings}):base?.shapeBindings
  const overrides = Object.freeze({ ...(corners&&{cornerGeometry:freezeCopy(corners)}),...(shapes&&{shapes}),...(shapeBindings&&{shapeBindings}),...(authored && {platform:authored}), ...(controlSurface && { controlSurface }), ...(cardSurface && {cardSurface}), colors, roles, light, dark, colorProfile, font, extends: extensions, materials, materialRecipes, icons, defaults: Object.freeze({ control }), components, tokens, modes, gradients, assets, backgrounds })
  validateMaterials({ materials, materialRecipes,
    components: Object.fromEntries(materialOwners.map(owner => [owner, { defaults: { material: components[owner]?.defaults?.material } }])),
    modes: {
    light: { materials: modes.light.materials }, dark: { materials: modes.dark.materials },
  } }, name)
  const reuseScopes = parent && useFrost === parent[frost] && ['controlSurface', 'tokens', 'modes', 'gradients', 'assets', 'backgrounds', 'colors', 'roles', 'light', 'dark', 'colorProfile', 'font', 'extends']
    .every(key => patch[key as keyof AlmaThemeOverrides] === undefined)
  const generated = reuseScopes ? undefined : themeDeclarations(overrides)
  function scope(mode: Appearance) {
    const declarations = generated!(mode)
    if (useFrost) frostDeclarations(declarations)
    const type = mergeFont(font, modes[mode].font, name + '.modes.' + mode + '.font')
    if(type?.semanticScale!==undefined&&type.semanticScale!==1)throw Error('Unknown typography scale')
    if(type&&type.semanticScale!==font?.semanticScale)throw Error('Typography scale is shared across modes')
    if (type) fontDeclarations(type, declarations)
    const values = resolveScope({ ...tokens, ...modes[mode].tokens }, mode, name, declarations)
    const bindings = mergeBackgrounds(backgrounds, modes[mode].backgrounds)
    const layers = backgroundDeclarations(paintLibrary, bindings, Object.keys(bindings) as BackgroundTarget[], dsPrefix)
    const slots:Record<string,string> = controlSurface ? {...inputBindings(mode)} : {}
    if(controlSurface && controlSurface.revision===undefined && !controlSurface.prominence){
      const prefix='--'+dsPrefix+'-color-'
      for(const intent of controlSurface.intents){
        const source=intent.replace('neutral-inverse','neutralinverse')
        for(const state of ['default','hover','pressed','focused','selected','disabled']){
          for(const channel of ['bg','fg','border']){
            const suffix=state+'-'+channel
            const key=prefix+'controlsurface-'+source+'-outline-'+suffix
            const expression=profileValue(key,mode,'default')
            if(expression)slots[key]=expression
          }
        }
      }
    }
    return Object.freeze({ ...values, ...slots, ...Object.fromEntries(paints), ...Object.fromEntries(layers) })
  }
  const scopes = reuseScopes ? parent[resolved] : Object.freeze({
    light: scope('light'),
    dark: scope('dark'),
  })
  return Object.freeze({
    name, ...(platform && {platform}), gradients, assets, icons: Object.freeze({ library: icons?.library ?? 'alma' }), components: effective, overrides, [frost]: useFrost, [resolved]: scopes,
    value(path: TokenPath, mode: Appearance = 'light', density: Density = 'default') {
      if (!isTokenPath(path)) {
        const key = variable(path)
        if (Object.hasOwn(scopes[mode], key)) return scopes[mode][key]
      }
      if(platform){
        const key=variable(path)
        const value=scopes[mode][key]??platform.scopes[density]?.[key]
        if(value!==undefined)return value
      }
      return tokenValue(scopes[mode], path, mode, density)
    },
  })
}

export const defaultTheme = resolve('Alma', undefined, {})
export const almaFrostTheme = resolve('AlmaFrost', defaultTheme, {}, true)

// Preserve literal leaves without admitting extra configuration keys through
// a generic constraint. Stop at a resolved parent and at primitive leaves.
type Checked<T, Shape> = {
  [K in keyof T]: K extends keyof Shape
    ? T[K] extends readonly unknown[] ? T[K] : T[K] extends object
      ? K extends 'base' | 'extends' ? T[K] : Checked<T[K], Extract<Shape[K], object>>
      : T[K]
    : never
}
type Explicit<T> = {
  readonly [K in keyof T as undefined extends T[K] ? never : K]:
    T[K] extends object ? Explicit<T[K]> : T[K]
}
type AddedPaths<T> =
  | (T extends { extends: { tokens: infer Tokens } } ? keyof Tokens & string : never)
  | (T extends { extends: { roles: infer Roles } } ? `color.role.${keyof Roles & string}.${number}` : never)
  | (T extends { colors: infer Colors } ? `color.palette.${keyof Colors & string}.${number}` : never)
  | (T extends { extends: AlmaTheme } ? Parameters<T['extends']['value']>[0] : never)
  | (T extends { base: AlmaTheme } ? Parameters<T['base']['value']>[0] : never)
type DefinedTheme<T extends AlmaDefineTheme> = AlmaTheme & {
  readonly name: T['name']
  readonly overrides: Explicit<Omit<T, 'name' | 'base' | 'extends'>>
  value(path: AddedPaths<T>, mode?: Appearance, density?: Density): string
}

export function defineTheme<const T extends AlmaDefineTheme>(input: T & Checked<T, AlmaDefineTheme>): DefinedTheme<T> {
  const { name, base, extends: extension, ...patch } = input
  if (typeof name !== 'string' || !name.trim()) throw Error('Expected theme name')
  // Older presets supplied the resolved parent in extends.
  const legacy = extension && typeof extension === 'object' && resolved in extension
  if (legacy && base !== undefined) throw Error(name + ': choose one base theme')
  const parent = legacy ? extension : base === undefined ? defaultTheme : base
  // Only raw JS objects can contain parent cycles. Defined parents are flattened.
  if (!parent?.[resolved] || !legacy && extension && typeof extension === 'object' && 'extends' in extension) {
    const field = base !== undefined ? 'base' : 'extends'
    const seen = new Set<object>([input])
    let node = input[field] as AlmaDefineTheme | undefined
    while (node) {
      if (seen.has(node)) throw Error(name + '.' + field + ': circular theme')
      seen.add(node)
      node = (node.base ?? node.extends) as AlmaDefineTheme | undefined
    }
    throw Error(name + '.' + field + ': expected a defined theme')
  }
  return resolve(name, parent, { ...patch, extends: legacy ? undefined : extension }) as DefinedTheme<T>
}

export function withOverrides(parent: AlmaTheme, patch: AlmaThemeOverrides) {
  return resolve(parent.name, parent, patch)
}

type SurfaceTreatments=readonly (typeof canonicalTreatments[number])[]
function checkTreatments(values:SurfaceTreatments|undefined,revision:number|undefined,parent:SurfaceTreatments|undefined,required:SurfaceTreatments){
  if(values===undefined)return
  if(revision!==51||!Array.isArray(values)||new Set(values).size!==values.length||
     values.some(value=>!canonicalTreatments.includes(value)||parent&&!parent.includes(value))||
     required.some(value=>!values.includes(value)))throw Error('Invalid active Surface treatments')
}
