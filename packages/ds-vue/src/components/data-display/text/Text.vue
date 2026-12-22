<script setup lang="ts">
import { ark } from '@ark-ui/vue/factory'
import { dsPrefix } from '@alma-tokens/tokens/prefix'

import { computed, type CSSProperties } from 'vue'
export type TextRole='body'|'caption'|'code'|'display'|'heading'|'label'|'subhead'|'title'
export type TextSize='sm'|'md'|'lg'
export type TextVariant=`${Exclude<TextRole,'subhead'>}-${TextSize}` | 'subhead-sm'
export type TextColor = 'primary' | 'secondary' | 'tertiary' | 'accent' | 'error' | 'success' | 'warning' | 'info' | 'inverse'
const props=withDefaults(defineProps<{as?:string;disabled?:boolean;color?:TextColor;variant?:TextVariant}>(),{as:'span',variant:'body-md'})
// Older JavaScript callers fall back to the remaining small Subhead style.
const typographyVariant=computed(()=>['subhead-lg','subhead-md'].includes(String(props.variant))?'subhead-sm':props.variant)
const style=computed<CSSProperties>(()=>Object.fromEntries(['font-family','font-size','font-weight','line-height','letter-spacing'].map(key=>[key,`var(--${dsPrefix}-typography-${typographyVariant.value}-${key.replaceAll('-', '')})`])))
</script>
<template><component :is="ark[as as keyof typeof ark]" :class="`${dsPrefix}-text`" :data-disabled="disabled" :data-color="color" :style="style"><slot/></component></template>

<style scoped lang="scss">
@use "../../../../../tokens/scss/prefix" as *;

:is(h1,h2,h3,h4,h5,h6,p).#{$prefix}-text { margin-block: 0; }
.#{$prefix}-text[data-disabled='false'][data-color='primary'] { color: var(--#{$prefix}-color-text-primary-fg); }
.#{$prefix}-text[data-disabled='false'][data-color='secondary'] { color: var(--#{$prefix}-color-text-secondary-fg); }
.#{$prefix}-text[data-disabled='false'][data-color='tertiary'] { color: var(--#{$prefix}-color-text-tertiary-fg); }
.#{$prefix}-text[data-disabled='false'][data-color='accent'] { color: var(--#{$prefix}-color-text-accent-fg); }
.#{$prefix}-text[data-disabled='false'][data-color='error'] { color: var(--#{$prefix}-color-text-error-fg); }
.#{$prefix}-text[data-disabled='false'][data-color='success'] { color: var(--#{$prefix}-color-text-success-fg); }
.#{$prefix}-text[data-disabled='false'][data-color='warning'] { color: var(--#{$prefix}-color-surface-warning-transparent-low-default-fg); }
.#{$prefix}-text[data-disabled='false'][data-color='info'] { color: var(--#{$prefix}-color-surface-info-transparent-low-default-fg); }
.#{$prefix}-text[data-disabled='false'][data-color='inverse'] { color: var(--#{$prefix}-color-text-inverse-fg); }
</style>
