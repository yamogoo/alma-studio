<script setup lang="ts">
import { ref } from 'vue'
import { dsPrefix } from '@alma-tokens/tokens/prefix'
import type { InputSurfaceProps } from '../../../contracts/input'
import { inputHandle, type InputHandle } from '../../../composables/input'
import Input from '../input/Input.vue'

const props = defineProps<InputSurfaceProps & { type?: string }>()
defineSlots<{
  /** Bind inputProps to each adjacent Input in the group. */
  default?(scope: { inputProps: InputSurfaceProps & { type?: string } }): unknown
  'leading-slot'?(): unknown
  'trailing-slot'?(): unknown
}>()
const value = defineModel<string>()
const field = ref<InputHandle>()
defineExpose(inputHandle(field))
</script>

<template>
  <Input v-if="!$slots.default" ref="field" v-bind="props" v-model="value">
    <template v-if="$slots['leading-slot']" #leading-slot><slot name="leading-slot" /></template>
    <template v-if="$slots['trailing-slot']" #trailing-slot><slot name="trailing-slot" /></template>
  </Input>
  <div v-else :class="`${dsPrefix}-input-group`">
    <slot :input-props="props" />
  </div>
</template>

<style lang="scss">
@use "../../../../../tokens/scss/prefix" as *;

.#{$prefix}-input-group {
  display: flex;
  > .#{$prefix}-input {
    &:not(:first-child) {
      border-start-start-radius: 0;
      border-end-start-radius: 0;
      border-inline-start-width: 0;
    }
    &:not(:last-child) {
      border-start-end-radius: 0;
      border-end-end-radius: 0;
    }
    &:focus-within { z-index: var(--#{$prefix}-zindex-raised); }
  }
}
</style>
