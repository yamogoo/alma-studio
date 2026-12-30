import {buttonDefaults,inputDefaults,groupDefaults,iconDefaults,inputAxes,groupAxes,insets as buttonInsets,
 CONTROL_SIZES,ICON_SIZES,COLOR_TREATMENTS,PROMINENCES,SURFACE_INTENTS} from '@alma-tokens/tokens/recipe-facets'
import type { RadiusStrategy } from './control.ts'

const control = ['sm', 'md', 'lg'] as const

export type TooltipSize = 'sm' | 'md'
export type IconSize = 'sm' | 'md' | 'lg'
const button = {
  intent: ['accent', 'danger', 'success', 'warning', 'info', 'action', 'neutral', 'debug', 'neutralInverse'] satisfies (typeof SURFACE_INTENTS[number] | 'debug')[],
  treatment: COLOR_TREATMENTS,
  prominence: ['high','medium','low'] satisfies (typeof PROMINENCES[number])[],
  size: CONTROL_SIZES,
  radiusStrategy: ['system', 'full', 'harmonic'] satisfies RadiusStrategy[],
} as const

export const axes = {
  Button: { ...button, insetInlineStart: buttonInsets, insetInlineEnd: buttonInsets },
  Group: groupAxes,
  Surface: {}, Popover: {}, Sidebar: {},
  Tooltip: { size: ['sm', 'md'] satisfies TooltipSize[] },
  Icon: { size: ICON_SIZES },
  AlmaBrand: { size: control },
  Image: { size: control, layout: ['thumbnail', 'wide'], fit: ['cover', 'contain'] },
  IconButton: { ...button, size: ['xs', ...button.size] },
  Input: inputAxes,
  InputStepper: {
    size: ['inherit', 'xs', ...inputAxes.size],
    intent: ['inherit', ...SURFACE_INTENTS],
    treatment: ['inherit', ...COLOR_TREATMENTS],
    prominence: ['inherit', ...PROMINENCES],
    radiusStrategy: ['inherit', ...button.radiusStrategy],
  },
  Badge: { intent: ['accent', 'success'] },
} as const

type Values<T> = { readonly [K in keyof T]: T[K] extends readonly (infer V)[] ? V : never }
type ActionVariant = `action-${typeof import('@alma-tokens/tokens/recipe-facets').actionVariants[number]}`
type Presentation<C extends keyof typeof axes> = C extends 'Button'|'IconButton'
  ? Omit<Values<typeof axes[C]>,'intent'> & {readonly intent:Values<typeof button>['intent']|ActionVariant|(C extends 'Button' ? 'inverse' : never)}
  : Values<typeof axes[C]>
export type Visual = { readonly [C in keyof typeof axes]: Presentation<C> &
  (C extends import('@alma-tokens/tokens/materials').MaterialOwner ? { readonly material?: string } : {}) }
export type InputTreatment = Visual['Input']['treatment']
export type InputSize = Visual['Input']['size']
export type IconButtonSize = Visual['IconButton']['size']
export type ControlSize = Visual['Button']['size'] & IconButtonSize & InputSize

export const builtins = {
  Surface: {}, Popover: {}, Sidebar: {},
  // Existing Vue callers default to md. Standalone web recipes use lg.
  Button: { ...buttonDefaults, size: 'md' },
  Group: groupDefaults,
  Tooltip: { size: 'md' },
  Icon: iconDefaults,
  AlmaBrand: { size: 'md' },
  Image: { size: 'md', layout: 'thumbnail', fit: 'cover' },
  IconButton: { size: 'md', intent: 'action', treatment: 'transparent', prominence: 'high', radiusStrategy: 'system' },
  Input: inputDefaults,
  InputStepper: { size: 'inherit', intent: 'inherit', treatment: 'transparent', prominence: 'inherit', radiusStrategy: 'inherit' },
  Badge: { intent: 'accent' },
} as const satisfies Visual
