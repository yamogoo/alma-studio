<script setup lang="ts">
import { ark } from '@ark-ui/vue/factory'
import { dsPrefix } from '@alma-tokens/tokens/prefix'
</script>

<template>
  <ark.div :class="`${dsPrefix}-values-group`">
    <span v-if="$slots.icon" :class="`${dsPrefix}-values-group__icon`" aria-hidden="true"><slot name="icon" /></span>
    <div :class="`${dsPrefix}-values-group__content`"><slot /></div>
  </ark.div>
</template>

<style scoped lang="scss">
@use "../../../../../tokens/scss/prefix" as *;

.#{$prefix}-values-group { display: flex; align-items: flex-start; gap: var(--#{$prefix}-sizing-spacing-6); }
.#{$prefix}-values-group__icon { display: inline-flex; flex: none; }
.#{$prefix}-values-group__content { flex: 1; min-inline-size: 0; }
</style>
