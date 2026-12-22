import { dsPrefix } from '@alma-tokens/tokens/prefix'
import { spacing, type Space } from '@alma-tokens/tokens/layout'
export type LayoutSpacing = 'none' | 'xs' | 'sm' | 'md' | 'lg'

export function layoutSpacing(value: Space | boolean | undefined): string | undefined {
  if (value === undefined || value === 'default') return undefined
  if (value === 'inherit') return 'inherit'
  if (value === false || value === 'none' || value === 'zero') return '0px'
  if (typeof value === 'number') return value + 'px'
  const id = value === true ? 'md' : value
  const token = Object.hasOwn(spacing, id) ? spacing[id as keyof typeof spacing] : id
  if (!Object.values<string>(spacing).includes(token) && !/^spacing\/\d+$/.test(token)) throw Error('Unknown spacing ' + id)
  return 'var(--' + dsPrefix + '-sizing-' + token.toLowerCase().replaceAll('/', '-') + ')'
}
