<script setup lang="ts">
import { Field as ArkField } from '@ark-ui/vue/field'
import { dsPrefix } from '@alma-tokens/tokens/prefix'

import type { InputTreatment } from '../input/Input.vue'
const value = defineModel<string>()
withDefaults(defineProps<{ treatment?: InputTreatment; size?: 'md' | 'lg'; invalid?: boolean }>(), { treatment: 'opaque', size: 'md' })
</script>

<template>
  <ArkField.Textarea v-model="value" :class="`${dsPrefix}-native-field ${dsPrefix}-textarea`" :data-treatment="treatment" :data-size="size" :aria-invalid="invalid || undefined" />
</template>

<style scoped lang="scss">
@use "../../../../../tokens/scss/prefix" as *;

.#{$prefix}-textarea { min-block-size: calc(2 * var(--field-height)); resize: vertical; }
</style>
