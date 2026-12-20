<script setup lang="ts">
import { ark } from '@ark-ui/vue/factory'
import { dsPrefix } from '@alma-tokens/tokens/prefix'

import Icon from '../../data-display/icon/Icon.vue'
import Text from '../../data-display/text/Text.vue'
import type { IconName } from '../../../icons'

defineProps<{ label?: string; icon?: IconName }>()
</script>

<template>
  <ark.div :class="`${dsPrefix}-notification-content`">
    <slot name="icon"><Icon v-if="icon" :name="icon" :class="`${dsPrefix}-notification-content__icon`" /></slot>
    <Text as="span" variant="body-md"><slot>{{ label }}</slot></Text>
  </ark.div>
</template>

<style scoped lang="scss">
@use "../../../../../tokens/scss/prefix" as *;

.#{$prefix}-notification-content {
  display: grid;
  justify-items: center;
  gap: var(--#{$prefix}-sizing-spacing-6);
  padding-block: var(--#{$prefix}-sizing-spacing-7);
  text-align: center;
}
.#{$prefix}-notification-content__icon {
  inline-size: var(--#{$prefix}-sizing-archetype-icon-lg-size);
  block-size: var(--#{$prefix}-sizing-archetype-icon-lg-size);
}
</style>
