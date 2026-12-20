<script setup lang="ts">
import { ark } from '@ark-ui/vue/factory'
import { dsPrefix } from '@alma-tokens/tokens/prefix'

import { buttonAttributes, buttonClasses, type ButtonContract } from '../../../contracts/button'
const props = withDefaults(defineProps<ButtonContract>(), {
  variant: 'solid',
  size: 'lg',
  type: 'button',
  pressed: undefined,
})
defineSlots<{
  /** Button label. For icon-only buttons, also supply an accessible name. */
  default?(): unknown
  /** Optional content before the label, such as an icon or text. */
  'leading-slot'?(): unknown
  /** Optional content after the label, such as an icon or text. */
  'trailing-slot'?(): unknown
}>()
</script>
<template>
  <ark.button :type="type" :class="buttonClasses(props)" v-bind="buttonAttributes(props)">
    <span v-if="$slots['leading-slot']" :class="`${dsPrefix}-button__slot`" data-slot="leading"
      ><slot name="leading-slot"
    /></span>
    <span v-if="$slots.default" :class="`${dsPrefix}-button__label`"><slot /></span>
    <span v-if="$slots['trailing-slot']" :class="`${dsPrefix}-button__slot`" data-slot="trailing"
      ><slot name="trailing-slot"
    /></span>
  </ark.button>
</template>

<style src="./button.scss" lang="scss" />