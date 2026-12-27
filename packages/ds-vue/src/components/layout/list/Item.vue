<script setup lang="ts">
import type { CardTreatment } from '../../../composables/cardSurface'
import Surface from '../../surfaces/surface/Surface.vue'

const props = withDefaults(defineProps<{
  treatment?: CardTreatment
  intent?: string
  material?: string
  disabled?: boolean
}>(), { treatment: 'transparent', intent: 'neutral' })
</script>

<template>
  <Surface v-bind="props" data-region="Item"><slot /></Surface>
</template>
