<script setup lang="ts">
import { ark } from '@ark-ui/vue/factory'
import { useSlider } from '@ark-ui/vue/slider'
import { dsPrefix } from '@alma-tokens/tokens/prefix'

import { computed, type CSSProperties } from 'vue'
import type { RadiusStrategy } from '../../../contracts/control'
defineOptions({ inheritAttrs: false })
const props = withDefaults(defineProps<{ modelValue: number; disabled?: boolean; label: string; trackStyle?: CSSProperties; radiusStrategy?: RadiusStrategy }>(), { disabled: false })
const emit = defineEmits<{ 'update:modelValue': [value: number]; changeEnd: [] }>()
const slider = useSlider(computed(() => ({
  value: [props.modelValue],
  min: 0,
  max: 1,
  step: 0.001,
  disabled: props.disabled,
  onValueChange: ({ value }) => emit('update:modelValue', value[0]),
})))
const rootProps = computed(() => {
  const { style, ...root } = slider.value.getRootProps()
  return root
})
</script>
<template>
  <ark.label v-bind="rootProps" :class="`${dsPrefix}-color-picker__slider`"><span>{{ label }}</span><ark.input v-bind="$attrs" type="range" :data-radius-strategy="radiusStrategy" :aria-label="label" :disabled="disabled" :min="0" :max="1" :step="0.001" :value="slider.value[0]" :style="trackStyle" @input="slider.setThumbValue(0, ($event.target as HTMLInputElement).valueAsNumber)" @change="$emit('changeEnd')" /></ark.label>
</template>
