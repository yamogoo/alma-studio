<script setup lang="ts">
import { ark } from '@ark-ui/vue/factory'
import { dsPrefix } from '@alma-tokens/tokens/prefix'

import Skeleton from '../../feedback/skeleton/Skeleton.vue'
import Text from '../../data-display/text/Text.vue'
withDefaults(defineProps<{ title?: string; align?: 'start' | 'center' | 'end' | 'left' | 'right' }>(), { align: 'center' })
</script>

<template>
  <ark.div :class="`${dsPrefix}-group-header`" :data-align="align">
    <span :class="`${dsPrefix}-group-header__rule ${dsPrefix}-group-header__rule--start`" aria-hidden="true" />
    <Text v-if="title" variant="label-sm">{{ title }}</Text>
    <Skeleton v-else :width="`var(--${dsPrefix}-sizing-size-9)`" radius="pill" size="sm" />
    <span :class="`${dsPrefix}-group-header__rule ${dsPrefix}-group-header__rule--end`" aria-hidden="true" />
  </ark.div>
</template>

<style scoped lang="scss">
@use "../../../../../tokens/scss/prefix" as *;

.#{$prefix}-group-header { display: flex; align-items: center; gap: var(--#{$prefix}-sizing-spacing-6); color: var(--#{$prefix}-color-text-secondary-fg); }
.#{$prefix}-group-header__rule { flex: 1; block-size: var(--#{$prefix}-sizing-archetype-separator-default-borderwidth); background: var(--#{$prefix}-color-separator-strong-border); }
.#{$prefix}-group-header:is([data-align='start'], [data-align='left']) .#{$prefix}-group-header__rule--start,
.#{$prefix}-group-header:is([data-align='end'], [data-align='right']) .#{$prefix}-group-header__rule--end { display: none; }
</style>
