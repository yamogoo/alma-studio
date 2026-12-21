<script setup lang="ts">
import { ark } from '@ark-ui/vue/factory'
import { dsPrefix } from '@alma-tokens/tokens/prefix'

withDefaults(defineProps<{
  width?: string
  height?: string
  size?: 'sm' | 'md' | 'lg'
  radius?: 'sm' | 'md' | 'lg' | 'pill' | 'round'
  block?: boolean
}>(), { width: '100%', size: 'md', radius: 'pill', block: true })
</script>

<template>
  <ark.span
    :class="`${dsPrefix}-skeleton`"
    :data-size="size"
    :data-radius="radius"
    :data-block="block"
    :style="{ width, height }"
    aria-hidden="true"
  />
</template>

<style scoped lang="scss">
@use "../../../../../tokens/scss/prefix" as *;

.#{$prefix}-skeleton {
  --skeleton-height: var(--#{$prefix}-sizing-spacing-7);
  display: inline-block;
  max-inline-size: 100%;
  height: var(--skeleton-height);
  border-radius: var(--#{$prefix}-sizing-radius-2);
  background: var(--#{$prefix}-color-control-secondary-bg);
}
.#{$prefix}-skeleton[data-block='true'] { display: block; }
.#{$prefix}-skeleton[data-size='sm'] { --skeleton-height: var(--#{$prefix}-sizing-spacing-6); }
.#{$prefix}-skeleton[data-size='lg'] { --skeleton-height: var(--#{$prefix}-sizing-spacing-8); }
.#{$prefix}-skeleton[data-radius='sm'] { border-radius: var(--#{$prefix}-sizing-radius-1); }
.#{$prefix}-skeleton[data-radius='lg'] { border-radius: var(--#{$prefix}-sizing-radius-3); }
.#{$prefix}-skeleton[data-radius='pill'] { border-radius: var(--#{$prefix}-sizing-radius-full); }
.#{$prefix}-skeleton[data-radius='round'] { border-radius: 50%; }
</style>
