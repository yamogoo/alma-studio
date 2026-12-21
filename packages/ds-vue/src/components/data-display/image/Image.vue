<script setup lang="ts">
import { ref, watch } from 'vue'
import { dsPrefix } from '@alma-tokens/tokens/prefix'
import { useAlmaTheme } from '../../../composables/useAlmaTheme'

const props = defineProps<{
  /** Image URL or embedded image. Omit to show the thumbnail placeholder. */
  src?: string
  /** Describe meaningful images. Leave empty for decorative images. */
  alt?: string
  /** Controls thumbnail dimensions and corner radius. */
  size?: 'sm' | 'md' | 'lg'
  /** Use a square thumbnail or a wide frame that fills the available width. */
  layout?: 'thumbnail' | 'wide'
  /** Crop to fill the frame or keep the entire image visible. */
  fit?: 'cover' | 'contain'
  disabled?: boolean
}>()
const { components } = useAlmaTheme()
const status = ref<'loading' | 'ready' | 'error'>('loading')
watch(() => props.src, () => { status.value = 'loading' })
</script>

<template>
  <span
    :class="`${dsPrefix}-image`" :data-size="size ?? components.Image.size"
    :data-layout="layout ?? components.Image.layout" :data-fit="fit ?? components.Image.fit"
    :data-disabled="disabled" :data-status="src ? status : 'empty'"
  >
    <img v-if="src && status !== 'error'" :key="src" :src="src" :alt="alt ?? ''"
      @load="status = 'ready'" @error="status = 'error'" />
    <svg v-if="!src || status !== 'ready'" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"
      :role="alt && (!src || status === 'error') ? 'img' : undefined"
      :aria-label="alt || undefined" :aria-hidden="!alt || (!!src && status === 'loading')">
      <rect x="2.75" y="3.75" width="18.5" height="16.5" rx="3" />
      <circle cx="8.25" cy="9" r="1.5" />
      <path d="m3.5 18 4.75-4.75 2.5 2.5 5.5-5.5 5 5" />
    </svg>
  </span>
</template>

<style scoped lang="scss">
@use "../../../../../tokens/scss/prefix" as *;

.#{$prefix}-image {
  display: inline-grid;
  place-items: center;
  position: relative;
  vertical-align: middle;
  flex: none;
  max-inline-size: 100%;
  overflow: hidden;
  background: var(--#{$prefix}-color-control-secondary-bg);
  color: var(--#{$prefix}-color-text-secondary-fg);

  @each $size in sm, md, lg {
    &[data-size='#{$size}'] {
      --thumbnail: var(--#{$prefix}-sizing-archetype-thumbnail-#{$size}-size);
      border-radius: var(--#{$prefix}-sizing-archetype-thumbnail-#{$size}-radius);
    }
  }
  &[data-layout='thumbnail'] { inline-size: var(--thumbnail); aspect-ratio: 1; }
  &[data-layout='wide'] { inline-size: 100%; aspect-ratio: 16 / 9; }
  &[data-disabled='true'] { opacity: var(--#{$prefix}-opacity-disabled); }
  svg { position: absolute; inline-size: min(55%, var(--thumbnail)); }
  img { position: absolute; inset: 0; inline-size: 100%; block-size: 100%; object-fit: cover; }
  &[data-fit='contain'] img { object-fit: contain; }
  &[data-status='loading'] img { opacity: 0; }
}
</style>
