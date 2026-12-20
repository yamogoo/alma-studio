<script setup lang="ts">
import { dsPrefix } from '@alma-tokens/tokens/prefix'

import Text from '../text/Text.vue'
</script>

<template><Text as="kbd" :class="`${dsPrefix}-kbd`" variant="code-sm" color="secondary"><slot /></Text></template>

<style scoped lang="scss">
@use "../../../../../tokens/scss/prefix" as *;

.#{$prefix}-kbd {
  display: inline-block;
  padding-inline: var(--#{$prefix}-sizing-spacing-3);
  border: var(--#{$prefix}-sizing-archetype-separator-default-borderwidth) solid var(--#{$prefix}-color-panel-border);
  border-radius: var(--#{$prefix}-sizing-radius-2);
  background: var(--#{$prefix}-color-panel-bg);
}
</style>
