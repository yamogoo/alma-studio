<script setup lang="ts">
import { useCardIntent, type CardTreatment } from '../../../composables/cardSurface'
import Surface from '../../surfaces/surface/Surface.vue'

const props = withDefaults(defineProps<{
  treatment?: CardTreatment
  intent?: string
  material?: string
  disabled?: boolean
}>(), { treatment: 'transparent' })
const profile=useCardIntent(props,'item')
</script>

<template>
  <Surface v-bind="props" :intent="profile" data-region="Item"><slot /></Surface>
</template>
