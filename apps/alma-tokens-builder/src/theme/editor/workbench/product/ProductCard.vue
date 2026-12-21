<script setup lang="ts">
import { computed } from 'vue';
import { Card, CardContent, CardFooter, CardHeader } from '@alma-tokens/ds-vue';
import { cardParts, partLabel, partsOf, type Composition } from './brand';
import SlotContent from './SlotContent.vue';

const props = defineProps<{ item: Composition }>();
const parts = computed(() => partsOf(props.item));
const hosts = { header: CardHeader, content: CardContent, footer: CardFooter };
</script>

<template>
  <Card class="product-card" data-product-card>
    <template v-for="part in cardParts" :key="part">
      <component :is="hosts[part]" v-if="parts[part]" :data-card-part="part" :data-part-label="partLabel(part)">
        <SlotContent v-for="child in parts[part]" :key="child.id" :slot="child" owner="card" :data-card-child="child.id" />
      </component>
    </template>
  </Card>
</template>

<style scoped lang="scss">
@use '../../../../../../../packages/tokens/scss/prefix' as *;
.product-card { min-width: 0; overflow-wrap: anywhere; }
[data-card-part=content] { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--#{$prefix}-sizing-spacing-6); }
[data-card-part=footer] { flex-wrap: wrap; }
[data-card-part] > :deep([data-card-child]) { min-width: 0; max-width: 100%; }
[data-card-part] > :deep(.example-content) { width: 100%; }
:global(.board-section:not(.live) [data-product-card]:empty) { min-height: 72px; }
:global(.board-section:not(.live) [data-card-part]:empty) {
  display: grid;
  place-items: center;
  min-height: 40px;
  outline: 1px dashed var(--#{$prefix}-color-separator-default-border);
  outline-offset: -4px;
}
:global(.board-section:not(.live) [data-card-part]:empty::before) {
  content: attr(data-part-label);
  color: var(--#{$prefix}-color-text-secondary-fg);
  font-size: var(--#{$prefix}-typography-label-sm-fontsize);
}
</style>
