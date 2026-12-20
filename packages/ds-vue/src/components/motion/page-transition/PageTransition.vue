<script setup lang="ts">
import { ark } from '@ark-ui/vue/factory'
import { dsPrefix } from '@alma-tokens/tokens/prefix'

import { computed } from 'vue'

const props = withDefaults(defineProps<{
  as?: string
  direction?: 'forward' | 'back' | null
  axis?: 'x' | 'y'
  ready?: boolean
  duration?: number
  inactiveOpacity?: number
}>(), { as: 'div', direction: null, axis: 'x', ready: true, inactiveOpacity: 0.72 })
const offset = computed(() => props.direction === 'back' ? '-100%' : '100%')
</script>

<template>
  <component
    :is="ark[as as keyof typeof ark]"
    :class="`${dsPrefix}-page-transition`"
    :style="{
      '--page-enter-x': axis === 'x' ? offset : '0%',
      '--page-enter-y': axis === 'y' ? offset : '0%',
      '--page-duration': duration === undefined ? undefined : `${Math.max(0, duration)}ms`,
      '--page-inactive-opacity': inactiveOpacity,
    }"
  >
    <Transition :name="`${dsPrefix}-page`" :css="ready && direction !== null"><slot /></Transition>
  </component>
</template>

<style scoped lang="scss">
@use "../../../../../tokens/scss/prefix" as *;

.#{$prefix}-page-transition { display: grid; min-inline-size: 0; overflow: clip; }
.#{$prefix}-page-transition > :deep(*) { grid-area: 1 / 1; min-inline-size: 0; }
.#{$prefix}-page-enter-active,
.#{$prefix}-page-leave-active {
  transition: transform var(--page-duration, var(--#{$prefix}-motion-duration-resize)) var(--#{$prefix}-motion-easing-standard),
    opacity var(--page-duration, var(--#{$prefix}-motion-duration-resize)) var(--#{$prefix}-motion-easing-standard);
}
.#{$prefix}-page-leave-active { pointer-events: none; }
.#{$prefix}-page-enter-from { transform: translate(var(--page-enter-x), var(--page-enter-y)); opacity: var(--page-inactive-opacity); }
.#{$prefix}-page-leave-to { transform: translate(calc(-1 * var(--page-enter-x)), calc(-1 * var(--page-enter-y))); opacity: var(--page-inactive-opacity); }
</style>
