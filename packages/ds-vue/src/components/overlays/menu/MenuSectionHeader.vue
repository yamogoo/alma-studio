<script setup lang="ts">
import type { Space } from '@alma-tokens/tokens/layout'
import { layoutSpacing } from '../../layout/layout/layoutSpacing'
import SectionHeader from '../../layout/section-header/SectionHeader.vue'
import Text from '../../data-display/text/Text.vue'

withDefaults(defineProps<{ title?: string; insetInline?: Space; insetBlock?: Space }>(), {
  insetInline: 'md', insetBlock: 'spacing/5',
})
</script>

<template>
  <SectionHeader data-menu-header :style="{ paddingInline: layoutSpacing(insetInline), paddingBlock: layoutSpacing(insetBlock) }">
    <template #title><Text as="h3" color="secondary" variant="label-sm"><slot>{{ title }}</slot></Text></template>
    <template v-if="$slots.actions" #actions><slot name="actions" /></template>
  </SectionHeader>
</template>

<style scoped lang="scss">
@use '../../../../../tokens/scss/prefix' as *;
[data-menu-header] { box-sizing: content-box; min-block-size: var(--#{$prefix}-sizing-size-6); }
h3 { text-transform: uppercase; }
</style>
