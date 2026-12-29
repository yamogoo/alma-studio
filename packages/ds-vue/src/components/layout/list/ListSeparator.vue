<script setup lang="ts">
import type { CompositionIntent } from '@alma-tokens/tokens/recipe-facets'
import type { Space } from '@alma-tokens/tokens/layout'
import type { ButtonIntent } from '../../../contracts/button'
import Separator from '../separator/Separator.vue'
import { layoutSpacing } from '../layout/layoutSpacing'

defineProps<{ compositionIntent?: CompositionIntent; extent?: 'compact' | 'regular'; insetInline?: Space; insetBlock?: Space; intent?: ButtonIntent }>()
</script>

<template>
  <Separator :composition-intent="compositionIntent" :extent="extent" :intent="intent" :style="{ marginInline: layoutSpacing(insetInline), marginBlock: layoutSpacing(insetBlock) }" />
</template>
