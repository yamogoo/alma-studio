<script setup lang="ts">
import { dsPrefix } from '@alma-tokens/tokens/prefix'

import type { IconName } from '../../../icons'
import Button from '../button/Button.vue'
import Icon from '../../data-display/icon/Icon.vue'
import type { ButtonContract } from '../../../contracts/button'

export type IconButtonSize = 'xs' | NonNullable<ButtonContract['size']>

defineOptions({ inheritAttrs: false })
withDefaults(defineProps<Omit<ButtonContract, 'size'> & {
  size?: IconButtonSize
  name?: IconName
  label: string
}>(), { size: 'md', intent: 'action', treatment: 'transparent' })
</script>
<template>
  <Button
    v-bind="$attrs"
    :class="`${dsPrefix}-icon-button`"
    :data-icon-button-size="size"
    :intent="intent"
    :treatment="treatment"
    :prominence="prominence"
    :radius-strategy="radiusStrategy"
    :state="state"
    :size="size === 'xs' ? 'sm' : size"
    :type="type"
    :aria-label="label"
    :disabled="disabled"
    :pressed="pressed"
  >
    <slot><Icon v-if="name" :name="name" :class="`${dsPrefix}-icon-button__glyph`" /></slot>
  </Button>
</template>

<style src="./iconButton.scss" lang="scss" />
