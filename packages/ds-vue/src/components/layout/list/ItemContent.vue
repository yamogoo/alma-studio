<script setup lang="ts">
import type { Space } from '@alma-tokens/tokens/layout'
import Stack from '../stack/Stack.vue'

withDefaults(defineProps<{ gap?: Space }>(), { gap: 'sm' })
</script>

<template>
  <Stack :gap="gap"><slot /><slot name="actions" /></Stack>
</template>
