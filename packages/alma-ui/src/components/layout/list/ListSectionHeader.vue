<script setup lang="ts">
import type { CompositionIntent } from '@alma-tokens/tokens/recipe-facets'
import { computed } from 'vue'
import { sectionPaint } from '../../../composables/cardSurface'
import type { Insets } from '@alma-tokens/tokens/layout'
import SectionHeader from '../section-header/SectionHeader.vue'
import ItemContainer from './ItemContainer.vue'
import Text from '../../data-display/text/Text.vue'

const props = defineProps<Insets & { backgroundToken?: string; foregroundToken?: string; opacityToken?: string; compositionIntent?: CompositionIntent; title?: string }>()
const paint = computed(() => sectionPaint(props))
</script>

<template>
  <ItemContainer data-list-boundary :inset="inset" :inset-inline="insetInline" :inset-block="insetBlock"
    :inset-inline-start="insetInlineStart" :inset-inline-end="insetInlineEnd"
    :inset-block-start="insetBlockStart" :inset-block-end="insetBlockEnd">
    <SectionHeader :style="{backgroundColor:paint.backgroundColor}" :data-composition-intent="compositionIntent">
      <template #title><Text as="h3" :color="paint.color ? undefined : 'secondary'"
        :style="{color:paint.color}" variant="label-sm"><slot>{{ title }}</slot></Text></template>
      <template v-if="$slots.actions" #actions><slot name="actions" /></template>
    </SectionHeader>
  </ItemContainer>
</template>

<style scoped lang="scss">
@use '../../../../../tokens/scss/prefix' as *;
[data-composition-intent] { min-block-size: var(--#{$prefix}-sizing-size-6); }
h3 { text-transform: uppercase; }
</style>
