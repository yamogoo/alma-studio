<script setup lang="ts">
import type { CompositionIntent } from '@alma-tokens/tokens/recipe-facets'
import { dsPrefix } from '@alma-tokens/tokens/prefix'
import type { Space } from '@alma-tokens/tokens/layout'
import Inline from '../inline/Inline.vue'
import Item from './Item.vue'
import { ControlOutlet } from './controlOutlet'
import { vListPosition } from './listPosition'

defineProps<{
  orientation?: 'horizontal' | 'vertical'
  divider?: boolean
  size?: 'sm' | 'md' | 'lg'
  rowRule?: 'adjacent' | 'none'
  justifyContent?: string
  arrangement?: 'separate' | 'joined'
  /** Standalone preview only. Lists derive position from visible siblings. */
  position?: 'first' | 'middle' | 'last' | 'single'
  treatment?: 'solid' | 'transparent' | 'outline'
  intent?: string
  compositionIntent?: CompositionIntent
  backgroundToken?: string
  foregroundToken?: string
  opacityToken?: string
  fillOpacity?: number
  gap?: Space
}>()
</script>

<template>
  <Item v-list-position="position" data-list-row role="listitem" :class="dsPrefix + '-list-item'"
    :intent="intent" :composition-intent="compositionIntent" :fill-opacity="fillOpacity"
    :background-token="backgroundToken" :foreground-token="foregroundToken" :opacity-token="opacityToken" :treatment="treatment" :data-orientation="orientation" :data-divider="divider" :size="size" :data-rule="rowRule"
    :data-arrangement="arrangement" :style="{ justifyContent }">
    <Inline v-if="arrangement || $slots.leading || $slots.trailing || gap !== undefined"
      :gap="gap ?? 'none'" align="stretch" data-list-inline>
      <ControlOutlet v-if="$slots.leading" side="leading"><slot name="leading" /></ControlOutlet>
      <slot />
      <ControlOutlet v-if="$slots.trailing" side="trailing"><slot name="trailing" /></ControlOutlet>
    </Inline>
    <slot v-else />
  </Item>
</template>

<style scoped lang="scss">
@use '../../../../../tokens/scss/prefix' as *;
[data-list-row][hidden] { display: none; }
[data-list-row][data-panel-treatment="transparent"] {
  border-color: transparent;
  &[data-divider="true"] { border-end-start-radius: 0; border-end-end-radius: 0; }
  &[data-divider="true"] { border-block-end-color: var(--#{$prefix}-color-separator-default-border); }
}
[data-list-row]:has(> [data-list-inline]) { padding: 0; }
[data-list-inline] > :deep(:not([data-control])) { flex: 1 1 auto; min-inline-size: 0; justify-content: center; }
[data-arrangement="joined"]:is([data-position="middle"], [data-position="last"]) {
  border-start-start-radius: 0;
  border-start-end-radius: 0;
}
[data-arrangement="joined"]:is([data-position="middle"], [data-position="first"]) {
  border-end-start-radius: 0;
  border-end-end-radius: 0;
}
[data-list-row][data-item-size][data-rule] {
  display: flex;
  box-sizing: border-box;
  border: none;
  padding: 0;
  border-radius: var(--#{$prefix}-sizing-radius-2);
  &[data-rule="adjacent"] {
    border-radius: 0;
    &:is([data-position="first"],[data-position="middle"]) {
      border-block-end: var(--#{$prefix}-sizing-archetype-separator-default-borderwidth) solid var(--_row-edge);
    }
  }
  :deep([data-control] .#{$prefix}-button) {
    min-inline-size: calc(2 * var(--#{$prefix}-sizing-archetype-control-sm-height) + var(--#{$prefix}-sizing-spacing-4));
  }
  > [data-list-inline] {
    min-block-size: var(--_item-detail-height);
  }
}
</style>
