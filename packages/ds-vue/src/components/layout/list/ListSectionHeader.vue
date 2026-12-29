<script setup lang="ts">
import { compositionVariable, type CompositionIntent } from '@alma-tokens/tokens/recipe-facets'
import { dsPrefix } from '@alma-tokens/tokens/prefix'
import type { Insets } from '@alma-tokens/tokens/layout'
import SectionHeader from '../section-header/SectionHeader.vue'
import ItemContainer from './ItemContainer.vue'
import Text from '../../data-display/text/Text.vue'

defineProps<Insets & { compositionIntent?: CompositionIntent; title?: string }>()
</script>

<template>
  <ItemContainer data-list-boundary :inset="inset" :inset-inline="insetInline" :inset-block="insetBlock"
    :inset-inline-start="insetInlineStart" :inset-inline-end="insetInlineEnd"
    :inset-block-start="insetBlockStart" :inset-block-end="insetBlockEnd">
    <SectionHeader :data-composition-intent="compositionIntent">
      <template #title><Text as="h3" :color="compositionIntent ? undefined : 'secondary'"
        :style="compositionIntent ? { color: 'var(' + compositionVariable(dsPrefix, '--' + dsPrefix + '-color-cardsurface-panel-solid-default-fg-low',compositionIntent) + ')' } : undefined" variant="label-sm"><slot>{{ title }}</slot></Text></template>
      <template v-if="$slots.actions" #actions><slot name="actions" /></template>
    </SectionHeader>
  </ItemContainer>
</template>

<style scoped lang="scss">
@use '../../../../../tokens/scss/prefix' as *;
[data-composition-intent] { min-block-size: var(--#{$prefix}-sizing-size-6); }
h3 { text-transform: uppercase; }
</style>
