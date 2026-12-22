import type { RadiusStrategy } from './control'
import type { InputSize, InputTreatment, Visual } from './visual'
import type { InputStepperAxes } from '../components/forms/input-stepper/InputStepper.vue'

export type InputIntent = Visual['Input']['intent']
export type InputProminence = Visual['Input']['prominence']

/** Shared by standalone fields, groups and individual code cells. */
export interface InputSurfaceProps {
  size?: InputSize
  radiusStrategy?: RadiusStrategy
  /** Semantic role of the field. Validation overrides its colors while enabled. */
  intent?: InputIntent
  /** Surface fill, independent of prominence. */
  treatment?: InputTreatment
  /** Tone within the selected intent and treatment. */
  prominence?: InputProminence
  disabled?: boolean
  readonly?: boolean
  invalid?: boolean
  success?: boolean
  warning?: boolean
}

export interface InputProps extends InputSurfaceProps {
  modelValue?: string | number
  defaultValue?: string | number
  type?: string
  /** Render the same control surface as a native button for activation. */
  as?: 'input' | 'button'
  /** Individual visual overrides for the two number controls. */
  stepper?: InputStepperAxes
  incrementLabel?: string
  decrementLabel?: string
}
