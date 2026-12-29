<script setup lang="ts">
import type { CompositionIntent } from '@alma-tokens/tokens/recipe-facets'
import MaterialLayer from '../../surfaces/surface/MaterialLayer.vue'
import { useMaterial } from '../../../composables/material'
import type { MaterialValues } from '@alma-tokens/tokens/materials'
import { ark } from '@ark-ui/vue/factory'
import { dsPrefix } from '@alma-tokens/tokens/prefix'

import { useClassicPaint } from '../../../composables/cardSurface'
import { computed } from 'vue'
const props=defineProps<{ edge?: 'none' | 'fine'; compositionIntent?: CompositionIntent; material?: string; materialOverrides?: Partial<MaterialValues>; width?:number|string;inlineSize?:'fill'|'auto';divider?:boolean;padding?:string;gap?:string}>()
const width=computed(()=>typeof props.width==='number'?props.width+'px':props.width)

const paint = useClassicPaint('sidebar','layout.sidebar.default.bg','cardsurface.panel.solid.default.fg',()=>props.compositionIntent)
const surface = useMaterial('Sidebar', props)
</script>
<template><ark.aside :class="`${dsPrefix}-sidebar`" :data-divider="divider" :data-edge="edge" :data-composition-intent="compositionIntent" :style="{...paint, width, inlineSize: inlineSize === 'fill' ? '100%' : inlineSize}"><MaterialLayer v-if="surface" :surface="surface" />
    <slot name="header" />
    <div :class="`${dsPrefix}-sidebar__main`"><slot/></div><div v-if="$slots.bottom" :class="`${dsPrefix}-sidebar__bottom`"><slot name="bottom"/></div></ark.aside></template>

<style scoped lang="scss">
@use '../../../../../tokens/scss/prefix' as *;
aside[data-composition-intent].#{$prefix}-sidebar:has(> .#{$prefix}-sidebar__main > [data-sidebar-container]) {
  box-sizing: border-box;
  &[data-edge="fine"] {
    border-radius: calc(var(--#{$prefix}-sizing-radius-5) - var(--#{$prefix}-sizing-spacing-4));
    border: var(--#{$prefix}-sizing-spacing-1) solid var(--#{$prefix}-color-separator-default-border);
  }
  border-radius: var(--#{$prefix}-sizing-radius-5);
  max-inline-size: 100%;
  --#{$prefix}-material-color: var(--_sidebar-bg, var(--#{$prefix}-color-sidebar-default-bg));
  background-color: var(--#{$prefix}-material-color);
  color: var(--_sidebar-fg, var(--#{$prefix}-color-text-primary-fg));
}
</style>
