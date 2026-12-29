<script setup lang="ts">
import type { CompositionIntent } from '@alma-tokens/tokens/recipe-facets'
import { useCardIntent, type CardTreatment } from '../../../composables/cardSurface'
import { useAlmaTheme } from '../../../composables/useAlmaTheme'
import Surface from '../../surfaces/surface/Surface.vue'

const props = withDefaults(defineProps<{
  treatment?: CardTreatment
  intent?: string
  compositionIntent?: CompositionIntent
  material?: string
  disabled?: boolean
}>(), { treatment: 'transparent' })
const profile=useCardIntent(props,'item')
const { theme } = useAlmaTheme()
</script>

<template>
  <Surface v-bind="props" :intent="profile" data-region="Item"
    :data-item-focus="treatment === 'solid' && (theme.overrides.cardSurface?.revision ?? 0) >= 51 ? 'double' : undefined">
    <slot />
  </Surface>
</template>
