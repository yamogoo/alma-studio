<script setup lang="ts">
import type { CompositionIntent } from '@alma-tokens/tokens/recipe-facets'
import type { Space } from '@alma-tokens/tokens/layout'
import { layoutSpacing } from '../layout/layoutSpacing'
import Separator from '../separator/Separator.vue'

defineProps<{ compositionIntent?: CompositionIntent; extent?: 'compact' | 'regular'; insetInline?: Space; insetBlock?: Space }>()
</script>

<template>
  <Separator :composition-intent="compositionIntent" :extent="extent" data-sidebar-separator :style="{ marginInline: layoutSpacing(insetInline), marginBlock: layoutSpacing(insetBlock) }" />
</template>
