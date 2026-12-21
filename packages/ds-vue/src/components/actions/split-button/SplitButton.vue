<script setup lang="ts">
import { ark } from '@ark-ui/vue/factory'
import { dsPrefix } from '@alma-tokens/tokens/prefix'

import { computed } from 'vue'
import Button from '../button/Button.vue'
import IconButton from '../icon-button/IconButton.vue'
import Menu from '../../overlays/menu/Menu.vue'
import type { MenuItem, MenuValue } from '../../overlays/menu/menu'
import type { ButtonContract } from '../../../contracts/button'

const selectedValue = defineModel<MenuValue | null>('selectedValue', { default: null })
const props = withDefaults(defineProps<{
  label: string
  menuLabel?: string
  items: readonly MenuItem[]
  menuWidth?: string | number
  size?: ButtonContract['size']
  intent?: ButtonContract['intent']
  treatment?: ButtonContract['treatment']
  radiusStrategy?: ButtonContract['radiusStrategy']
  disabled?: boolean
}>(), { size: 'md', intent: 'action', treatment: 'solid', radiusStrategy: 'system' })
const emit = defineEmits<{ click: [event: MouseEvent]; select: [item: MenuItem] }>()
const selected = computed(() => props.items.find(item => !item.hidden && item.value === selectedValue.value))
const menuDisabled = computed(() => props.disabled || !props.items.some(item => !item.hidden && !item.disabled))

function select(item: MenuItem) {
  selectedValue.value = item.value
  emit('select', item)
}
</script>

<template>
  <ark.div :class="`${dsPrefix}-split-button`" role="group" :aria-label="label">
    <Button
      :class="`${dsPrefix}-split-button__main`"
      :size="size"
      :intent="intent"
      :treatment="treatment"
      :radius-strategy="radiusStrategy"
      :disabled="disabled || selected?.disabled"
      @click="emit('click', $event)"
    >
      <template v-if="$slots.icon" #leading-slot><slot name="icon" /></template>
      <slot>{{ selected?.label ?? label }}</slot>
    </Button>
    <Menu
      :items="items"
      :selected-value="selectedValue"
      :label="menuLabel ?? `Options for ${label}`"
      :size="size === 'xl' ? 'lg' : size"
      :menu-width="menuWidth"
      :disabled="menuDisabled"
      @select="select"
    >
      <template #trigger>
        <IconButton
          :class="`${dsPrefix}-split-button__trigger`"
          name="arrow-down"
          :label="menuLabel ?? `Options for ${label}`"
          :size="size"
          :intent="intent"
          :treatment="treatment"
          :radius-strategy="radiusStrategy"
          :disabled="menuDisabled"
        />
      </template>
      <template v-if="$slots['menu-item-leading']" #item-leading="{ item }"><slot name="menu-item-leading" :item="item" /></template>
      <template v-if="$slots['menu-item']" #item="{ item }"><slot name="menu-item" :item="item" /></template>
      <template v-if="$slots['menu-item-trailing']" #item-trailing="{ item }"><slot name="menu-item-trailing" :item="item" /></template>
    </Menu>
  </ark.div>
</template>

<style scoped lang="scss">
@use "../../../../../tokens/scss/prefix" as *;

.#{$prefix}-split-button { display: inline-flex; min-inline-size: 0; gap: var(--#{$prefix}-sizing-spacing-1); }
.#{$prefix}-split-button > .#{$prefix}-split-button__main[data-button-radius] {
  border-start-end-radius: 0;
  border-end-end-radius: 0;
  min-inline-size: 0;
}
.#{$prefix}-split-button > .#{$prefix}-split-button__trigger[data-button-radius] {
  border-start-start-radius: 0;
  border-end-start-radius: 0;
}
.#{$prefix}-split-button :focus-visible { position: relative; z-index: var(--#{$prefix}-zindex-raised); }
</style>
