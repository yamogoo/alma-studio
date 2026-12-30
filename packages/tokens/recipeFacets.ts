import { publicCssName } from '@alma-tokens/core-tokens/public-naming'

// Small, SSR-safe subset used by the Vue adapter as well as the recipe definitions.
export const CONTROL_SIZES = ['sm','md','lg','xl'] as const
export const ICON_SIZES = ['sm','md','lg'] as const
export const PROMINENCES = ['low','medium','high'] as const
export const SURFACE_INTENTS = ['neutral','neutralInverse','accent','action','danger','success','warning','info'] as const
export const LEGACY_COLOR_TREATMENTS = ['solid','subtle','transparent'] as const
export const COLOR_TREATMENTS = [...LEGACY_COLOR_TREATMENTS,'outline'] as const
export const actionVariants = ['inverse','contrast','material','link'] as const
export const canonicalTreatments = ['solid','outline','transparent'] as const
const classicVersions = [50,51] as const
export const latestCoreRevision = classicVersions[classicVersions.length - 1]

/** Read the semantic revision before normalization or persistence. A project
 * format version, schema version or ProductDS release number cannot replace it. */
export function assertCurrentCore(config: unknown) {
  const version = (config as { themes?: { revision?: { version?: unknown } } } | null)?.themes?.revision?.version
  if (version === latestCoreRevision) return
  const received = typeof version === 'number' || typeof version === 'string' ? String(version) : 'unknown'
  throw Error('Unsupported Core ' + received + '. This build requires Core ' + latestCoreRevision + '. The original data was left unchanged.')
}

export const isClassicVersion = (version: unknown): version is typeof classicVersions[number] =>
  classicVersions.some(revision => version === revision)
// Core 48 extends bindings while retaining the Core 47 surface vocabulary.
export const isSparseVersion = (version: unknown): version is 47 | 48 | 49 | typeof classicVersions[number] => version === 47 || version === 48 || version === 49 || isClassicVersion(version)
// The two historical sparse revisions expose interactive states only on Item.
export const itemOnlyCardStates = (version: unknown) => version === 47 || version === 48
export const supportsMetaBindings = (version: unknown) => version === 48 || version === 49 || isClassicVersion(version)
export const surfaceTreatments = (revision?:unknown) => isSparseVersion((revision as {version?:number}|undefined)?.version) ? canonicalTreatments : revision ? COLOR_TREATMENTS : LEGACY_COLOR_TREATMENTS
export const insets = ['default','insetVertical'] as const
export const inputPresentations = ['primary','plain'] as const
export type InputPresentation = typeof inputPresentations[number]

/** Translate historical Input names at the API boundary, before semantic lookup. */
export function inputSelection(intent?: string, presentation?: string, allowed?: readonly string[]) {
  if (intent === 'primary' || intent === 'plain') {
    if (presentation !== undefined && presentation !== intent) throw Error('Conflicting Input presentation')
    presentation = intent
    intent = undefined
  }
  if (presentation !== undefined && presentation !== 'primary' && presentation !== 'plain')
    throw Error('Unavailable Input presentation ' + presentation)
  if (intent !== undefined && (!intent || (allowed && !allowed.includes(intent))))
    throw Error('Unavailable Input ControlSurface.' + intent)
  return { presentation: presentation ?? 'primary', ...(intent !== undefined && { intent }) }
}
export const inputAxes = {
  size: ['sm','md','lg'], intent: ['primary','plain','accent'], treatment: COLOR_TREATMENTS, prominence: PROMINENCES,
} as const
export const groupAxes = {
  orientation: ['vertical','horizontal'], gap: ['none','sm','md','lg'], widthStrategy: ['fill','auto'],
} as const
export const buttonDefaults = {
  size: 'lg', intent: 'accent', treatment: 'solid', prominence: 'high', radiusStrategy: 'system',
  insetInlineStart: 'insetVertical', insetInlineEnd: 'insetVertical',
} as const
export const inputDefaults = { size:'md', intent:'primary', treatment:'solid', prominence:'low' } as const
export const groupDefaults = { orientation: 'vertical', gap: 'md', widthStrategy: 'fill' } as const
export const iconDefaults = { size: 'md' } as const

/** Composition polarity is independent of the surface owner's intent vocabulary. */
export type CompositionIntent = 'primary' | 'inverse'
export function compositionVariable(prefix: string, name: string, intent?: CompositionIntent) {
  if (intent !== 'inverse') return name
  const root = '--' + prefix + '-'
  if (!name.startsWith(root)) throw Error('Unknown composition variable ' + name)
  return root + 'recipe-inverse-' + name.slice(root.length)
}

/** Explicit color and alpha inputs to a surface recipe. Use the same public
 * names as the compiler. Alpha replaces the source alpha, not content opacity. */
export interface SurfacePaintTokens {
  backgroundToken?: string
  foregroundToken?: string
  opacityToken?: string
}
export function surfacePaintTokens(prefix:string, owner:'itemsurface.item'|'cardsurface.panel'|'controlsurface.neutral',
  intent:CompositionIntent|undefined, tokens:SurfacePaintTokens, base:string) {
  function color(path:string, channel:'bg'|'fg') {
    const start = prefix+'.color.'+owner+'.'
    const [treatment,state,role,...extra] = path.slice(start.length).split('.')
    if (!path.startsWith(start) || !canonicalTreatments.some(t=>t===treatment) ||
        !(state==='default' || (owner==='itemsurface.item' && state==='selected')) || role!==channel || extra.length)
      throw Error('Invalid '+channel+' binding for '+owner+' · '+path)
    return recipeColor(prefix,path,intent)
  }
  let backgroundColor = tokens.backgroundToken === undefined ? undefined : color(tokens.backgroundToken,'bg')
  const foreground = tokens.foregroundToken === undefined ? undefined : color(tokens.foregroundToken,'fg')
  if (tokens.opacityToken !== undefined) {
    const path = tokens.opacityToken
    const start = prefix+'.opacity.alpha.'
    if (!path.startsWith(start) || !/^(?:100|[1-9]?[0-9])$/.test(path.slice(start.length)))
      throw Error('Invalid opacity binding · '+path)
    backgroundColor = 'oklch(from '+(backgroundColor ?? base)+' l c h / var('+publicCssName(path)+'))'
  }
  return { backgroundColor, color:foreground }
}

export function recipeColor(prefix:string, path:string, intent?:CompositionIntent) {
  return 'var('+compositionVariable(prefix,publicCssName(path),intent)+')'
}
