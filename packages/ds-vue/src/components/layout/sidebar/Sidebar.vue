<script setup lang="ts">
import type { CompositionIntent } from '@alma-tokens/tokens/recipe-facets'
import MaterialLayer from '../../surfaces/surface/MaterialLayer.vue'
import { useMaterial } from '../../../composables/material'
import type { MaterialValues } from '@alma-tokens/tokens/materials'
import { ark } from '@ark-ui/vue/factory'
import { dsPrefix } from '@alma-tokens/tokens/prefix'

import { computed } from 'vue'
const props=defineProps<{ compositionIntent?: CompositionIntent; material?: string; materialOverrides?: Partial<MaterialValues>; width?:number|string;inlineSize?:'fill'|'auto';divider?:boolean;padding?:string;gap?:string}>()
const width=computed(()=>typeof props.width==='number'?props.width+'px':props.width)

const surface = useMaterial('Sidebar', props)
</script>
<template><ark.aside :class="`${dsPrefix}-sidebar`" :data-divider="divider" :data-composition-intent="compositionIntent" :style="{width, inlineSize: inlineSize === 'fill' ? '100%' : inlineSize}"><MaterialLayer v-if="surface" :surface="surface" />
    <slot name="header" />
    <div :class="`${dsPrefix}-sidebar__main`"><slot/></div><div v-if="$slots.bottom" :class="`${dsPrefix}-sidebar__bottom`"><slot name="bottom"/></div></ark.aside></template>

<style scoped lang="scss">
@use '../../../../../tokens/scss/prefix' as *;
aside[data-composition-intent].#{$prefix}-sidebar:has(> .#{$prefix}-sidebar__main > [data-sidebar-container]) {
  box-sizing: border-box;
  border-radius: var(--#{$prefix}-sizing-radius-5);
  max-inline-size: 100%;
  --#{$prefix}-material-color: var(--#{$prefix}-color-layout-sidebar-default-bg, var(--#{$prefix}-color-sidebar-default-bg));
  background-color: var(--#{$prefix}-material-color);
  color: var(--#{$prefix}-color-cardsurface-panel-solid-default-fg, var(--#{$prefix}-color-text-primary-fg));
  &[data-composition-intent="inverse"] {
    color: var(--#{$prefix}-recipe-inverse-color-cardsurface-panel-solid-default-fg, var(--#{$prefix}-color-text-primary-fg));
    --#{$prefix}-material-color: var(--#{$prefix}-recipe-inverse-color-layout-sidebar-default-bg, var(--#{$prefix}-color-sidebar-default-bg));
    background-color: var(--#{$prefix}-material-color);
  }
}
</style>
