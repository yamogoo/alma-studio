<script setup lang="ts">
import { dsPrefix } from '@alma-tokens/tokens/prefix'

import { ToggleGroup } from '@ark-ui/vue/toggle-group'
import Button from '../button/Button.vue'
export interface ToggleGroupOption { value: string; label: string; disabled?: boolean }
withDefaults(defineProps<{ label: string; options: readonly ToggleGroupOption[]; size?: 'sm' | 'md' | 'lg'; multiple?: boolean; disabled?: boolean; orientation?: 'horizontal' | 'vertical' }>(), { size: 'md', orientation: 'horizontal' })
const value = defineModel<string[]>({ default: () => [] })
</script>

<template>
  <ToggleGroup.Root v-model="value" :class="`${dsPrefix}-toggle-group`" :aria-label="label" :multiple="multiple" :disabled="disabled" :orientation="orientation">
    <ToggleGroup.Item v-for="option in options" :key="option.value" :value="option.value" :disabled="option.disabled" as-child>
      <Button :size="size" intent="action" treatment="transparent" :disabled="disabled || option.disabled">{{ option.label }}</Button>
    </ToggleGroup.Item>
  </ToggleGroup.Root>
</template>

<style scoped lang="scss">
@use "../../../../../tokens/scss/prefix" as *;

.#{$prefix}-toggle-group { display: inline-flex; gap: var(--#{$prefix}-sizing-spacing-2); }
.#{$prefix}-toggle-group[data-orientation='vertical'] { flex-direction: column; }
</style>
