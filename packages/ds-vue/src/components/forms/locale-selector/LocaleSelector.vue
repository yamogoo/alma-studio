<script setup lang="ts">
import type { RadiusStrategy } from '../../../contracts/control'
import { ark } from '@ark-ui/vue/factory'
import { dsPrefix } from '@alma-tokens/tokens/prefix'

export interface LocaleOption {
  value: string
  label: string
  shortLabel?: string
}
withDefaults(
  defineProps<{
    modelValue: string
    options: readonly LocaleOption[]
    label: string
    compact?: boolean
    radiusStrategy?: RadiusStrategy
    selectClass?: string
  }>(),
  { compact: false, selectClass: undefined },
)
const emit = defineEmits<{ 'update:modelValue': [value: string] }>()
</script>
<template>
  <ark.span :class="[`${dsPrefix}-locale-selector`, { [`${dsPrefix}-locale-selector--compact`]: compact }]">
    <slot name="icon" />
    <select
      :value="modelValue"
      :data-radius-strategy="radiusStrategy"
      :aria-label="label"
      :class="[`${dsPrefix}-locale-selector__select`, selectClass]"

      @change="emit('update:modelValue', ($event.target as HTMLSelectElement).value)"
    >
      <option
        v-for="option in options"
        :key="option.value"
        :value="option.value"
        :lang="option.value"
      >
        {{ compact ? (option.shortLabel ?? option.label) : option.label }}
      </option>
    </select>
  </ark.span>
</template>
<style lang="scss">
@use "../../../../../tokens/scss/prefix" as *;
@use "../../../styles/controlRadius" as radius;

.#{$prefix}-locale-selector {
  display: inline-flex;
  align-items: center;
  gap: var(--#{$prefix}-sizing-spacing-6);
}

.#{$prefix}-locale-selector__select {
  min-width: 0;
  border: 0;
  @include radius.control(var(--#{$prefix}-sizing-radius-2), var(--#{$prefix}-sizing-archetype-control-md-height));
  &[data-radius-strategy="full"] { --#{$prefix}-control-radius-base: var(--#{$prefix}-sizing-radius-full); }
  background: var(--#{$prefix}-color-panel-bg);
  color: inherit;
  font: inherit;
  cursor: pointer;
}

.#{$prefix}-locale-selector--compact .#{$prefix}-locale-selector__select {
  padding: 0;
  appearance: none;
  background: transparent;
}

.#{$prefix}-locale-selector__select option {
  background: var(--#{$prefix}-color-panel-bg);
  color: var(--#{$prefix}-color-text-primary-fg);
}
</style>
