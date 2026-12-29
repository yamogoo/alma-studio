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
