<script setup lang="ts">
import { useScrollArea } from '@ark-ui/vue/scroll-area'
import { computed, mergeProps, useAttrs, useId } from 'vue'
import { dsPrefix } from '@alma-tokens/tokens/prefix'

import Layout from '../layout/Layout.vue'

withDefaults(defineProps<{
  as?: 'div' | 'section' | 'main' | 'aside'
  direction?: 'vertical' | 'horizontal' | 'both'
  overscrollBehavior?: 'auto' | 'contain' | 'none'
  hideScrollbar?: boolean
  label?: string
}>(), { direction: 'vertical', overscrollBehavior: 'contain' })
const attrs = useAttrs()
const generatedId = useId()
const id = computed(() => String(attrs.id ?? generatedId))
// A native scrolling region is both the scroll area and its viewport. Keep
// the original scroll element so native scrolling and external refs still work.
const scrollArea = useScrollArea(computed(() => ({
  ids: { root: id.value, viewport: id.value, content: id.value },
})))
const areaProps = computed(() => {
  const { style: rootStyle, ...root } = scrollArea.value.getRootProps()
  const { style: viewportStyle, ...viewport } = scrollArea.value.getViewportProps()
  return mergeProps(root, viewport)
})
</script>

<template>
  <Layout
    v-bind="areaProps"
    :as="as"
    :class="`${dsPrefix}-scroll-view`"
    gap="none"
    tabindex="0"
    :aria-label="label"
    :role="label ? 'region' : undefined"
    :data-direction="direction"
    :data-hide-scrollbar="hideScrollbar"
    :style="{ overscrollBehavior }"
  ><slot /></Layout>
</template>

<style scoped lang="scss">
@use "../../../../../tokens/scss/prefix" as *;

.#{$prefix}-scroll-view { overflow: auto; scrollbar-width: thin; border-radius: var(--#{$prefix}-sizing-radius-2); }
.#{$prefix}-scroll-view[data-direction='vertical'] { overflow-x: hidden; }
.#{$prefix}-scroll-view[data-direction='horizontal'] { overflow-y: hidden; }
.#{$prefix}-scroll-view[data-hide-scrollbar='true'] { scrollbar-width: none; }
</style>
