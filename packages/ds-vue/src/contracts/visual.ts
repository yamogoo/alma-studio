import type { RadiusStrategy } from './control.ts'

const control = ['sm', 'md', 'lg'] as const
const buttonInsets = ['default', 'insetVertical'] as const
export type IconSize = 'sm' | 'md' | 'lg'
const button = {
  intent: ['accent', 'danger', 'success', 'warning', 'info', 'action', 'neutral', 'debug', 'neutralInverse'],
  treatment: ['solid', 'subtle', 'transparent'],
  prominence: ['high', 'medium', 'low'],
  size: [...control, 'xl'],
  radiusStrategy: ['system', 'full', 'harmonic'] satisfies RadiusStrategy[],
} as const

export const axes = {
  Button: { ...button, insetInlineStart: buttonInsets, insetInlineEnd: buttonInsets },
  Group: {
    orientation: ['vertical', 'horizontal'],
    gap: ['none', 'sm', 'md', 'lg'],
    widthStrategy: ['fill', 'auto'],
  },
  Surface: {}, Popover: {}, Sidebar: {},
  Icon: { size: ['sm', 'md', 'lg'] satisfies IconSize[] },
  AlmaBrand: { size: control },
  Image: { size: control, layout: ['thumbnail', 'wide'], fit: ['cover', 'contain'] },
  IconButton: { ...button, size: ['xs', ...button.size] },
  Input: { size: control, intent: ['primary', 'plain', 'accent'], treatment: ['solid', 'subtle', 'opaque'] },
  Badge: { intent: ['accent', 'success'] },
} as const

type Values<T> = { readonly [K in keyof T]: T[K] extends readonly (infer V)[] ? V : never }
export type Visual = { readonly [C in keyof typeof axes]: Values<typeof axes[C]> &
  (C extends import('@alma-tokens/tokens/materials').MaterialOwner ? { readonly material?: string } : {}) }
export type InputTreatment = Visual['Input']['treatment']
export type InputSize = Visual['Input']['size']
export type IconButtonSize = Visual['IconButton']['size']
export type ControlSize = Visual['Button']['size'] & IconButtonSize & InputSize

export const builtins = {
  Surface: {}, Popover: {}, Sidebar: {},
  Button: { size: 'md', intent: 'accent', treatment: 'solid', prominence: 'high', radiusStrategy: 'system',
    insetInlineStart: 'insetVertical', insetInlineEnd: 'insetVertical' },
  Group: { orientation: 'vertical', gap: 'md', widthStrategy: 'fill' },
  Icon: { size: 'md' },
  AlmaBrand: { size: 'md' },
  Image: { size: 'md', layout: 'thumbnail', fit: 'cover' },
  IconButton: { size: 'md', intent: 'action', treatment: 'transparent', prominence: 'high', radiusStrategy: 'system' },
  Input: { size: 'md', intent: 'primary', treatment: 'opaque' },
  Badge: { intent: 'accent' },
} as const satisfies Visual
