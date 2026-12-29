<script setup lang="ts">
import { ark } from '@ark-ui/vue/factory'
import { dsPrefix } from '@alma-tokens/tokens/prefix'
defineProps<{ disabled?: boolean; count?: number; status?: 'normal' | 'error' }>()</script>
<template><ark.span :class="`${dsPrefix}-tag`" :data-disabled="disabled" :data-status="status" :data-count="count"><slot>{{ count }}</slot></ark.span></template>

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
    background-color: var(--#{$prefix}-color-feedback-error-background-default, var(--#{$prefix}-color-surface-danger-solid-high-default-bg));
    color: var(--#{$prefix}-color-feedback-error-foreground-default, var(--#{$prefix}-color-surface-danger-solid-high-default-fg));
  }
}
</style>
