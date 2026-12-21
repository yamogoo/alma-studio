<script setup lang="ts">
import { ark } from '@ark-ui/vue/factory'
import { dsPrefix } from '@alma-tokens/tokens/prefix'

import Link from '../../data-display/link/Link.vue'
import Text from '../../data-display/text/Text.vue'
export interface BreadcrumbItem { label: string; href?: string }
withDefaults(defineProps<{ items: readonly BreadcrumbItem[]; label?: string }>(), { label: 'Breadcrumb' })
</script>

<template>
  <ark.nav :aria-label="label">
    <ol :class="`${dsPrefix}-breadcrumb`">
      <li v-for="(item, index) in items" :key="index">
        <span v-if="index" aria-hidden="true" :class="`${dsPrefix}-breadcrumb__separator`">/</span>
        <Text v-if="index === items.length - 1" variant="body-md" color="primary" aria-current="page">{{ item.label }}</Text>
        <Link v-else-if="item.href" :href="item.href">{{ item.label }}</Link>
        <Text v-else color="secondary">{{ item.label }}</Text>
      </li>
    </ol>
  </ark.nav>
</template>

<style scoped lang="scss">
@use "../../../../../tokens/scss/prefix" as *;

.#{$prefix}-breadcrumb, .#{$prefix}-breadcrumb li { display: flex; align-items: baseline; flex-wrap: wrap; gap: var(--#{$prefix}-sizing-spacing-5); }
.#{$prefix}-breadcrumb { color: var(--#{$prefix}-color-text-secondary-fg); margin: 0; padding: 0; list-style: none; }
.#{$prefix}-breadcrumb__separator { color: var(--#{$prefix}-color-text-secondary-fg); }
</style>
