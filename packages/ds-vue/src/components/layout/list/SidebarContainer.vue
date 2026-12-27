<script setup lang="ts">
import type { Bounds } from '@alma-tokens/tokens/layout'
import type { LayoutOptions } from '../layout/useLayout'
import Container from '../layout/Container.vue'

const props = withDefaults(defineProps<Bounds & LayoutOptions>(), { inset: 'spacing/5' })
</script>

<template>
  <Container data-sidebar-container v-bind="props"><slot /></Container>
</template>
