/** Corner treatment for controls. Harmonic follows the nearest control's slot geometry. */
export type RadiusStrategy = 'system' | 'full' | 'harmonic'

export interface SegmentedControlOptions {
  size?: 'sm' | 'md' | 'lg'
  intent?: 'neutral' | 'neutralInverse' | 'accent' | 'action' | 'danger' | 'success' | 'warning' | 'info'
  orientation?: 'horizontal' | 'vertical'
  widthStrategy?: 'auto' | 'fill'
  disabled?: boolean
  name?: string
  radiusStrategy?: RadiusStrategy | 'capsule'
}
