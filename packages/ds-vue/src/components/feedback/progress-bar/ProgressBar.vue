<script setup lang="ts">
import { ark } from '@ark-ui/vue/factory'
import { useProgress } from '@ark-ui/vue/progress'
import { dsPrefix } from '@alma-tokens/tokens/prefix'

import { computed } from 'vue'
import { useMotionLoop } from '../../../composables/motion'
import { clamp } from '../../../utils/color'

const props = withDefaults(defineProps<{
  size?: 'md'
  value?: number
  max?: number
  ariaLabel?: string
}>(), { size: 'md', max: 1, ariaLabel: 'Progress' })

const limit = computed(() => Number.isFinite(props.max) && props.max > 0 ? props.max : 1)
const progress = computed(() => props.value === undefined || !Number.isFinite(props.value)
  ? undefined
  : clamp(props.value, 0, limit.value))
const vMotionLoop = useMotionLoop('loading-pending', { running: () => progress.value === undefined })
const progressApi = useProgress(computed(() => ({
  value: progress.value ?? null,
  min: 0,
  max: limit.value,
})))
</script>

<template>
  <ark.progress
    v-motion-loop
    v-bind="progressApi.getRootProps()"
    :class="`${dsPrefix}-progress-bar`"
    :data-size="size"
    :style="{ [`--_${dsPrefix}-progress-bar-progress`]: ((progress ?? 0) / limit * 100) + '%' }"
    :max="limit"
    :value="progressApi.value ?? undefined"
    :aria-label="ariaLabel"
  />
</template>

<style scoped lang="scss">
@use "../../../styles/backgroundEffects" as effects;
@use "../../../../../tokens/scss/prefix" as *;

.#{$prefix}-progress-bar {
  --progress-track: var(--#{$prefix}-color-progressbar-track-bg);
  --progress-fill: var(--#{$prefix}-color-progressbar-thumb-bg);
  display: block;
  inline-size: 100%;
  appearance: none;
  border: 0;
  border-radius: var(--#{$prefix}-sizing-radius-full);
  overflow: hidden;
  background: var(--progress-track);
  color: var(--#{$prefix}-color-text-primary-fg);
  accent-color: var(--progress-fill);
}
.#{$prefix}-progress-bar[data-size='md'] { block-size: var(--#{$prefix}-sizing-spacing-4); }
.#{$prefix}-progress-bar[value]::-webkit-progress-bar { background-color: var(--progress-track); @include effects.layers(track); }
.#{$prefix}-progress-bar[value]::-webkit-progress-value { background-color: var(--progress-fill); @include effects.layers(thumb); }
.#{$prefix}-progress-bar[value]::-moz-progress-bar { background-color: var(--progress-fill); @include effects.layers(thumb); }
.#{$prefix}-progress-bar:not([value]) {
  background: linear-gradient(to right, var(--progress-track) 30%, var(--progress-fill) 45% 55%, var(--progress-track) 70%);
  background-size: 200% 100%;
  animation: progress-pending var(--#{$prefix}-motion-pattern-loading-pending-duration) var(--#{$prefix}-motion-pattern-loading-pending-easing) infinite alternate;
}
@keyframes progress-pending { to { background-position: 100% 0; } }
@media (prefers-reduced-motion: reduce) {
  .#{$prefix}-progress-bar:not([value]) {
    animation: none;
    background-position: 50% 0;
  }
}
</style>
