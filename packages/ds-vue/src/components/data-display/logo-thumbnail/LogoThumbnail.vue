<script setup lang="ts">
import { ark } from '@ark-ui/vue/factory'
import { dsPrefix } from '@alma-tokens/tokens/prefix'

withDefaults(defineProps<{ label?: string; size?: 'md' }>(), { size: 'md' })
</script>

<template>
  <ark.span
    :class="`${dsPrefix}-logo-thumbnail`"
    :data-size="size"
    :role="label ? 'img' : undefined"
    :aria-label="label"
    :aria-hidden="label ? undefined : true"
  ><slot /></ark.span>
</template>

<style scoped lang="scss">
@use "../../../../../tokens/scss/prefix" as *;

.#{$prefix}-logo-thumbnail {
  display: inline-grid;
  place-items: center;
  flex: none;
  overflow: hidden;
  border: var(--#{$prefix}-sizing-archetype-separator-default-borderwidth) solid var(--#{$prefix}-color-card-neutral-solid-border);
  background: var(--#{$prefix}-color-card-neutral-solid-bg);
  color: var(--#{$prefix}-color-card-neutral-solid-fg);
}
.#{$prefix}-logo-thumbnail[data-size='md'] {
  inline-size: var(--#{$prefix}-sizing-size-8);
  block-size: var(--#{$prefix}-sizing-size-8);
  border-radius: var(--#{$prefix}-sizing-radius-3);
  padding: var(--#{$prefix}-sizing-spacing-5);
}
.#{$prefix}-logo-thumbnail :slotted(img),
.#{$prefix}-logo-thumbnail :slotted(svg) { max-inline-size: 100%; max-block-size: 100%; object-fit: contain; }
</style>
