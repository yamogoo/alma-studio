<script setup lang="ts">
import type { Flow } from '@alma-tokens/tokens/layout'
import type { LayoutOptions } from '../layout/useLayout'
import Stack from '../stack/Stack.vue'

const props = withDefaults(defineProps<Omit<Flow, 'reverse' | 'wrap'> & LayoutOptions>(), { gap: 'spacing/5' })
</script>

<template>
  <Stack v-bind="props" data-list-stack><slot /></Stack>
</template>
