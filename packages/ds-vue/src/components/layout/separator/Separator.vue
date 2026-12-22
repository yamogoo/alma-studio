<script setup lang="ts">
import { ark } from '@ark-ui/vue/factory'
import { dsPrefix } from '@alma-tokens/tokens/prefix'

import type { ButtonIntent } from '../../../contracts/button'

withDefaults(defineProps<{
  orientation?: 'horizontal' | 'vertical'
  intent?: ButtonIntent
}>(), {
  orientation: 'horizontal',
})
</script>
<template><ark.div :class="`${dsPrefix}-separator`" role="separator" :aria-orientation="orientation" :data-intent="intent" /></template>
