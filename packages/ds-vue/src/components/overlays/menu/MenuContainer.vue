<script setup lang="ts">
import type { Bounds } from '@alma-tokens/tokens/layout'
import Container from '../../layout/layout/Container.vue'
import type { LayoutOptions } from '../../layout/layout/useLayout'

const { nested, ...bounds } = defineProps<Bounds & LayoutOptions & { nested?: boolean }>()
</script>

<template>
  <Container v-bind="bounds" data-menu-container :data-nested="nested || undefined"><slot /></Container>
</template>

<style scoped lang="scss">
@use '../../../../../tokens/scss/prefix' as *;
/* Percentages refer to this branch's available width, independent of depth. */
[data-menu-container][data-nested] {
  --_menu-inset: var(--#{$prefix}-sizing-spacing-7);
  --_menu-floor: calc(14 * var(--_menu-inset));
  --_indent: clamp(var(--#{$prefix}-sizing-spacing-0), 100% - var(--_menu-floor),
    var(--_menu-inset) + var(--#{$prefix}-sizing-spacing-6));
  margin-inline-start: var(--_indent);
  max-inline-size: calc(100% - var(--_indent));
}
</style>
