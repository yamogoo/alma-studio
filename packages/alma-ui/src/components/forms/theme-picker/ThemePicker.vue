<script setup lang="ts">
import { computed } from 'vue'
import type { ThemeMode } from '../../../composables/useTheme'
import type { SegmentedControlOptions } from '../../../contracts/control'
import SegmentedControl from '../segmented-control/SegmentedControl.vue'

const model = defineModel<ThemeMode>({ required: true })
const props = withDefaults(
  defineProps<SegmentedControlOptions & {
    label?: string
    isSystemMode?: boolean
    systemLabel?: string
  }>(),
  { label: 'Interface theme', size: 'md', isSystemMode: true, systemLabel: 'System' },
)

const items = computed(() => {
  const modes: { value: ThemeMode; label: string }[] = [
    { value: 'light', label: 'Light' },
    { value: 'dark', label: 'Dark' },
  ]
  if (props.isSystemMode) modes.push({ value: 'system', label: props.systemLabel })
  return modes
})

function selectMode(value: string) {
  const mode = items.value.find(item => item.value === value)
  if (mode) model.value = mode.value
}
</script>

<template>
  <SegmentedControl
    :model-value="model"
    :items="items"
    :label="label"
    :size="size"
    :intent="intent"
    :orientation="orientation"
    :width-strategy="widthStrategy"
    :radius-strategy="radiusStrategy"
    :disabled="disabled"
    :name="name"
    @update:model-value="selectMode"
  />
</template>
