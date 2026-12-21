<script setup lang="ts">
import { dsPrefix } from '@alma-tokens/tokens/prefix'
import { ark } from '@ark-ui/vue/factory'
import { useAlmaTheme } from '../../../composables/useAlmaTheme'
import type { Visual } from '../../../contracts/visual'

defineProps<{
  /** Arrange children in a column or a row. */
  orientation?: Visual['Group']['orientation']
  /** Space between adjacent children, using the View gap scale. */
  gap?: Visual['Group']['gap']
  /** Fill the available width or fit the content. */
  widthStrategy?: Visual['Group']['widthStrategy']
}>()
defineSlots<{
  /** Items to lay out in source order. */
  default?(): unknown
}>()
const { components } = useAlmaTheme()
</script>

<template>
  <ark.div
    :class="`${dsPrefix}-group`"
    :data-orientation="orientation ?? components.Group.orientation"
    :data-gap="gap ?? components.Group.gap"
    :data-width-strategy="widthStrategy ?? components.Group.widthStrategy"
  >
    <slot />
  </ark.div>
</template>

<style scoped lang="scss">
@use "../../../../../tokens/scss/prefix" as *;

.#{$prefix}-group {
  display: flex;
  min-inline-size: 0;

  &[data-orientation='vertical'] { flex-direction: column; }
  &[data-orientation='horizontal'] { flex-direction: row; }
  &[data-width-strategy='fill'] { inline-size: 100%; }
  &[data-width-strategy='auto'] { inline-size: fit-content; }

  @each $gap in none, sm, md, lg {
    &[data-gap='#{$gap}'] { gap: var(--#{$prefix}-sizing-archetype-view-#{$gap}-gap); }
  }
}
</style>
