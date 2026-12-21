import { defineComponent, h, inject, type Component, type ComputedRef, type InjectionKey, type VNode } from 'vue';
import type { CatalogExampleProps } from './entries';

export const slotOverrides: InjectionKey<ComputedRef<Record<string, () => VNode[]>>> = Symbol('catalog slot overrides');

// Keep the example's props, listeners, v-model and scoped slots. Only the
// requested host receives overrides, never its surrounding demo components.
export function useSlotHosts<T extends Record<string, Component>>(example: CatalogExampleProps, hosts: T): T {
  const name = example.name;
  const host = hosts[name];
  const overrides = inject(slotOverrides, undefined);
  if (!host || !overrides) return hosts;
  const configured = defineComponent({
    name: 'Product' + name,
    inheritAttrs: false,
    setup(_, { attrs, slots }) {
      return () => h(host, attrs, { ...slots, ...overrides.value });
    },
  });
  return { ...hosts, [name]: configured };
}
