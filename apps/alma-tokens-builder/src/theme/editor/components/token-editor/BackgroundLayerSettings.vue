<script setup lang="ts">
import { computed, ref } from 'vue';
import { Field, Select } from '@alma-tokens/ds-vue';
import { parentSurface, type BackgroundTarget, type BackgroundLayers } from '@alma-tokens/tokens/backgrounds';
import { assetSections, previewLayers } from '../../backgroundLayers';
import type { BackgroundEffectOwner } from '../../backgroundEffects';
import { useThemeBuilderStore } from '../../store';

const props = defineProps<{ owner?: BackgroundEffectOwner; component?: 'button' | 'input' }>();
const store = useThemeBuilderStore();
const treatment = ref('solid');
const treatments = ['solid', 'subtle', 'transparent'].map(value => ({value, label:value}));
const target = computed<BackgroundTarget>(() => props.owner ?? `${props.component}/${treatment.value}` as BackgroundTarget);
const appearance = computed(() => store.config.axes!.appearance[store.previewAppearance]);
const settings = computed(() => appearance.value.backgroundLayers?.[target.value]);
const preview = computed(() => previewLayers(store.config, store.previewAppearance, target.value));
const defaults = computed(() => [
  ...(parentSurface(target.value) ? [{ value: 'inherit', label: 'Inherit Surface' }] : []),
  { value: 'none', label: 'None' },
]);
const gradients = computed(() => [...defaults.value, ...Object.entries(store.config.themes.gradients ?? {})
  .map(([value, item]) => ({ value, label: item.name }))]);
const images = computed(() => [...defaults.value, ...assetSections.flatMap(section =>
  Object.entries(store.config.assets ?? {}).filter(([, item]) => item.kind === section.id)
    .map(([value, item]) => ({value, label: section.label + ' / ' + item.name})))]);
function write(channel: keyof BackgroundLayers, reference: string) {
  store.editTokens(() => {
    const bindings = appearance.value.backgroundLayers ??= {};
    const layers = bindings[target.value] ??= {};
    if (reference === defaults.value[0].value) delete layers[channel];
    else layers[channel] = reference;
    if (!Object.keys(layers).length) delete bindings[target.value];
    if (!Object.keys(bindings).length) delete appearance.value.backgroundLayers;
  });
}
</script>

<template>
  <section class="background-layers" aria-label="Background layers">
    <Field v-if="component" label="Background treatment"><Select v-model="treatment" label="Background treatment" :items="treatments"/></Field>
    <Field label="Gradient background">
      <Select :model-value="settings?.gradient ?? defaults[0].value" :items="gradients" label="Gradient background" @update:model-value="write('gradient', $event)"/>
    </Field>
    <Field label="Image background">
      <Select :model-value="settings?.image ?? defaults[0].value" :items="images" label="Image background" @update:model-value="write('image', $event)"/>
    </Field>
    <div v-if="preview && preview.backgroundImage !== 'none'" class="background-sample" :style="preview" role="img" aria-label="Combined background"/>
    <small>
      {{ owner?.startsWith('surface/') ? 'All intents and prominence levels of this treatment. ' : '' }}
      <template v-if="gradients.length === defaults.length">Create gradients in Meta → Gradients. </template>
      <template v-if="images.length === defaults.length">Add images in Assets. </template>
      <template v-if="preview && preview.backgroundImage !== 'none'">Check text contrast across the full background.</template>
    </small>
  </section>
</template>

<style scoped lang="scss">
@use '../../../../../../../packages/tokens/scss/foundation/metrics/spacing' as *;
@use '../../../../../../../packages/tokens/scss/prefix' as *;
.background-layers {
  display: flex;
  flex-wrap: wrap;
  align-items: end;
  gap: $spacing-4 var(--#{$prefix}-sizing-spacing-7);
  padding-block: $spacing-5;
}
.background-layers > * { min-width:0; flex:1 1 156px; }
.background-layers > small, .background-layers > .background-sample { flex-basis:100%; }
small { color:var(--workspace-muted); }
small:empty { display:none; }
.background-sample { min-height:48px; border-radius:8px; border:1px solid var(--workspace-border); }
</style>
