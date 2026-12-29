<script setup lang="ts">
import type { CompositionIntent } from '@alma-tokens/tokens/recipe-facets'
defineProps<{ compositionIntent?: CompositionIntent }>()
import { ark } from '@ark-ui/vue/factory'
import { dsPrefix } from '@alma-tokens/tokens/prefix'
</script>

<template><ark.div role="list" :data-composition-intent="compositionIntent" :class="`${dsPrefix}-list`"><slot /></ark.div></template>
