<script setup lang="ts">
import { compositionVariable, type CompositionIntent } from '@alma-tokens/tokens/recipe-facets'
import { dsPrefix } from '@alma-tokens/tokens/prefix'
import type { Space } from '@alma-tokens/tokens/layout'
import { layoutSpacing } from '../../layout/layout/layoutSpacing'
import SectionHeader from '../../layout/section-header/SectionHeader.vue'
import Text from '../../data-display/text/Text.vue'

withDefaults(defineProps<{ compositionIntent?: CompositionIntent; title?: string; insetInline?: Space; insetBlock?: Space }>(), {
  insetInline: 'md', insetBlock: 'spacing/5',
})
</script>

<template>
  <SectionHeader data-menu-header :style="{ paddingInline: layoutSpacing(insetInline), paddingBlock: layoutSpacing(insetBlock) }">
    <template #title><Text as="h3" :color="compositionIntent ? undefined : 'secondary'"
        :style="compositionIntent ? { color: 'var(' + compositionVariable(dsPrefix, '--' + dsPrefix + '-color-cardsurface-panel-solid-default-fg-low',compositionIntent) + ')' } : undefined" variant="label-sm"><slot>{{ title }}</slot></Text></template>
    <template v-if="$slots.actions" #actions><slot name="actions" /></template>
  </SectionHeader>
</template>

<style scoped lang="scss">
@use '../../../../../tokens/scss/prefix' as *;
[data-menu-header] { box-sizing: content-box; min-block-size: var(--#{$prefix}-sizing-size-6); }
[data-menu-header]:has(+ [data-menu-container]) { margin-block-end: var(--#{$prefix}-sizing-spacing-5); }
h3 { text-transform: uppercase; }
</style>
