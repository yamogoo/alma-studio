<script setup lang="ts">
import { computed, defineAsyncComponent, h, provide } from 'vue';
import { catalogEntries, type CatalogExampleProps } from './entries';
import ActionsExample from './ActionsExample.vue';
import CompositionExample from './CompositionExample.vue';
import DataDisplayExample from './DataDisplayExample.vue';
import FeedbackExample from './FeedbackExample.vue';
import FormsExample from './FormsExample.vue';
import LayoutExample from './LayoutExample.vue';
import NavigationExample from './NavigationExample.vue';
import OverlaysExample from './OverlaysExample.vue';

import { kitProps, useSizingAttrs } from '../product/contentSizing';
import '../product/contentSizing.scss';
import { slotOverrides } from './slotHosts';
import SlotContent from '../product/SlotContent.vue';
import { fieldSlots } from '../product/slots';
import { buttonNeedsContainer, slotList, type AxisValue, type BrandItem } from '../product/brand';

const { id, variant, label, assignments, fieldLabel, segments } = defineProps<{ id: string; segments?: CatalogExampleProps['segments']; assignments?: BrandItem['slots']; variant?: Record<string, AxisValue>; label?: string; fieldLabel?: string }>();
const sizing = useSizingAttrs(() => id, () => variant);
const entry = computed(() => catalogEntries.find(entry => entry.id === id));
provide(slotOverrides, computed(() => {
  const slots = id === 'field' ? fieldSlots(assignments, variant) : assignments;
  if (!slots) return {};
  return Object.fromEntries(Object.entries(slots).map(([key, value]) => {
    const name = id === 'button' && key !== 'default' ? key + '-slot' : key;
    const children = slotList(value);
    return [name, () => children.map(slot => h(SlotContent, {
      slot, owner: id, key: key + '-' + (slot.id ?? '') + '-' + slot.component,
      fieldLabel: id === 'field' ? label || 'Collection name' : undefined,
      'data-product-slot': key, 'data-slot-item': slot.id,
    }))];
  }));
}));
const visual = computed(() => {
  const props = variant && kitProps(variant);
  return id === 'button' && buttonNeedsContainer(assignments) ? { ...props, as: 'div' } : props;
});
const examples = {
  Actions: ActionsExample,
  'Data display': DataDisplayExample,
  Feedback: FeedbackExample,
  Forms: FormsExample,
  Layout: LayoutExample,
  Motion: CompositionExample,
  Navigation: NavigationExample,
  Overlays: OverlaysExample,
  Surfaces: CompositionExample,
  Templates: defineAsyncComponent(() => import('./AuthExample.vue')),
};
</script>

<template>
  <div v-if="entry" class="example-content" :data-component="entry.id" v-bind="sizing">
    <component :is="examples[entry.group]" :key="id" :name="entry.name" :variant="visual" :segments="segments" :label="label" :field-label="fieldLabel" />
  </div>
</template>

<style lang="scss">
@use "../../../../../../../packages/tokens/scss/prefix" as *;
.example-content {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: var(--#{$prefix}-sizing-spacing-5);
  inline-size: min(100%, 420px);
  min-inline-size: 0;
}
.example-content[data-component="separator"]:has(> [aria-orientation="vertical"]) {
  flex-direction: row;
  justify-content: center;
}
.example-content > :is(.#{$prefix}-avatar, .#{$prefix}-alma-brand, .#{$prefix}-image, .#{$prefix}-badge, .#{$prefix}-bubble, .#{$prefix}-icon-button, .#{$prefix}-info-button, .#{$prefix}-spinner, .#{$prefix}-tag) {
  align-self: center;
}
.example-content[data-component="segmentedControl"] { align-items: center; }
.example-content :is(h2, p) { margin-block: 0; }
.example-panel {
  padding: var(--#{$prefix}-sizing-spacing-5);
  border: 1px solid var(--#{$prefix}-color-separator-default-border);
  border-radius: var(--#{$prefix}-sizing-radius-3, 8px);
  background: var(--#{$prefix}-color-panel-bg);
}
.example-stack { display: grid; gap: var(--#{$prefix}-sizing-spacing-4); }
.example-row { display: flex; align-items: center; gap: var(--#{$prefix}-sizing-spacing-4); }
.example-center { display: grid; place-items: center; block-size: 100%; }
.example-color { block-size: 64px; border-radius: inherit; }
.example-notifications { min-block-size: 205px; }

</style>
