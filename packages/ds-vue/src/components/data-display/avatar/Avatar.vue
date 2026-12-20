<script setup lang="ts">
import { dsPrefix } from '@alma-tokens/tokens/prefix'

import { Avatar } from '@ark-ui/vue/avatar'
import Text from '../text/Text.vue'
withDefaults(defineProps<{ src?: string; label: string; initials?: string; size?: 'sm' | 'md' | 'lg' }>(), { size: 'md' })
</script>

<template>
  <Avatar.Root :class="`${dsPrefix}-avatar`" :data-size="size" role="img" :aria-label="label">
    <Avatar.Fallback aria-hidden="true"><Text variant="label-sm">{{ initials ?? label.trim().slice(0, 1) }}</Text></Avatar.Fallback>
    <Avatar.Image v-if="src" :src="src" alt="" />
  </Avatar.Root>
</template>

<style scoped lang="scss">
@use "../../../../../tokens/scss/prefix" as *;

.#{$prefix}-avatar {
  display: inline-grid;
  place-items: center;
  flex: none;
  overflow: hidden;
  inline-size: var(--size);
  aspect-ratio: 1;
  border-radius: var(--#{$prefix}-sizing-radius-full);
  background: var(--#{$prefix}-color-panel-bg);
  color: var(--#{$prefix}-color-text-primary-fg);
}
.#{$prefix}-avatar[data-size='sm'] { --size: var(--#{$prefix}-sizing-archetype-control-sm-height); }
.#{$prefix}-avatar[data-size='md'] { --size: var(--#{$prefix}-sizing-archetype-control-md-height); }
.#{$prefix}-avatar[data-size='lg'] { --size: var(--#{$prefix}-sizing-archetype-control-lg-height); }
img { inline-size: 100%; block-size: 100%; object-fit: cover; }
</style>
