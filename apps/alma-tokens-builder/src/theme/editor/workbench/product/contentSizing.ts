import { computed, inject, type ComputedRef, type InjectionKey } from 'vue';
import { dsPrefix } from '@alma-tokens/tokens/prefix';
import { ICON_SIZES } from '../../../semanticPath';
import type { AxisValue } from './brand';
import type { Values } from './contracts/model';

export const iconSizes = [...ICON_SIZES, 8, 12, 16, 20, 24, 32, 40, 48];
export const isSizingAxis = (key: string) => key === 'typography' || key === 'iconSize';

// Product presentation axes are local to each rendered instance. Never send
// them to UI kit components as undeclared Vue props or native attributes.
export function kitProps<T extends Values>(values: T) {
  const { typography, iconSize, ...props } = values;
  return props;
}

type Sizing = { typography?: AxisValue; iconSize?: AxisValue };
export const sizingDefaults: InjectionKey<ComputedRef<Record<string, Sizing> | undefined>> = Symbol('Product sizing defaults');

export function sizingAttrs(values: Sizing, defaults?: Sizing) {
  const typography = values.typography ?? defaults?.typography;
  const iconSize = values.iconSize ?? defaults?.iconSize;
  const attrs: Record<string, string | Record<string, string>> = {};
  const style: Record<string, string> = {};
  if (typeof typography === 'string' && /^[a-z0-9-]+$/i.test(typography)) {
    attrs['data-product-typography'] = typography;
    const id = typography.toLowerCase();
    for (const field of ['fontfamily', 'fontsize', 'lineheight', 'fontweight', 'letterspacing']) {
      style['--product-' + field] = 'var(--' + dsPrefix + '-typography-' + id + '-' + field + ')';
    }
  }
  if (typeof iconSize === 'number' || ICON_SIZES.some(size => size === iconSize)) {
    attrs['data-product-icon-size'] = String(iconSize);
    const base = '--' + dsPrefix + '-sizing-';
    style['--product-icon-size'] = typeof iconSize === 'number' ? iconSize + 'px'
      : 'var(' + base + 'icon-' + iconSize + '-size, var(' + base + 'archetype-icon-' + iconSize + '-size))';
  }
  if (Object.keys(style).length) attrs.style = style;
  return attrs;
}

export function useSizingAttrs(component: () => string, values: () => Sizing | undefined) {
  const defaults = inject(sizingDefaults, undefined);
  return computed(() => sizingAttrs(values() ?? {}, defaults?.value?.[component()]));
}
