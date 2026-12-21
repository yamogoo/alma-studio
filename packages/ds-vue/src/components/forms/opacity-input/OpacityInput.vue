<script setup lang="ts">
import type { RadiusStrategy } from '../../../contracts/control'
import NumberInput from '../number-input/NumberInput.vue'
import type { InputSize } from '../input/Input.vue'
import { normalizeAlpha } from '../../../utils/color'

const alpha = defineModel<number>({ required: true })
withDefaults(defineProps<{ label?: string; size?: InputSize; radiusStrategy?: RadiusStrategy }>(), { label: 'Opacity percent' })

function update(value: number | '') {
  if (value !== '') alpha.value = normalizeAlpha(value / 100)
}

function restoreEmpty(event: FocusEvent) {
  const input = event.target as HTMLInputElement
  if (input.value === '') input.value = String(Math.round(normalizeAlpha(alpha.value) * 100))
}
</script>

<template>
  <NumberInput
    :model-value="Math.round(normalizeAlpha(alpha) * 100)"
    :size="size"
    :radius-strategy="radiusStrategy"
    :aria-label="label"
    :min="0"
    :max="100"
    @update:model-value="update"
    @blur="restoreEmpty"
  />
</template>
