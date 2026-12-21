<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { Button, PalettePreview, Text } from '@alma-tokens/ds-vue';
import CatalogExample from '../catalog/CatalogExample.vue';
import type { ProductScene } from '../catalog/canvasContract';
import ProductCard from './ProductCard.vue';
import SlotContent from './SlotContent.vue';
import { resolveSlotSizes } from './slotSize';
import { kitProps, sizingAttrs } from './contentSizing';
import { itemName, slotList, updateComponent, variantSummary, variantAt, variantCount, type BrandItem, type SlotComponent } from './brand';
import type { SizePreview } from './componentResize';

const props = defineProps<{ item: BrandItem; defaults?: import('./contracts/model').Values; colors: ProductScene['colors']; preview?: SizePreview }>();
const palettes = computed(() => {
  const scales = new Map<string, { id: string; name: string; color: string }[]>();
  for (const { name, hex } of props.colors) {
    const key = name.slice(0, name.lastIndexOf('/'));
    if (!scales.has(key)) scales.set(key, []);
    scales.get(key)!.push({ id: name, name, color: hex });
  }
  return [...scales];
});
const selectedColor = ref('');
const compact = new Set(['button', 'icon', 'almaBrand', 'iconButton', 'infoButton', 'badge', 'spinner', 'avatar', 'tag', 'toggle', 'swatch']);
const page = ref(0);
const emit = defineEmits<{ page: [] }>();
const summary = computed(() => variantSummary(props.item));
const count = computed(() => variantCount(props.item.axes));
const isCompact = computed(() => compact.has(props.item.component) ||
  (props.item.component === 'image' && !(props.item.axes.layout ?? [props.defaults?.layout]).includes('wide')));
const perPage = computed(() => isCompact.value ? 12 : 4);
const pages = computed(() => Math.ceil(count.value / perPage.value));
const start = computed(() => page.value * perPage.value);
const samples = computed(() => Array.from(
  { length: Math.min(perPage.value, count.value - start.value) },
  (_, i) => {
    const index = start.value + i;
    const sample = variantAt(props.item.axes, index);
    const key = JSON.stringify(sample.props);
    let item = resolveSlotSizes(props.item, sample.props);
    if (props.preview?.variant === index) {
      const { path, key, value } = props.preview;
      if (!path.length) sample.props[key] = value;
      else item = updateComponent(item, path, child => ({
        ...child, props: { ...(child as SlotComponent).props, [key]: value },
      }));
    }
    return { ...sample, key, item };
  },
));
watch(() => JSON.stringify(props.item.axes), () => { page.value = 0; });
</script>

<template>
  <div class="brand-samples" :class="{ compact: isCompact }">
    <div v-for="(sample, index) in samples" :data-variant-index="start + index" :key="sample.key" class="brand-sample">
      <div v-if="item.component === 'palettePreview' && colors.length" class="example-content" data-component="palettePreview" v-bind="sizingAttrs(sample.props, defaults)">
        <div v-for="[name, colors] in palettes" :key="name" class="scale">
          <Text variant="label-sm">{{ name }}</Text>
          <PalettePreview v-bind="kitProps(sample.props)" :items="colors" :swatch-size="14" @select="selectedColor = $event.name + ' · ' + $event.color">
            <template v-if="sample.item.slots?.control" #control>
              <SlotContent v-for="child in slotList(sample.item.slots.control)" :key="child.id ?? ''" :slot="child"
                owner="palettePreview" data-product-slot="control" :data-slot-item="child.id" />
            </template>
          </PalettePreview>
        </div>
        <Text as="output" variant="caption-md">{{ selectedColor }}</Text>
      </div>
      <div v-else-if="item.component === 'card'" class="example-content" data-component="card">
        <ProductCard :item="sample.item" v-bind="sizingAttrs(sample.props, defaults)" />
      </div>
      <CatalogExample v-else :id="item.component" :variant="{ ...defaults, ...sample.props, ...item.image }" :assignments="sample.item.slots" :label="itemName(item)" />
      <Text v-if="sample.caption" as="small" variant="caption-md">{{ sample.caption }}</Text>
    </div>
  </div>
  <Text v-if="summary" as="small" variant="caption-md" class="summary">{{ summary }}</Text>
  <div v-if="pages > 1" class="brand-page" @pointerdown.stop>
    <Button size="sm" intent="action" treatment="transparent" :disabled="!page" @click="page--; emit('page')">Previous</Button>
    <Text as="small" variant="caption-md">{{ start + 1 }}–{{ start + samples.length }} / {{ count }}</Text>
    <Button size="sm" intent="action" treatment="transparent" :disabled="page + 1 === pages" @click="page++; emit('page')">Next</Button>
  </div>
</template>

<style scoped lang="scss">
@use '../../../../../../../packages/tokens/scss/prefix' as *;
.brand-samples {
  display: grid;
  gap: 12px;
  min-width: 0;
  padding: 18px 20px 12px;
  align-items: center;
  min-height: 76px;
  box-sizing: border-box;
  overflow: auto;
  &.compact { display: flex; justify-content: center; flex-wrap: wrap; }
}
.brand-sample {
  min-width: 0;
  display: grid;
  gap: 8px;
  align-items: center;
  justify-items: center;
  overflow-wrap: anywhere;
}
.compact .brand-sample { min-width: min(98px, 100%); max-width: 100%; }
.brand-sample :deep([data-component=text]) { white-space: pre-wrap; }
.compact .example-content { justify-content: center; min-height: 52px; align-items: center; width: auto; max-width: 100%; }
.scale { display: grid; gap: 5px; }
.scale :deep([data-layout=compact]) { flex-wrap: wrap; }
.brand-page { display: flex; align-items: center; justify-content: center; padding: 0 8px 12px; gap: 12px; }
.summary { display: block; padding: 0 12px 12px; overflow-wrap: anywhere; }
small {
  color: var(--#{$prefix}-color-text-secondary-fg);
  text-align: center;
}
</style>
