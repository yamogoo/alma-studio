<script setup lang="ts">
import { ark } from '@ark-ui/vue/factory'
import { dsPrefix } from '@alma-tokens/tokens/prefix'
import Swatch from '../swatch/Swatch.vue'
import Text from '../text/Text.vue'

export interface PaletteItem {
  id: string
  name: string
  color: string
  label?: string
  foreground?: string
  state?: string
  locked?: boolean
}
withDefaults(defineProps<{
  items: PaletteItem[]
  layout?: 'compact' | 'plain' | 'grid' | 'scale'
  swatchSize?: number | string
  swatchMaxSize?: number | string
}>(), { layout: 'compact', swatchSize: 24 })
defineEmits<{ select: [item: PaletteItem] }>()
const cssSize = (value?: number | string) => typeof value === 'number' ? value + 'px' : value
</script>

<template>
  <ark.div :class="`${dsPrefix}-palette`" :data-layout="layout"
    :style="{ [`--${dsPrefix}-palette-swatch-size`]: cssSize(swatchSize), [`--${dsPrefix}-palette-swatch-max`]: cssSize(swatchMaxSize) }">
    <button v-for="item in items" :key="item.id" :class="`${dsPrefix}-palette__item`" type="button"
      :aria-label="'Select color ' + (layout === 'scale' ? item.name : item.label ?? item.name)"
      :title="layout === 'scale' ? `${item.name} · ${item.color}` : undefined"
      :data-state="item.state" :style="layout === 'scale' ? { backgroundColor: item.color, color: item.foreground } : undefined"
      @click="$emit('select', item)">
      <Text v-if="layout === 'scale'" variant="code-sm">{{ item.label ?? item.name.split('/').at(-1) }}</Text>
      <template v-else>
        <Swatch :hex="item.color" />
        <span v-if="layout === 'grid'">{{ item.label ?? item.name.split('/').at(-1) }}</span>
      </template>
      <slot name="control" :token="item" />
    </button>
  </ark.div>
</template>
