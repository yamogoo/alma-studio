<script setup lang="ts">
import { Combobox } from '@ark-ui/vue/combobox'
import { dsPrefix } from '@alma-tokens/tokens/prefix'
import Icon from '../../data-display/icon/Icon.vue'
import MenuItem from '../../overlays/menu/MenuItem.vue'
import type { SelectOption } from './Select.vue'

defineProps<{ item: SelectOption; selected: boolean }>()
</script>

<template>
  <Combobox.Item :item="item" as-child>
    <MenuItem as="div" :class="`${dsPrefix}-select__item`" :selected="selected">
      <template v-if="$slots.leading" #leading><slot name="leading" /></template>
      <Combobox.ItemText>{{ item.label }}</Combobox.ItemText>
      <template v-if="$slots.trailing || selected" #trailing>
        <slot name="trailing" />
        <Combobox.ItemIndicator v-if="selected" :class="`${dsPrefix}-select__indicator`"><Icon name="check" /></Combobox.ItemIndicator>
      </template>
    </MenuItem>
  </Combobox.Item>
</template>
