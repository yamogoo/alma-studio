<script setup lang="ts">
import type { CompositionIntent } from '@alma-tokens/tokens/recipe-facets'
import { useCardIntent, type CardTreatment } from '../../../composables/cardSurface'
import Surface from '../../surfaces/surface/Surface.vue'

const props = withDefaults(defineProps<{
  treatment?: CardTreatment
  intent?: string
  compositionIntent?: CompositionIntent
  material?: string
}>(), { treatment: 'solid' })
const profile=useCardIntent(props,'panel')
</script>

<template>
  <Surface v-bind="props" :intent="profile" data-region="Panel" :data-panel-intent="profile"><slot /></Surface>
</template>
