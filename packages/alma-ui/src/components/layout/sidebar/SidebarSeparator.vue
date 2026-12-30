<script setup lang="ts">
import type { CompositionIntent } from '@alma-tokens/tokens/recipe-facets'
import type { Space } from '@alma-tokens/tokens/layout'
import { layoutSpacing } from '../layout/layoutSpacing'
import Separator from '../separator/Separator.vue'

defineProps<{ compositionIntent?: CompositionIntent; extent?: 'compact' | 'regular' | 'line'; insetInline?: Space; insetBlock?: Space }>()
</script>

<template>
  <Separator :composition-intent="compositionIntent" :extent="extent === 'line' ? undefined : extent" :data-line="extent === 'line' || undefined" data-sidebar-separator :style="{ marginInline: layoutSpacing(insetInline), marginBlock: layoutSpacing(insetBlock) }" />
</template>

<style scoped lang="scss">
@use '../../../../../tokens/scss/prefix' as *;
[data-sidebar-separator][data-line] {
  flex: none;
  margin-block: calc(-1 * var(--#{$prefix}-sizing-archetype-separator-default-borderwidth) / 2);
}
</style>
