<script setup lang="ts">
import { dsPrefix } from '@alma-tokens/tokens/prefix'

import { computed, inject } from 'vue'
import { Tabs } from '@ark-ui/vue/tabs'
import { tabSizeKey, type TabSize } from './context'

const props = defineProps<{
  value: string
  size?: TabSize
  disabled?: boolean
  panelId?: string
  /** Freeze a Figma visual state for previews; omit for native hover. */
  state?: 'default' | 'hover'
}>()
const groupSize = inject(tabSizeKey, undefined)
const resolvedSize = computed(() => props.size ?? groupSize?.value ?? 'md')
defineSlots<{
  default?(): unknown
  /** Content before the tab label. */
  'leading-slot'?(): unknown
  /** Content after the tab label. */
  'trailing-slot'?(): unknown
}>()
</script>

<template>
  <Tabs.Trigger
    :value="value"
    :disabled="disabled"
    :aria-controls="panelId"
    :data-tab-state="state"
    :class="[`${dsPrefix}-tab`, `${dsPrefix}-tabs__trigger`, `${dsPrefix}-tab--${resolvedSize}`]"
  >
    <span v-if="$slots['leading-slot']" :class="`${dsPrefix}-tab__slot`" data-slot="leading">
      <slot name="leading-slot" />
    </span>
    <span :class="`${dsPrefix}-tab__label`"><slot /></span>
    <span v-if="$slots['trailing-slot']" :class="`${dsPrefix}-tab__slot`" data-slot="trailing">
      <slot name="trailing-slot" />
    </span>
  </Tabs.Trigger>
</template>
