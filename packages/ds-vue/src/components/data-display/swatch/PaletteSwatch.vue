<script setup lang="ts">
import { dsPrefix } from '@alma-tokens/tokens/prefix'

import Tooltip from '../../overlays/tooltip/Tooltip.vue'
import Swatch from './Swatch.vue'
import { normalizeHex } from '../../../utils/color'

withDefaults(defineProps<{
  color: string
  name: string
  size?: 'compact' | 'grid'
  swatchSize?: number | string | null
  maxSize?: number | string | null
}>(), { size: 'compact' })

function dimension(value: number | string | null | undefined) {
  return typeof value === 'number' ? (value > 0 && Number.isFinite(value) ? `${value}px` : undefined) : value || undefined
}
</script>

<template>
  <Tooltip :text="name">
    <Swatch
      :class="`${dsPrefix}-palette-swatch`"
      :hex="normalizeHex(color) ?? color"
      :size="size === 'grid' ? 'lg' : 'md'"
      :aria-label="name"
      :style="{ width: dimension(swatchSize), maxWidth: dimension(maxSize) }"
      tabindex="0"
    />
  </Tooltip>
</template>
