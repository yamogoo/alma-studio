<script setup lang="ts">
import type { CompositionIntent } from '@alma-tokens/tokens/recipe-facets'
import { computed } from 'vue'
import { sectionPaint } from '../../../composables/cardSurface'
import type { Space } from '@alma-tokens/tokens/layout'
import { layoutSpacing } from '../../layout/layout/layoutSpacing'
import SectionHeader from '../../layout/section-header/SectionHeader.vue'
import Text from '../../data-display/text/Text.vue'

const props = withDefaults(defineProps<{ backgroundToken?: string; foregroundToken?: string; opacityToken?: string; compositionIntent?: CompositionIntent; title?: string; insetInline?: Space; insetBlock?: Space }>(), {
  insetInline: 'md', insetBlock: 'spacing/5',
})
const paint = computed(() => sectionPaint(props))
</script>

<template>
  <SectionHeader data-tree-header :style="{ backgroundColor:paint.backgroundColor, paddingInline: layoutSpacing(insetInline), paddingBlock: layoutSpacing(insetBlock) }">
    <template #title><Text as="h3" :color="paint.color ? undefined : 'secondary'"
        :style="{color:paint.color}" variant="label-sm"><slot>{{ title }}</slot></Text></template>
    <template v-if="$slots.actions" #actions><slot name="actions" /></template>
  </SectionHeader>
</template>

<style scoped lang="scss">
@use '../../../../../tokens/scss/prefix' as *;
[data-tree-header] { box-sizing: content-box; min-block-size: var(--#{$prefix}-sizing-size-6); }
h3 {
  --#{$prefix}-typography-label-sm-lineheight: var(--#{$prefix}-sizing-size-3);
  --#{$prefix}-typography-label-sm-letterspacing: calc(var(--#{$prefix}-typography-label-sm-fontsize) / 40);
  text-transform: uppercase;
}
</style>
