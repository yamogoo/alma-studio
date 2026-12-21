<script setup lang="ts">
import { ark } from '@ark-ui/vue/factory'
import { usePagination } from '@ark-ui/vue/pagination'
import { dsPrefix } from '@alma-tokens/tokens/prefix'

import { computed } from 'vue'
import Button from '../../actions/button/Button.vue'

const props = withDefaults(
  defineProps<{
    /** Number of navigable pages. */
    count: number
    /** Accessible name for the pagination navigation. */
    label: string
    /** Localized accessible name for each page button (one-based). */
    pageLabel?: (page: number) => string
    /** ID of the content controlled by the page buttons. */
    controls?: string
    disabled?: boolean
    variant?: 'dots' | 'numbered'
    previousLabel?: string
    nextLabel?: string
  }>(),
  {
    pageLabel: (page: number) => `Go to page ${page}`,
    controls: undefined,
    disabled: false,
    variant: 'dots',
    previousLabel: 'Previous page',
    nextLabel: 'Next page',
  },
)
/** The current page, starting at 1. */
const page = defineModel<number>({ required: true })
const pages = computed(() =>
  Number.isFinite(props.count) ? Math.max(0, Math.trunc(props.count)) : 0,
)
const pageNumbers = computed(() => {
  const last = pages.value
  const candidates = [1, page.value - 1, page.value, page.value + 1, last]
  if (last <= 7) return Array.from({ length: last }, (_, index) => index + 1)
  return [...new Set(candidates.filter(item => item >= 1 && item <= last))].sort((a, b) => a - b)
})

const pagination = usePagination(computed(() => ({
  count: pages.value,
  pageSize: 1,
  page: page.value,
  translations: {
    rootLabel: props.label,
    prevTriggerLabel: props.previousLabel,
    nextTriggerLabel: props.nextLabel,
    itemLabel: ({ page }) => props.pageLabel(page),
  },
  onPageChange: ({ page: next }) => {
    if (!props.disabled) page.value = next
  },
})))
</script>

<template>
  <ark.nav v-if="pages && variant === 'numbered'" :class="`${dsPrefix}-pagination ${dsPrefix}-pagination--numbered`" v-bind="pagination.getRootProps()" :aria-label="label">
    <Button size="sm" intent="action" treatment="transparent" :aria-controls="controls" v-bind="pagination.getPrevTriggerProps()" :disabled="disabled || page <= 1">{{ previousLabel }}</Button>
    <template v-for="(item, index) in pageNumbers" :key="item">
      <span v-if="index && item - pageNumbers[index - 1] > 1" aria-hidden="true">…</span>
      <Button
        size="sm" intent="action" :treatment="item === page ? 'subtle' : 'transparent'" :aria-label="pageLabel(item)"
        :aria-current="item === page ? 'page' : undefined" :aria-controls="controls" v-bind="pagination.getItemProps({ type: 'page', value: item })" :disabled="disabled"
      >{{ item }}</Button>
    </template>
    <Button size="sm" intent="action" treatment="transparent" :aria-controls="controls" v-bind="pagination.getNextTriggerProps()" :disabled="disabled || page >= pages">{{ nextLabel }}</Button>
  </ark.nav>
  <ark.nav v-else-if="pages" :class="`${dsPrefix}-pagination`" v-bind="pagination.getRootProps()" :aria-label="label">
    <ark.button
      v-for="item in pages"
      :key="item"
      type="button"
      :class="`${dsPrefix}-pagination__item`"
      :aria-label="pageLabel(item)"
      :aria-current="item === page ? 'page' : undefined"
      :aria-controls="controls"
      v-bind="pagination.getItemProps({ type: 'page', value: item })"
      :disabled="disabled"
    />
  </ark.nav>
</template>

<style lang="scss">
@use "../../../../../tokens/scss/prefix" as *;

.#{$prefix}-pagination {
  --#{$prefix}-pagination-active-color: var(--#{$prefix}-color-palette-gray-800);
  --#{$prefix}-pagination-inactive-color: var(--#{$prefix}-color-palette-gray-200);

  display: flex;
  align-items: center;
  gap: var(--#{$prefix}-sizing-spacing-4);
  padding: var(--#{$prefix}-sizing-spacing-2);
}

.#{$prefix}-pagination--numbered {
  justify-content: center;
  padding: 0;
  gap: normal;
}

@scope ([data-theme='dark']) to ([data-theme]) {
  .#{$prefix}-pagination {
    --#{$prefix}-pagination-active-color: var(--#{$prefix}-color-palette-gray-100);
    --#{$prefix}-pagination-inactive-color: var(--#{$prefix}-color-palette-gray-800);
  }
}

.#{$prefix}-pagination__item {
  position: relative;
  flex: none;
  box-sizing: border-box;
  inline-size: var(--#{$prefix}-sizing-spacing-5);
  block-size: var(--#{$prefix}-sizing-spacing-5);
  margin: 0;
  padding: 0;
  border: 0;
  border-radius: var(--#{$prefix}-sizing-radius-2);
  background: var(--#{$prefix}-pagination-inactive-color);
  cursor: pointer;
}
.#{$prefix}-pagination--numbered { flex-wrap: wrap; }

/* Extend the hit area vertically without changing the compact Figma geometry. */
.#{$prefix}-pagination__item::before {
  position: absolute;
  inset: calc(-1 * var(--#{$prefix}-sizing-pagination-hit)) 0;
  content: '';
}

.#{$prefix}-pagination__item[aria-current='page'] {
  inline-size: var(--#{$prefix}-sizing-size-4);
  background: var(--#{$prefix}-pagination-active-color);
}

.#{$prefix}-pagination__item:focus-visible {
  outline: var(--#{$prefix}-sizing-strokewidth-4) solid var(--#{$prefix}-pagination-active-color);
  outline-offset: var(--#{$prefix}-sizing-spacing-4);
}

.#{$prefix}-pagination__item:disabled {
  opacity: var(--#{$prefix}-opacity-disabled);
  cursor: not-allowed;
}
</style>
