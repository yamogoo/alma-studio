<script setup lang="ts">
import type { RadiusStrategy } from '../../../contracts/control'
import { computed, inject, ref, useAttrs } from 'vue'
import Input, { type InputSize } from '../input/Input.vue'
import ColorPicker from '../color-picker/ColorPicker.vue'
import { fieldLabelKey } from '../../layout/field/context'
import { inputHandle, type InputHandle } from '../../../composables/input'
import { parseColorPickerSize, type ColorPickerProps } from '../color-picker/ColorPicker'
defineOptions({ inheritAttrs: false })
const props = withDefaults(defineProps<{
  modelValue?: string; defaultValue?: string; pickerLabel?: string; variant?: 'default' | 'plain'
  disabled?: boolean; readonly?: boolean; alpha?: number; size?: InputSize; radiusStrategy?: RadiusStrategy
  pickerVariant?: ColorPickerProps['variant']; pickerView?: ColorPickerProps['pickerView']
  pickerOrientation?: ColorPickerProps['orientation']; pickerPopoverPlacement?: ColorPickerProps['popoverPlacement']
}>(), { variant: 'default', alpha: 1 })
const emit = defineEmits<{ 'update:modelValue': [value: string]; 'update:alpha': [value: number] }>()
const field = ref<InputHandle>(), local = ref(props.defaultValue ?? '#2d00c8')
const fieldLabel = inject(fieldLabelKey, undefined), attrs = useAttrs()
const value = computed(() => props.modelValue ?? local.value)
const label = computed(() => props.pickerLabel ?? String(attrs['aria-label'] ?? fieldLabel?.value ?? 'Color'))
function update(value: string) { local.value = value; emit('update:modelValue', value) }
defineExpose(inputHandle(field))
</script>
<template>
  <Input ref="field" v-bind="$attrs" :model-value="value" :size="size" :radius-strategy="radiusStrategy" :intent="variant==='plain'?'plain':'accent'" :disabled="disabled" :readonly="readonly" @update:model-value="update">
    <template #leading-slot><ColorPicker :model-value="value" :alpha="alpha" :size="parseColorPickerSize(size)" :disabled="disabled||readonly" trigger-mode="swatch" :swatch-aria-label="label" :variant="pickerVariant" :picker-view="pickerView" :orientation="pickerOrientation" :popover-placement="pickerPopoverPlacement" @update:model-value="update" @update:alpha="$emit('update:alpha',$event)" /></template>
  </Input>
</template>
