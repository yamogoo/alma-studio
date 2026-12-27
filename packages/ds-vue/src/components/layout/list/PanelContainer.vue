<script setup lang="ts">
import type { Bounds } from '@alma-tokens/tokens/layout'
import type { LayoutOptions } from '../layout/useLayout'
import Container from '../layout/Container.vue'

const props = withDefaults(defineProps<Bounds & LayoutOptions>(), { insetBlock: 'md' })
</script>

<template>
  <Container v-bind="props"><slot /></Container>
</template>
