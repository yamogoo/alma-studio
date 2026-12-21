<script setup lang="ts">
import { ark } from '@ark-ui/vue/factory'
import { dsPrefix } from '@alma-tokens/tokens/prefix'

defineOptions({ name: 'Card' })
defineSlots<{ default(): unknown }>()
</script>
<template>
  <ark.div data-slot="card" :class="`${dsPrefix}-card`"><slot /></ark.div>
</template>
