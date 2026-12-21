<script setup lang="ts">
import type { RadiusStrategy } from '../../../contracts/control'
import Input, { type InputSize, type InputTreatment } from '../input/Input.vue'
defineProps<{ treatment?: InputTreatment; size?: InputSize; radiusStrategy?: RadiusStrategy; type?: string; disabled?: boolean; invalid?: boolean }>()
const value = defineModel<string>()
</script>

<template>
  <Input v-model="value" :type="type" :size="size" :radius-strategy="radiusStrategy" :treatment="treatment" :disabled="disabled" :invalid="invalid">
    <template v-if="$slots['leading-slot']" #leading-slot><slot name="leading-slot" /></template>
    <template v-if="$slots['trailing-slot']" #trailing-slot><slot name="trailing-slot" /></template>
  </Input>
</template>
