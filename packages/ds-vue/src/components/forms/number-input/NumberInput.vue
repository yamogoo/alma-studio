<script setup lang="ts">
import type { RadiusStrategy } from '../../../contracts/control'
import { computed, ref } from 'vue'
import { useNumberInput } from '@ark-ui/vue/number-input'
import type { InputStepperAxes } from '../input-stepper/InputStepper.vue'
import Input, { type InputSize } from '../input/Input.vue'
import { inputHandle, type InputHandle } from '../../../composables/input'
defineOptions({ inheritAttrs: false })
const props = defineProps<{ modelValue?: number | ''; defaultValue?: number | ''; size?: InputSize; radiusStrategy?: RadiusStrategy; stepper?: InputStepperAxes }>()
const emit = defineEmits<{ 'update:modelValue': [value: number | ''] }>()
const field = ref<InputHandle>()
const local = ref(props.defaultValue ?? '')
const value = computed(() => props.modelValue ?? local.value)
const number = useNumberInput(computed(() => ({
  value: String(value.value),
  allowOverflow: true,
  clampValueOnBlur: false,
  onValueChange: ({ value, valueAsNumber }) => {
    const next = value === '' || !Number.isFinite(valueAsNumber) ? '' : valueAsNumber
    local.value = next
    emit('update:modelValue', next)
  },
})))
function update(value: string) {
  if (value === '') number.value.clearValue()
  else number.value.setValue(Number(value))
}
const inputProps = computed(() => {
  // Ark's text-field cursor manager uses setSelectionRange, which native
  // number inputs cannot support. Native Input owns the DOM and validity;
  // the Ark machine owns the numeric model.
  const props = number.value.getInputProps() as Record<string, unknown>
  return { 'data-scope': props['data-scope'], 'data-part': props['data-part'] }
})
defineExpose(inputHandle(field))
</script>
<template>
  <Input
    ref="field"
    v-bind="{ ...inputProps, ...$attrs }"
    type="number"
    :stepper="stepper"
    :model-value="value"
    :default-value="defaultValue"
    :size="size"
    :radius-strategy="radiusStrategy"
    @update:model-value="update"
  >
    <template v-if="$slots['leading-slot']" #leading-slot><slot name="leading-slot" /></template>
    <template v-if="$slots['trailing-slot']" #trailing-slot><slot name="trailing-slot" /></template>
  </Input>
</template>
