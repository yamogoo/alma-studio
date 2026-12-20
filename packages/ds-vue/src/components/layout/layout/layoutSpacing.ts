import { dsPrefix } from '@alma-tokens/tokens/prefix'
export type LayoutSpacing = 'none' | 'xs' | 'sm' | 'md' | 'lg'

const spacing: Record<LayoutSpacing, string> = {
  none: '0px',
  xs: `var(--${dsPrefix}-sizing-spacing-2)`,
  sm: `var(--${dsPrefix}-sizing-spacing-4)`,
  md: `var(--${dsPrefix}-sizing-spacing-7)`,
  lg: `var(--${dsPrefix}-sizing-spacing-9)`,
}

export function layoutSpacing(value: LayoutSpacing | boolean | undefined): string | undefined {
  if (value === undefined) return undefined
  return spacing[value === true ? 'md' : value === false ? 'none' : value]
}
