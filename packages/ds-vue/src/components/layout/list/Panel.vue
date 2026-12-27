<script setup lang="ts">
import type { CardTreatment } from '../../../composables/cardSurface'
import Surface from '../../surfaces/surface/Surface.vue'

const props = withDefaults(defineProps<{
  treatment?: CardTreatment
  intent?: string
  material?: string
}>(), { treatment: 'solid', intent: 'neutral' })
</script>

<template>
  <Surface v-bind="props" data-region="Panel" :data-panel-intent="intent"><slot /></Surface>
</template>
