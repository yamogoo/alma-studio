<script setup lang="ts">
import type { RadiusStrategy } from '../../../contracts/control'
import { dsPrefix } from '@alma-tokens/tokens/prefix'

import { computed } from 'vue'
import { PinInput } from '@ark-ui/vue/pin-input'
const props = withDefaults(defineProps<{ label: string; radiusStrategy?: RadiusStrategy; length?: number; type?: 'numeric' | 'alphabetic' | 'alphanumeric'; name?: string; disabled?: boolean; invalid?: boolean; mask?: boolean; required?: boolean }>(), { length: 6, type: 'numeric' })
const value = defineModel<string[]>({ default: () => [] })
const length = computed(() => Number.isFinite(props.length) ? Math.min(32, Math.max(1, Math.trunc(props.length))) : 6)
defineEmits<{ complete: [value: string] }>()
</script>

<template>
  <PinInput.Root
    v-model="value" :class="`${dsPrefix}-input-otp`" :count="length" :type="type" :name="name"
    :disabled="disabled" :invalid="invalid" :mask="mask" :required="required" otp
    @value-complete="$emit('complete', $event.valueAsString)"
  >
    <PinInput.Label :class="`${dsPrefix}-form-label`">{{ label }}</PinInput.Label>
    <PinInput.Control :class="`${dsPrefix}-input-otp__cells`">
      <PinInput.Input v-for="index in length" :key="index" :index="index - 1" :class="`${dsPrefix}-native-field`" data-size="md" :data-radius-strategy="radiusStrategy" />
    </PinInput.Control>
    <PinInput.HiddenInput />
  </PinInput.Root>
</template>

<style scoped lang="scss">
@use "../../../../../tokens/scss/prefix" as *;

.#{$prefix}-input-otp { display: grid; gap: var(--#{$prefix}-sizing-spacing-4); }
.#{$prefix}-input-otp__cells { display: flex; gap: 0; }
.#{$prefix}-input-otp__cells input { inline-size: var(--field-height); padding: 0; text-align: center; }
.#{$prefix}-input-otp__cells input:not(:first-child) { border-start-start-radius: 0; border-end-start-radius: 0; border-inline-start: 0; }
.#{$prefix}-input-otp__cells input:not(:last-child) { border-start-end-radius: 0; border-end-end-radius: 0; }
.#{$prefix}-input-otp__cells input:focus-visible { z-index: var(--#{$prefix}-zindex-raised); }
</style>
