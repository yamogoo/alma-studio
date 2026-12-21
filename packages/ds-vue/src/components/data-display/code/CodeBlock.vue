<script setup lang="ts">
import { dsPrefix } from '@alma-tokens/tokens/prefix'
import Code from './Code.vue'

// The existing CodeBlock API delegates to the same figure and clipboard as Code.
withDefaults(defineProps<{
  code?: string
  size?: 'sm' | 'md'
  language?: string
  title?: string
  lineNumbers?: boolean
  startLine?: number
  activeLine?: number
  copyable?: boolean
  copyCode?: string
  copyLabel?: string
  copiedLabel?: string
}>(), { lineNumbers: true, startLine: 1, copyable: true, copyLabel: 'Copy code', copiedLabel: 'Copied' })
</script>

<template>
  <figure v-if="$slots.default" :class="`${dsPrefix}-code-block`" data-slot="code-block" :data-size="size ?? 'md'">
    <slot />
  </figure>
  <Code v-else v-bind="$props" :class="`${dsPrefix}-code-block`">
    <template v-if="$slots['trailing-slot']" #trailing-slot><slot name="trailing-slot" /></template>
  </Code>
</template>

<style lang="scss">
@use "../../../../../tokens/scss/prefix" as *;
@use "../../../../../tokens/scss/typography";

.#{$prefix}-code-block[data-size] {
  --#{$prefix}-code-block-inset: var(--#{$prefix}-sizing-spacing-8);
  display: flex;
  flex-direction: column;
  min-width: 0;
  width: 100%;
  margin: 0;
  overflow: hidden;
  border-radius: var(--#{$prefix}-sizing-radius-floating);
  background: var(--#{$prefix}-color-control-secondary-bg);
  color: var(--#{$prefix}-color-text-primary-fg);
  @include typography.code;
  &[data-size='sm'] {
    --#{$prefix}-code-block-inset: var(--#{$prefix}-sizing-spacing-7);
    border-radius: var(--#{$prefix}-sizing-radius-container);
    @include typography.code(sm);
  }
}
</style>
