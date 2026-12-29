<script setup lang="ts">
import { ark } from '@ark-ui/vue/factory'
import { dsPrefix } from '@alma-tokens/tokens/prefix'
import { useClassicPaint } from '../../../composables/cardSurface'
import { computed } from 'vue'
import { surfacePaintTokens } from '@alma-tokens/tokens/recipe-facets'

const props = defineProps<{
  disabled?: boolean
  count?: number
  status?: 'normal' | 'error'
  backgroundToken?: string
  foregroundToken?: string
  opacityToken?: string
}>()
const error = useClassicPaint('tag','feedback.error.background.default','feedback.error.foreground.default')
const countPaint = computed(() => {
  if (props.count === undefined) return
  if (props.status === 'error') return error.value
  if (props.disabled) return
  return surfacePaintTokens(dsPrefix,'controlsurface.neutral',undefined,props,
    'var(--'+dsPrefix+'-color-control-secondary-bg)')
})
</script>
<template><ark.span :class="`${dsPrefix}-tag`" :data-disabled="disabled" :data-status="status" :data-count="count" :style="countPaint"><slot>{{ count }}</slot></ark.span></template>

<style scoped lang="scss">
@use '../../../../../tokens/scss/prefix' as *;
[data-count] {
  border-radius: var(--#{$prefix}-sizing-radius-full);
  min-inline-size: var(--#{$prefix}-sizing-size-4);
  block-size: var(--#{$prefix}-sizing-size-4);
  box-sizing: border-box;
  padding: 0 var(--#{$prefix}-sizing-spacing-4);
  align-items: center;
  justify-content: center;
  background-color: var(--#{$prefix}-color-control-secondary-bg);
  color: var(--#{$prefix}-color-text-primary-fg);
  font-size: var(--#{$prefix}-typography-caption-sm-fontsize);
  &[data-status='error'] {
    background-color: var(--_tag-bg, var(--#{$prefix}-color-surface-danger-solid-high-default-bg));
    color: var(--_tag-fg, var(--#{$prefix}-color-surface-danger-solid-high-default-fg));
  }
}
</style>
