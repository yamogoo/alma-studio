<script setup lang="ts">
import ValueField from './ValueField.vue'

withDefaults(defineProps<{
  size?: 'md'
  value?: string | number
  align?: 'start' | 'center' | 'end' | 'left' | 'right'
  prominence?: 'low' | 'high'
  spacingInline?: boolean
}>(), { spacingInline: true })
</script>

<template>
  <ValueField :size="size" :value="value" :align="align" :prominence="prominence" :padding-inline="spacingInline">
    <template v-if="$slots.leading" #leading><slot name="leading" /></template>
    <template v-if="$slots.default" #default><slot /></template>
  </ValueField>
</template>
