<script setup lang="ts">
import { dsPrefix } from '@alma-tokens/tokens/prefix'
import type { Bounds } from '@alma-tokens/tokens/layout'
import { useLayout, type ContainerOptions, type LayoutOptions } from './useLayout'
import { useMaterial } from '../../../composables/material'
import MaterialLayer from '../../surfaces/surface/MaterialLayer.vue'
const props = defineProps<Bounds & LayoutOptions & ContainerOptions>()
const { root, style, config } = useLayout(props, 'container')
const layer = useMaterial('Surface', { get material() { return config.value.material } })
</script>
<template>
  <div ref="root" :class="dsPrefix + '-container'" :data-preset="preset" :data-surface="config.surface"
    :data-border="config.borderRecipe ?? config.surface" :data-radius="config.radiusStrategy" :style="style">
    <MaterialLayer v-if="config.material && layer" :surface="layer" />
    <slot />
  </div>
</template>
<style scoped lang="scss">
@use "../../../../../tokens/scss/prefix" as *;
@use "../../../styles/backgroundEffects" as effects;
.#{$prefix}-container {
  position: relative;
  overflow-wrap: anywhere;
  @each $plane in panel, modal {
    &[data-surface='#{$plane}'] {
      @include effects.backdrop($plane);
      background-color: var(--#{$prefix}-color-#{$plane}-bg);
      border-radius: var(--#{$prefix}-sizing-panel-radius);
      color: var(--#{$prefix}-color-text-primary-fg);
    }
    &[data-border='#{$plane}'] {
      border: var(--#{$prefix}-sizing-strokewidth-2) solid var(--#{$prefix}-color-#{$plane}-border);
    }
  }
  &[data-border='separator'] {
    border: var(--#{$prefix}-sizing-strokewidth-2) solid var(--#{$prefix}-color-separator-default-border);
  }
  &[data-radius='none'] { border-radius: 0; }
  &[data-radius='full'] { border-radius: var(--#{$prefix}-sizing-radius-full); }
}
</style>
