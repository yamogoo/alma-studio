<script setup lang="ts">
import type { Flow } from '@alma-tokens/tokens/layout'
import Stack from '../../layout/stack/Stack.vue'
import type { LayoutOptions } from '../../layout/layout/useLayout'

const props = withDefaults(defineProps<Omit<Flow, 'reverse' | 'wrap'> & LayoutOptions>(), { gap: 'spacing/5' })
</script>

<template>
  <Stack v-bind="props" data-menu-stack><slot /></Stack>
</template>
