<script setup lang="ts">
import type { CompositionIntent } from '@alma-tokens/tokens/recipe-facets'
import { useCardIntent, type CardTreatment } from '../../../composables/cardSurface'
import Surface from '../../surfaces/surface/Surface.vue'

const props = withDefaults(defineProps<{
  treatment?: CardTreatment
  intent?: string
  compositionIntent?: CompositionIntent
  backgroundToken?: string
  foregroundToken?: string
  opacityToken?: string
  fillOpacity?: number
  edge?: 'none' | 'fine'
  material?: string
}>(), { treatment: 'solid' })
const profile=useCardIntent(props,'panel')
</script>

<template>
  <Surface :material="material" :treatment="treatment" :composition-intent="compositionIntent"
    :data-edge="edge" :fill-opacity="fillOpacity"
    :background-token="backgroundToken" :foreground-token="foregroundToken" :opacity-token="opacityToken" :intent="profile" data-region="Panel" :data-panel-intent="profile"><slot /></Surface>
</template>

<style scoped lang="scss">
@use '../../../../../tokens/scss/prefix' as *;
[data-region="Panel"][data-composition-intent][data-card-surface] {
  border-radius: calc(var(--#{$prefix}-sizing-radius-5) - var(--#{$prefix}-sizing-spacing-5));
  &[data-edge="fine"]:not([data-panel-treatment="outline"]) {
    box-shadow: inset 0 0 0 var(--#{$prefix}-sizing-spacing-1) var(--_card-border);
  }
}
</style>
