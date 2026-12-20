<script setup lang="ts">
import { ark } from '@ark-ui/vue/factory'
import { dsPrefix } from '@alma-tokens/tokens/prefix'

import { computed } from 'vue'
import { layoutSpacing, type LayoutSpacing } from './layoutSpacing'

const props = withDefaults(defineProps<{
  top?: LayoutSpacing | boolean
  bottom?: LayoutSpacing | boolean
  left?: LayoutSpacing | boolean
  right?: LayoutSpacing | boolean
  vertical?: LayoutSpacing | boolean
  horizontal?: LayoutSpacing | boolean
}>(), {
  top: undefined,
  bottom: undefined,
  left: undefined,
  right: undefined,
  vertical: undefined,
  horizontal: undefined,
})
const style = computed(() => ({
  paddingBlockStart: layoutSpacing(props.top ?? props.vertical),
  paddingBlockEnd: layoutSpacing(props.bottom ?? props.vertical),
  paddingInlineStart: layoutSpacing(props.left ?? props.horizontal),
  paddingInlineEnd: layoutSpacing(props.right ?? props.horizontal),
}))
</script>

<template><ark.div :class="`${dsPrefix}-inset`" :style="style"><slot /></ark.div></template>
