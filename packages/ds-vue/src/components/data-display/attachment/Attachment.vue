<script setup lang="ts">
import { ark } from '@ark-ui/vue/factory'
import { dsPrefix } from '@alma-tokens/tokens/prefix'

import Text from '../text/Text.vue'
import ProgressBar from '../../feedback/progress-bar/ProgressBar.vue'
import Link from '../link/Link.vue'
import FolderIcon from '../../../icons/glyphs/FolderIcon.vue'
defineProps<{ name: string; description?: string; href?: string; previewSrc?: string; progress?: number; error?: string; size?: 'md' }>()
</script>

<template>
  <ark.article :class="`${dsPrefix}-attachment`" :data-size="size ?? 'md'">
    <img v-if="previewSrc" :class="`${dsPrefix}-attachment__thumbnail`" :src="previewSrc" alt="" />
    <FolderIcon v-else :class="`${dsPrefix}-attachment__thumbnail ${dsPrefix}-attachment__glyph`" aria-hidden="true" />
    <div :class="`${dsPrefix}-attachment__details`">
      <Link v-if="href" :href="href">{{ name }}</Link>
      <Text v-else variant="label-md">{{ name }}</Text>
      <Text v-if="description" variant="caption-md" color="secondary">{{ description }}</Text>
      <Text v-if="error" color="error" variant="caption-md" role="alert">{{ error }}</Text>
      <ProgressBar v-else-if="progress !== undefined" :value="progress" :aria-label="name" />
    </div>
    <div v-if="$slots.actions" :class="`${dsPrefix}-attachment__actions`"><slot name="actions" /></div>
  </ark.article>
</template>

<style scoped lang="scss">
@use "../../../../../tokens/scss/prefix" as *;

.#{$prefix}-attachment {
  display: flex;
  align-items: center;
  min-inline-size: 0;
  border: var(--#{$prefix}-sizing-archetype-separator-default-borderwidth) solid var(--#{$prefix}-color-panel-border);
  background: var(--#{$prefix}-color-panel-bg);
}
.#{$prefix}-attachment[data-size='md'] { gap: var(--#{$prefix}-sizing-spacing-5); padding: var(--#{$prefix}-sizing-archetype-card-md-padding); border-radius: var(--#{$prefix}-sizing-archetype-card-md-radius); }
.#{$prefix}-attachment__thumbnail { flex: none; inline-size: var(--#{$prefix}-sizing-archetype-control-lg-height); aspect-ratio: 1; object-fit: cover; border-radius: var(--#{$prefix}-sizing-radius-2); }
.#{$prefix}-attachment__glyph { padding: var(--#{$prefix}-sizing-spacing-4); color: var(--#{$prefix}-color-text-secondary-fg); }
.#{$prefix}-attachment__details { display: grid; flex: 1; min-inline-size: 0; gap: var(--#{$prefix}-sizing-spacing-2); overflow-wrap: anywhere; }
.#{$prefix}-attachment__actions { display: flex; flex-wrap: wrap; gap: var(--#{$prefix}-sizing-spacing-2); }
</style>
