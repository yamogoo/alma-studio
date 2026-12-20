<script setup lang="ts">
import { ark } from '@ark-ui/vue/factory'
import { dsPrefix } from '@alma-tokens/tokens/prefix'

withDefaults(defineProps<{ label?: string; size?: 'sm' | 'md' | 'lg' }>(), { size: 'md' })
</script>

<template>
  <ark.span :class="`${dsPrefix}-spinner`" :data-size="size" :role="label ? 'status' : undefined" :aria-label="label" :aria-hidden="label ? undefined : true" />
</template>

<style scoped lang="scss">
@use "../../../../../tokens/scss/prefix" as *;

.#{$prefix}-spinner {
  display: inline-block;
  inline-size: var(--size);
  aspect-ratio: 1;
  flex: none;
  border: var(--#{$prefix}-sizing-archetype-separator-default-borderwidth) solid currentColor;
  border-inline-end-color: transparent;
  border-radius: var(--#{$prefix}-sizing-radius-full);
  animation: #{$prefix}-spin 750ms linear infinite;
}
.#{$prefix}-spinner[data-size='sm'] { --size: var(--#{$prefix}-typography-label-sm-lineheight); }
.#{$prefix}-spinner[data-size='md'] { --size: var(--#{$prefix}-typography-label-md-lineheight); }
.#{$prefix}-spinner[data-size='lg'] { --size: var(--#{$prefix}-typography-label-lg-lineheight); }
@keyframes #{$prefix}-spin { to { transform: rotate(1turn); } }
@media (prefers-reduced-motion: reduce) { .#{$prefix}-spinner { animation: none; } }
</style>
