<script setup lang="ts">
import { ark } from '@ark-ui/vue/factory'
import { dsPrefix } from '@alma-tokens/tokens/prefix'

import Text from '../text/Text.vue'

withDefaults(defineProps<{
  size?: 'md'
  label?: string
  value?: string | number
  align?: 'start' | 'center' | 'end' | 'left' | 'right'
  prominence?: 'low' | 'high'
  paddingInline?: boolean
}>(), { size: 'md', align: 'end', prominence: 'high', paddingInline: false })
</script>

<template>
  <ark.div :class="`${dsPrefix}-value-field`" :data-size="size" :data-prominence="prominence" :data-inset="paddingInline">
    <span v-if="$slots.leading" :class="`${dsPrefix}-value-field__leading`"><slot name="leading" /></span>
    <div :class="`${dsPrefix}-value-field__content`" :style="{ textAlign: align }">
      <Text v-if="label" as="span" variant="caption-md" :class="`${dsPrefix}-value-field__label`">{{ label }}</Text>
      <Text as="span" variant="label-md"><slot>{{ value }}</slot></Text>
    </div>
  </ark.div>
</template>

<style scoped lang="scss">
@use "../../../../../tokens/scss/prefix" as *;

.#{$prefix}-value-field { display: flex; align-items: center; min-inline-size: 0; }
.#{$prefix}-value-field[data-size='md'] {
  min-block-size: var(--#{$prefix}-sizing-archetype-control-md-height);
  gap: var(--#{$prefix}-sizing-archetype-control-md-gap);
}
.#{$prefix}-value-field[data-inset='true'] { padding-inline: var(--#{$prefix}-sizing-archetype-control-md-paddinginline); }
.#{$prefix}-value-field[data-prominence='low'],
.#{$prefix}-value-field__label { color: var(--#{$prefix}-color-text-secondary-fg); }
.#{$prefix}-value-field__content { display: grid; flex: 1; min-inline-size: 0; overflow-wrap: anywhere; }
.#{$prefix}-value-field__leading { display: inline-flex; }
</style>
