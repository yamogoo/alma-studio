// Small, SSR-safe subset used by the Vue adapter as well as the recipe definitions.
export const CONTROL_SIZES = ['sm','md','lg','xl'] as const
export const ICON_SIZES = ['sm','md','lg'] as const
export const PROMINENCES = ['low','medium','high'] as const
export const SURFACE_INTENTS = ['neutral','neutralInverse','accent','action','danger','success','warning','info'] as const
export const COLOR_TREATMENTS = ['solid','subtle','transparent'] as const
export const insets = ['default','insetVertical'] as const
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
