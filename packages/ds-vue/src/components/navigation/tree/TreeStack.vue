<script setup lang="ts">
import type { Flow } from '@alma-tokens/tokens/layout'
import type { LayoutOptions } from '../../layout/layout/useLayout'
import Stack from '../../layout/stack/Stack.vue'

const props = withDefaults(defineProps<Omit<Flow,'reverse'|'wrap'|'gap'> & LayoutOptions>(), {})
</script>

<template>
  <Stack v-bind="props" gap="spacing/2" data-tree-stack><slot /></Stack>
</template>
