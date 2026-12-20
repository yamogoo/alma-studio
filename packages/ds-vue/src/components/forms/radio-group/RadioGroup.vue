<script setup lang="ts">
import { dsPrefix } from '@alma-tokens/tokens/prefix'

import { RadioGroup } from '@ark-ui/vue/radio-group'
import Text from '../../data-display/text/Text.vue'
export interface RadioOption { value: string; label: string; disabled?: boolean }
defineProps<{ label: string; options: readonly RadioOption[]; name?: string; disabled?: boolean; required?: boolean; orientation?: 'horizontal' | 'vertical' }>()
const value = defineModel<string | null>()
</script>

<template>
  <RadioGroup.Root v-model="value" :class="`${dsPrefix}-radio-group`" :name="name" :disabled="disabled" :required="required" :orientation="orientation">
    <RadioGroup.Label :class="`${dsPrefix}-form-label`">{{ label }}</RadioGroup.Label>
    <div :class="`${dsPrefix}-radio-group__items`">
      <RadioGroup.Item v-for="option in options" :key="option.value" :value="option.value" :disabled="option.disabled" :class="`${dsPrefix}-radio-group__item`">
        <RadioGroup.ItemHiddenInput />
        <RadioGroup.ItemControl :class="`${dsPrefix}-radio-group__control`" />
        <RadioGroup.ItemText as-child><Text variant="label-md" :disabled="disabled || option.disabled">{{ option.label }}</Text></RadioGroup.ItemText>
      </RadioGroup.Item>
    </div>
  </RadioGroup.Root>
</template>

<style scoped lang="scss">
@use "../../../../../tokens/scss/prefix" as *;

.#{$prefix}-radio-group, .#{$prefix}-radio-group__items { display: grid; gap: var(--#{$prefix}-sizing-spacing-4); }
.#{$prefix}-radio-group[data-orientation='horizontal'] .#{$prefix}-radio-group__items { display: flex; flex-wrap: wrap; }
.#{$prefix}-radio-group__item { display: flex; align-items: center; gap: var(--#{$prefix}-sizing-spacing-4); cursor: pointer; }
.#{$prefix}-radio-group__item[data-disabled] { cursor: not-allowed; }
.#{$prefix}-radio-group__control {
  display: grid;
  place-items: center;
  inline-size: var(--#{$prefix}-typography-label-md-lineheight);
  aspect-ratio: 1;
  border: var(--#{$prefix}-sizing-archetype-separator-default-borderwidth) solid currentColor;
  border-radius: var(--#{$prefix}-sizing-radius-full);
}
.#{$prefix}-radio-group__control[data-state='checked'] { color: var(--#{$prefix}-color-text-accent-fg); }
.#{$prefix}-radio-group__control[data-state='checked']::after { content: ''; inline-size: 50%; aspect-ratio: 1; background: currentColor; border-radius: inherit; }
.#{$prefix}-radio-group__control[data-disabled] { color: var(--#{$prefix}-color-text-disabled-fg); }
.#{$prefix}-radio-group__item:has(:focus-visible) .#{$prefix}-radio-group__control { outline: var(--#{$prefix}-sizing-archetype-separator-default-borderwidth) solid var(--#{$prefix}-color-focus-border); outline-offset: var(--#{$prefix}-sizing-spacing-2); }
</style>
