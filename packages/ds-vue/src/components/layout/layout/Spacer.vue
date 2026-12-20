<script setup lang="ts">
import { ark } from '@ark-ui/vue/factory'
import { dsPrefix } from '@alma-tokens/tokens/prefix'

defineProps<{ orientation?: 'horizontal' | 'vertical'; fluidDirection?: 'horizontal' | 'vertical' | 'both' }>()
</script>

<template>
  <ark.div :class="`${dsPrefix}-spacer`" :data-direction="fluidDirection ?? orientation ?? 'horizontal'" aria-hidden="true" />
</template>

<style scoped lang="scss">
@use "../../../../../tokens/scss/prefix" as *;

.#{$prefix}-spacer { flex: 1 1 0; min-inline-size: 0; min-block-size: 0; }
.#{$prefix}-spacer:is([data-direction='horizontal'], [data-direction='both']) { justify-self: stretch; }
.#{$prefix}-spacer:is([data-direction='vertical'], [data-direction='both']) { align-self: stretch; }
</style>
