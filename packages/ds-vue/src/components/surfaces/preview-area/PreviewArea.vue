<script setup lang="ts">
import { ark } from '@ark-ui/vue/factory'
import { dsPrefix } from '@alma-tokens/tokens/prefix'

withDefaults(defineProps<{ size?: 'none' | 'md' }>(), { size: 'md' })
</script>

<template><ark.div :class="`${dsPrefix}-preview-area`" :data-size="size"><slot /></ark.div></template>

<style scoped lang="scss">
@use "../../../../../tokens/scss/prefix" as *;
@use "../../../styles/backgroundEffects" as effects;

.#{$prefix}-preview-area {
  display: grid;
  place-items: center;
  min-inline-size: 0;
  @include effects.backdrop(panel);
  background-color: var(--#{$prefix}-color-panel-bg);
}
.#{$prefix}-preview-area[data-size='md'] {
  padding: var(--#{$prefix}-sizing-archetype-card-md-padding);
  border-radius: var(--#{$prefix}-sizing-archetype-card-md-radius);
}
</style>
