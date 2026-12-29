<script setup lang="ts">
import type { Bounds } from '@alma-tokens/tokens/layout'
import Container from '../../layout/layout/Container.vue'
import type { LayoutOptions } from '../../layout/layout/useLayout'

const props = defineProps<Bounds & LayoutOptions>()
</script>

<template>
  <Container v-bind="props" data-tree-container><slot /></Container>
</template>
