<script setup lang="ts">
import { ark } from '@ark-ui/vue/factory'
import { dsPrefix } from '@alma-tokens/tokens/prefix'

import Text from '../text/Text.vue'
withDefaults(defineProps<{ treatment?: 'plain' | 'solid'; size?: 'md' }>(), { treatment: 'solid', size: 'md' })
</script>

<template>
  <ark.div :class="`${dsPrefix}-bubble`" :data-treatment="treatment" :data-size="size">
    <slot name="content"><Text color="primary"><slot /></Text></slot>
    <div v-if="$slots.reactions" :class="`${dsPrefix}-bubble__reactions`"><slot name="reactions" /></div>
  </ark.div>
</template>

<style scoped lang="scss">
@use "../../../../../tokens/scss/prefix" as *;

.#{$prefix}-bubble { min-inline-size: 0; overflow-wrap: anywhere; white-space: pre-wrap; }
.#{$prefix}-bubble[data-treatment='solid'] {
  background: var(--#{$prefix}-color-panel-bg);
  border: var(--#{$prefix}-sizing-archetype-separator-default-borderwidth) solid var(--#{$prefix}-color-panel-border);
}
.#{$prefix}-bubble[data-size='md'][data-treatment='solid'] {
  padding: var(--#{$prefix}-sizing-archetype-popover-md-paddingblock) var(--#{$prefix}-sizing-archetype-popover-md-paddinginline);
  border-radius: var(--#{$prefix}-sizing-archetype-popover-md-radius);
}
.#{$prefix}-bubble__reactions { display: flex; gap: var(--#{$prefix}-sizing-spacing-3); margin-block-start: var(--#{$prefix}-sizing-spacing-4); }
</style>
