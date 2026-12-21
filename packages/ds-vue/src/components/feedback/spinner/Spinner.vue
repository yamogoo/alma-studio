<script setup lang="ts">
import { ark } from '@ark-ui/vue/factory'
import { dsPrefix } from '@alma-tokens/tokens/prefix'

import { useMotionLoop } from '../../../composables/motion'

const vMotionLoop = useMotionLoop('loading-spin')
withDefaults(defineProps<{ label?: string; size?: 'sm' | 'md' | 'lg' }>(), { size: 'md' })
</script>

<template>
  <ark.span v-motion-loop :class="`${dsPrefix}-spinner`" :data-size="size" :role="label ? 'status' : undefined" :aria-label="label" :aria-hidden="label ? undefined : true">
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M22 12A10 10 0 1 1 12 2" stroke="currentColor" stroke-linecap="round" />
    </svg>
  </ark.span>
</template>

<style scoped lang="scss">
@use "../../../../../tokens/scss/prefix" as *;

.#{$prefix}-spinner {
  display: inline-block;
  inline-size: var(--size);
  aspect-ratio: 1;
  flex: none;
  font-size: var(--#{$prefix}-typography-body-md-fontsize);
  line-height: var(--#{$prefix}-typography-body-md-lineheight);
  svg { display: block; width: 100%; height: 100%; stroke-width: var(--#{$prefix}-sizing-strokewidth-4); }
  animation: #{$prefix}-spin var(--#{$prefix}-motion-pattern-loading-spin-duration) var(--#{$prefix}-motion-pattern-loading-spin-easing) infinite;
}
.#{$prefix}-spinner[data-size='sm'] { --size: var(--#{$prefix}-typography-label-sm-lineheight); }
.#{$prefix}-spinner[data-size='md'] { --size: var(--#{$prefix}-sizing-size-4); }
.#{$prefix}-spinner[data-size='lg'] { --size: var(--#{$prefix}-typography-label-lg-lineheight); }
@keyframes #{$prefix}-spin { to { transform: rotate(1turn); } }
@media (prefers-reduced-motion: reduce) { .#{$prefix}-spinner { animation: none; } }
</style>
