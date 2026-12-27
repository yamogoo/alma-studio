<script setup lang="ts">
import type { Insets } from '@alma-tokens/tokens/layout'
import SectionHeader from '../section-header/SectionHeader.vue'
import ItemContainer from './ItemContainer.vue'
import Text from '../../data-display/text/Text.vue'

defineProps<Insets & { title?: string }>()
</script>

<template>
  <ItemContainer data-list-boundary :inset="inset" :inset-inline="insetInline" :inset-block="insetBlock"
    :inset-inline-start="insetInlineStart" :inset-inline-end="insetInlineEnd"
    :inset-block-start="insetBlockStart" :inset-block-end="insetBlockEnd">
    <SectionHeader>
      <template #title><Text as="h3" color="secondary" variant="label-sm"><slot>{{ title }}</slot></Text></template>
      <template v-if="$slots.actions" #actions><slot name="actions" /></template>
    </SectionHeader>
  </ItemContainer>
</template>

<style scoped>
h3 { text-transform: uppercase; }
</style>
