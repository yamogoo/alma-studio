<script setup lang="ts">
import { inject } from 'vue'
import { controlSide } from './controlOutlet'
import type { Bounds, Space } from '@alma-tokens/tokens/layout'
import Inline from '../inline/Inline.vue'
import ItemControlContainer from './ItemControlContainer.vue'

const role = inject(controlSide, undefined)
const { side = 'trailing', separated, gap = 'sm', ...bounds } = defineProps<Bounds & {
  side?: 'leading' | 'trailing'
  separated?: boolean
  gap?: Space
}>()
</script>

<template>
  <ItemControlContainer v-bind="bounds" :data-control="role ?? side" :data-separated="separated">
    <Inline :gap="gap"><slot /></Inline>
  </ItemControlContainer>
</template>

<style scoped lang="scss">
@use '../../../../../tokens/scss/prefix' as *;
[data-control] {
  flex: none;
  &[data-separated="true"] {
    --rule: var(--#{$prefix}-sizing-archetype-separator-default-borderwidth) solid var(--_row-edge, var(--#{$prefix}-color-separator-default-border));
    &[data-control="leading"] { border-inline-end: var(--rule); }
    &[data-control="trailing"] { border-inline-start: var(--rule); }
  }
}
</style>
