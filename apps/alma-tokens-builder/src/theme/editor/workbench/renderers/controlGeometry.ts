import { dsPrefix } from '@alma-tokens/tokens/prefix';
import type { CSSProperties } from 'vue';

// Use project metrics for the DS radius calculation. An inline border-radius
// would override the harmonic rule that reads the parent slot's geometry.
export function controlGeometry(style: CSSProperties, harmonic = false): CSSProperties {
  return {
    ...style,
    [`--${dsPrefix}-control-radius-base`]: style.borderRadius,
    [`--${dsPrefix}-control-height`]: style.height ?? style.minHeight,
    [`--${dsPrefix}-control-inset`]: style.paddingInline,
    borderRadius: harmonic ? undefined : style.borderRadius,
  };
}

export function buttonGeometry(style: CSSProperties, harmonic = false): CSSProperties {
  return {
    ...controlGeometry(style, harmonic),
    [`--${dsPrefix}-button-inset-start`]: style.paddingInlineStart,
    [`--${dsPrefix}-button-inset-end`]: style.paddingInlineEnd,
    [`--${dsPrefix}-material-color`]: style.backgroundColor ?? style.background,
    [`--${dsPrefix}-button-surface-border`]: style.borderColor,
    [`--${dsPrefix}-button-surface-stroke`]: style.borderWidth,
  };
}
