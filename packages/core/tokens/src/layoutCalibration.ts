/** Logical padding is independent of the historical uniform Card padding. */
export const cardPadding = {
  sm: { paddingInline: 'spacing/8', paddingBlock: 'spacing/7' },
  lg: { paddingInline: 'spacing/9', paddingBlock: 'spacing/8' },
} as const

export const viewSizes = ['none', 'xs', 'sm', 'md', 'lg', 'xl'] as const
type ViewSize = typeof viewSizes[number]
const targets: Record<ViewSize, number> = { none: 0, xs: 4, sm: 8, md: 12, lg: 16, xl: 24 }

/** Select profile-local steps in Foundation order, before authored overrides. */
export function viewSpacing(spacing: readonly { name: string; value: number }[], factor: number) {
  return Object.fromEntries(viewSizes.map(size => {
    const target = targets[size] * factor
    const match = spacing.reduce((best, token) =>
      Math.abs(token.value - target) < Math.abs(best.value - target) ? token : best)
    return [size, match.name]
  })) as Record<ViewSize, string>
}
