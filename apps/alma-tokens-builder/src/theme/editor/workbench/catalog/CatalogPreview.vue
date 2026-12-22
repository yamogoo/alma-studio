<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, shallowRef } from 'vue';
import type { AxisValue, Composition } from '../product/brand';
import { catalogEntries, type CatalogExampleProps } from './entries';
import { vLayerSource } from '../componentLayers';
import MaterialStage from '../MaterialStage.vue';
const materials = shallowRef<import('@alma-tokens/tokens/materials').MaterialConfig>();
const mode = shallowRef<'light' | 'dark'>();
const enabled = shallowRef(false);
import { sizingAttrs } from '../product/contentSizing';
import CatalogExample from './CatalogExample.vue';
const { id } = defineProps<{ id: string }>();
const entry = computed(() => catalogEntries.find(entry => entry.id === id));
const variant = shallowRef<Record<string, AxisValue>>();
const sizing = shallowRef<Record<string, AxisValue>>({});
const segments = shallowRef<CatalogExampleProps['segments']>();
const assignments = shallowRef<Composition['slots']>();
function receive(event: MessageEvent) {
  if (event.source === window.parent && event.origin === window.location.origin
    && event.data?.type === 'alma:preview-slots' && event.data.id === id) {
    materials.value = event.data.materials;
    mode.value = event.data.mode;
    enabled.value = event.data.showMaterial;
    assignments.value = event.data.slots;
    segments.value = event.data.segments;
    sizing.value = event.data.sizing ?? {};
    variant.value = event.data.variant;
  }
}
onMounted(() => {
  window.addEventListener('message', receive);
  window.parent.postMessage({ type: 'alma:preview-ready' }, window.location.origin);
});
onBeforeUnmount(() => window.removeEventListener('message', receive));
</script>

<template>
  <main v-if="entry" v-layer-source class="example-stage" :class="{ 'auth-example-stage': entry.group === 'Templates' }">
    <MaterialStage :enabled="enabled" :config="materials" :mode="mode">
    <CatalogExample :id="entry.id" :assignments="assignments" :segments="segments" :variant="variant" v-bind="sizingAttrs(sizing)" />
    </MaterialStage>
  </main>
  <main v-else class="example-stage">Component preview unavailable.</main>
</template>

<style lang="scss">
@use "../../../../../../../packages/tokens/scss/prefix" as *;

@use "../previewCheckerboard" as preview;

:root[data-background="checker"] { @include preview.checkerboard(var(--#{$prefix}-color-text-primary-fg)); }
:root:has(.example-stage) {
  background-color: var(--#{$prefix}-color-page-bg, var(--#{$prefix}-color-canvas-bg));
}
body { margin: 0; }
.example-stage {
  min-block-size: 100dvh;
  display: grid;
  align-items: safe center;
  justify-items: center;
  padding: clamp(24px, 5vw, 32px);
  color: var(--#{$prefix}-color-text-primary-fg);
}
.auth-example-stage {
  min-block-size: 0;
  padding-inline: var(--#{$prefix}-sizing-archetype-control-lg-paddinginline);
}
@media (max-width: 450px) {
  .example-stage {
    align-items: start;
    padding-block-start: 32px;
  }
}
</style>
