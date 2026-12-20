<script setup lang="ts">
import { ark } from '@ark-ui/vue/factory'
import { dsPrefix } from '@alma-tokens/tokens/prefix'

withDefaults(defineProps<{ intent?: 'accent' | 'success' }>(), { intent: 'accent' })
</script>
<template>
  <ark.span :class="[`${dsPrefix}-badge`, `${dsPrefix}-badge--${intent}`]"><slot /></ark.span>
</template>
