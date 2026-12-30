<script setup lang="ts">
import type { CompositionIntent } from '@alma-tokens/tokens/recipe-facets'
import { useCardIntent, type CardTreatment, type ItemPaintState } from '../../../composables/cardSurface'
import { cardSeparator } from '../../../composables/surfaceBorder'
import { useAlmaTheme } from '../../../composables/useAlmaTheme'
import Surface from '../../surfaces/surface/Surface.vue'

const props = withDefaults(defineProps<{
  treatment?: CardTreatment
  size?: 'sm' | 'md' | 'lg'
  paintState?: ItemPaintState
  intent?: string
  compositionIntent?: CompositionIntent
  backgroundToken?: string
  foregroundToken?: string
  opacityToken?: string
  fillOpacity?: number
  material?: string
  disabled?: boolean
}>(), { treatment: 'transparent' })
const profile=useCardIntent(props,'item')
const { theme } = useAlmaTheme()
</script>

<template>
  <Surface v-bind="props" :intent="profile" data-region="Item" :data-item-size="size"
    :style="compositionIntent ? { '--_row-edge': cardSeparator(profile, treatment, paintState, compositionIntent) } : undefined"
    :data-item-focus="treatment === 'solid' && (theme.overrides.cardSurface?.revision ?? 0) >= 51 ? 'double' : undefined">
    <slot />
  </Surface>
</template>

<style scoped lang="scss">
@use '../../../../../tokens/scss/prefix' as *;
[data-item-size] {
  --_item-height: calc(2 * var(--#{$prefix}-sizing-size-4));
  &[data-item-size='sm'] { --_item-height: var(--#{$prefix}-sizing-size-6); }
  &[data-item-size='lg'] { --_item-height: var(--#{$prefix}-sizing-size-7); }
  --_item-detail-height: calc(var(--_item-height) + 2 * var(--#{$prefix}-sizing-size-4) + var(--#{$prefix}-sizing-spacing-2));
  min-block-size: var(--_item-height);
  &[data-composition-intent]:not([data-list-row]):has(:deep(.item-info)) {
    display: grid;
    align-content: center;
    min-block-size: var(--_item-detail-height);
  }
}
</style>
