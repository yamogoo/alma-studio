<script setup lang="ts">
import { ark } from '@ark-ui/vue/factory'
import { dsPrefix } from '@alma-tokens/tokens/prefix'
</script>

<template>
  <ark.div :class="`${dsPrefix}-notification-provider`">
    <slot />
    <div v-if="$slots.notifications" :class="`${dsPrefix}-notification-provider__layer`">
      <slot name="notifications" />
    </div>
  </ark.div>
</template>

<style scoped lang="scss">
@use "../../../../../tokens/scss/prefix" as *;

.#{$prefix}-notification-provider { position: relative; min-block-size: 0; inline-size: 100%; block-size: 100%; }
.#{$prefix}-notification-provider__layer { position: absolute; inset: 0; pointer-events: none; }
</style>
