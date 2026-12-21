<script setup lang="ts">
import type { RadiusStrategy } from '../../../contracts/control'
import { ark } from '@ark-ui/vue/factory'
import { dsPrefix } from '@alma-tokens/tokens/prefix'

import Icon from '../../data-display/icon/Icon.vue'

withDefaults(defineProps<{
  label?: string
  /** Render inside an Ark item that supplies the role, keyboard handling and selection. */
  as?: 'button' | 'div'
  active?: boolean
  /** Shows the selection indicator. */
  selected?: boolean
  disabled?: boolean
  radiusStrategy?: RadiusStrategy
  metaLabel?: string
}>(), { as: 'button', selected: undefined })

defineSlots<{
  leading?(): unknown
  default?(): unknown
  trailing?(): unknown
}>()
</script>

<template>
  <component
    :is="ark[as as keyof typeof ark]"
    :class="`${dsPrefix}-menu-item`"
    :type="as === 'button' ? 'button' : undefined"
    :disabled="as === 'button' ? disabled : undefined"
    :aria-pressed="as === 'button' ? selected : undefined"
    :data-active="active || undefined"
    :data-radius-strategy="radiusStrategy"
    :data-intent="active || selected ? 'accent' : 'action'"
  >
    <span v-if="$slots.leading" :class="`${dsPrefix}-menu-item__leading`"><slot name="leading" /></span>
    <span :class="`${dsPrefix}-menu-item__label`"><slot>{{ label }}</slot></span>
    <span v-if="metaLabel" :class="`${dsPrefix}-menu-item__meta`">{{ metaLabel }}</span>
    <span v-if="$slots.trailing || selected" :class="`${dsPrefix}-menu-item__trailing`"><slot name="trailing"><Icon v-if="selected" name="check" /></slot></span>
  </component>
</template>

<style scoped lang="scss">
@use "../../../../../tokens/scss/prefix" as *;
@use "../../../styles/controlRadius" as radius;

.#{$prefix}-menu-item {
  display: flex;
  align-items: center;
  gap: var(--#{$prefix}-sizing-spacing-6);
  inline-size: 100%;
  min-block-size: var(--#{$prefix}-sizing-archetype-control-md-height);
  padding-inline: var(--#{$prefix}-sizing-archetype-control-md-paddinginline);
  padding-block: 0;
  border: 0;
  @include radius.control(var(--#{$prefix}-menu-item-radius, var(--#{$prefix}-sizing-archetype-control-lg-radius)), var(--#{$prefix}-sizing-archetype-control-md-height), var(--#{$prefix}-sizing-archetype-control-md-paddinginline));
  &[data-radius-strategy="full"] { --#{$prefix}-control-radius-base: var(--#{$prefix}-sizing-radius-full); }
  background: transparent;
  color: var(--#{$prefix}-color-text-primary-fg);
  font: var(--#{$prefix}-typography-body-md-fontweight) var(--#{$prefix}-typography-label-md-fontsize) /
    var(--#{$prefix}-typography-label-md-lineheight) var(--#{$prefix}-typography-label-md-fontfamily);
  letter-spacing: var(--#{$prefix}-typography-label-md-letterspacing);
  text-align: start;
  cursor: pointer;
}

.#{$prefix}-menu-item[data-intent='accent']:not(:disabled, [data-disabled]) {
  background: var(--#{$prefix}-color-control-secondary-bg);
  color: var(--#{$prefix}-color-text-primary-fg);
}

.#{$prefix}-menu-item[data-intent='action']:not(:disabled, [data-disabled]):hover {
  background: var(--#{$prefix}-color-control-secondary-bg);
}

.#{$prefix}-menu-item:is(:disabled, [data-disabled]) {
  color: var(--#{$prefix}-color-text-disabled-fg);
  cursor: not-allowed;
}

.#{$prefix}-menu-item__leading,
.#{$prefix}-menu-item__trailing {
  @include radius.context();
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: inherit;
}

.#{$prefix}-menu-item__label {
  @include radius.context();
  flex: 1;
  min-inline-size: 0;
  overflow-wrap: anywhere;
}

.#{$prefix}-menu-item__trailing:empty { display: none; }

.#{$prefix}-menu-item__meta {
  color: var(--#{$prefix}-color-text-secondary-fg);
  font-size: var(--#{$prefix}-typography-caption-md-fontsize);
  white-space: nowrap;
}

.#{$prefix}-menu-item[data-intent='accent'] .#{$prefix}-menu-item__meta {
  color: inherit;
}
</style>
