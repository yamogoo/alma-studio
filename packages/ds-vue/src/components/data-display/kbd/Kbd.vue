<script setup lang="ts">
import { dsPrefix } from '@alma-tokens/tokens/prefix'

import Text from '../text/Text.vue'
</script>

<template><Text as="kbd" :class="`${dsPrefix}-kbd`" variant="label-sm" color="secondary"><slot /></Text></template>

<style scoped lang="scss">
@use "../../../../../tokens/scss/prefix" as *;

.#{$prefix}-kbd {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--#{$prefix}-sizing-spacing-4);
  min-width: var(--#{$prefix}-sizing-size-compact);
  height: var(--#{$prefix}-sizing-size-compact);
  padding-inline: var(--#{$prefix}-sizing-spacing-4);
  border: 0;
  border-radius: var(--#{$prefix}-sizing-radius-small);
  background: var(--#{$prefix}-color-control-secondary-bg);
}
</style>
