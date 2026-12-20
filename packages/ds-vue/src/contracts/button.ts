import { dsPrefix } from '@alma-tokens/tokens/prefix'
export type ButtonIntent =
  | 'accent'
  | 'danger'
  | 'success'
  | 'warning'
  | 'info'
  | 'action'
  | 'neutral'
  | 'debug'
  | 'neutralInverse'
export type ButtonTreatment = 'solid' | 'subtle' | 'transparent'
export type ButtonState = 'default' | 'hover' | 'pressed' | 'focused' | 'selected' | 'disabled'
export interface ButtonContract {
  /** Semantic surface intent. Defaults to accent in the current Figma contract. */
  intent?: ButtonIntent
  /** Surface treatment, independent of intent. Defaults to solid. */
  treatment?: ButtonTreatment
  /** Visual prominence. Debug is authored only at high prominence. */
  prominence?: 'high' | 'medium' | 'low'
  /** System density radius or a fully rounded capsule. */
  radiusStrategy?: 'system' | 'full'
  /** Optional visual preview state. Omit for native hover/active/focus. */
  state?: ButtonState
  /** @deprecated Legacy appearance alias. Use intent and treatment. */
  variant?: 'solid' | 'transparent'
  size?: 'sm' | 'md' | 'lg' | 'xl'
  disabled?: boolean
  type?: 'button' | 'submit' | 'reset'
  pressed?: boolean
}
export function buttonAttributes(props: ButtonContract) {
  const intent = props.intent ?? (props.variant === 'transparent' ? 'action' : 'accent')
  const modern =
    props.intent !== undefined ||
    props.treatment !== undefined ||
    props.prominence !== undefined ||
    props.radiusStrategy !== undefined ||
    props.state !== undefined ||
    props.size === 'xl'
  return {
    'data-button-contract': modern ? 'surface' : undefined,
    'data-button-intent': intent,
    'data-button-treatment': props.treatment ?? props.variant ?? 'solid',
    'data-button-prominence': intent === 'debug' ? 'high' : (props.prominence ?? 'high'),
    'data-button-radius': props.radiusStrategy ?? 'system',
    'data-button-state': props.disabled ? 'disabled' : props.state,
    disabled: props.disabled || props.state === 'disabled' || undefined,
    'aria-pressed': props.pressed ?? (props.state === 'selected' ? true : undefined),
  }
}
/** Native button semantics: Enter/Space activate; disabled prevents activation; pressed is optional. */
export function buttonClasses({
  variant = 'solid',
  treatment,
  size = 'lg',
}: ButtonContract): string[] {
  return [`${dsPrefix}-button`, `${dsPrefix}-button--${treatment ?? variant}`, `${dsPrefix}-button--${size}`]
}
