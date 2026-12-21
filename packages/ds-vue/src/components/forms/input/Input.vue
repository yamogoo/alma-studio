<script setup lang="ts">
import { ark } from '@ark-ui/vue/factory'
import { Field as ArkField } from '@ark-ui/vue/field'
import { dsPrefix } from '@alma-tokens/tokens/prefix'

import { computed, onMounted, onUpdated, ref, useAttrs, type CSSProperties, type ComponentPublicInstance } from 'vue'
import type { RadiusStrategy } from '../../../contracts/control'
import IconButton from '../../actions/icon-button/IconButton.vue'

import { useAlmaTheme } from '../../../composables/useAlmaTheme'
import type { InputSize, InputTreatment, Visual } from '../../../contracts/visual'
export type { InputSize, InputTreatment } from '../../../contracts/visual'

defineOptions({ inheritAttrs: false })
const props = withDefaults(
  defineProps<{
    modelValue?: string | number
    defaultValue?: string | number
    type?: string
    /** Render the same control surface as a native button for activation. */
    as?: 'input' | 'button'
    size?: InputSize
    radiusStrategy?: RadiusStrategy
    intent?: Visual['Input']['intent']
    treatment?: InputTreatment
    disabled?: boolean
    readonly?: boolean
    invalid?: boolean
    success?: boolean
    incrementLabel?: string
    decrementLabel?: string
  }>(),
  {
    modelValue: undefined,
    defaultValue: undefined,
    type: 'text',
    as: 'input',
    disabled: false,
    readonly: false,
    incrementLabel: 'Increase value',
    decrementLabel: 'Decrease value',
  },
)
const { components } = useAlmaTheme()
const emit = defineEmits<{ 'update:modelValue': [value: string] }>()
defineSlots<{
  /** Content before the native input, such as a prefix or icon. */
  'leading-slot'?(): unknown
  /** Content after the native input, such as a suffix or action. */
  'trailing-slot'?(): unknown
}>()
const surface = ref<ComponentPublicInstance>()
const input = ref<HTMLInputElement>(),
  local = ref(props.defaultValue ?? '')
const incrementBlocked = ref(false)
const decrementBlocked = ref(false)
const attrs = useAttrs()
const value = computed(() => props.modelValue ?? local.value)
const invalid = computed(
  () => props.invalid || attrs['aria-invalid'] === true || attrs['aria-invalid'] === 'true',
)
function update(event: Event) {
  local.value = (event.target as HTMLInputElement).value
  updateStepButtons()
  emit('update:modelValue', String(local.value))
}

function stepUnrestricted(field: HTMLInputElement, direction: 1 | -1) {
  const lower = field.min.trim() && Number.isFinite(Number(field.min)) ? Number(field.min) : -Infinity
  const upper = field.max.trim() && Number.isFinite(Number(field.max)) ? Number(field.max) : Infinity
  if (lower > upper) return

  const current = field.valueAsNumber
  const next = Math.min(upper, Math.max(lower, (Number.isNaN(current) ? 0 : current) + direction))
  if (Number.isFinite(next) && (Number.isNaN(current) || (next - current) * direction > 0)) {
    field.valueAsNumber = next
  }
}

function applyStep(field: HTMLInputElement, direction: 1 | -1) {
  // Native stepUp/stepDown throw for step="any".
  if (field.step.toLowerCase() === 'any') stepUnrestricted(field, direction)
  else if (direction === 1) field.stepUp()
  else field.stepDown()
}

function updateStepButtons() {
  const field = input.value
  if (field?.type !== 'number') return

  // Probe native stepping with the current attributes and value, without editing the field.
  const probe = field.cloneNode(false) as HTMLInputElement
  const current = field.value
  probe.value = current
  applyStep(probe, 1)
  incrementBlocked.value = probe.value === current
  probe.value = current
  applyStep(probe, -1)
  decrementBlocked.value = probe.value === current
}

onMounted(updateStepButtons)
onUpdated(updateStepButtons)

function stepNumber(direction: 1 | -1) {
  const field = input.value
  if (!field || field.type !== 'number' || field.readOnly || field.matches(':disabled')) return
  const previous = field.value
  applyStep(field, direction)
  if (field.value === previous) return
  field.dispatchEvent(new Event('input', { bubbles: true, composed: true }))
  field.dispatchEvent(new Event('change', { bubbles: true }))
}

function controlElement(): HTMLElement | undefined {
  return input.value ?? (surface.value?.$el as HTMLElement | undefined)
}

function controlAttrs() {
  return Object.fromEntries(Object.entries(attrs).filter(([key]) =>
    key !== 'class' && key !== 'style' && (props.as !== 'button' || key !== 'placeholder'),
  ))
}

defineExpose({
  input,
  focus: () => controlElement()?.focus(),
  blur: () => controlElement()?.blur(),
  select: () => input.value?.select(),
})
</script>
<template>
  <component
    :is="as === 'button' ? ark.button : ark.div"
    ref="surface"
    v-bind="as === 'button' ? controlAttrs() : {}"
    :type="as === 'button' ? 'button' : undefined"
    :disabled="as === 'button' ? disabled : undefined"
    :class="[`${dsPrefix}-input`, $attrs.class]"

    :style="$attrs.style as CSSProperties"
    :data-size="size ?? components.Input.size"
    :data-radius-strategy="radiusStrategy"
    :data-type="type"
    :data-intent="intent ?? components.Input.intent"
    :data-treatment="treatment ?? components.Input.treatment"
    :data-filled="String(value).length > 0"
    :data-invalid="!!invalid"
    :data-success="!!success"
  >
    <span v-if="$slots['leading-slot']" :class="`${dsPrefix}-input__leading-slot`"><slot name="leading-slot" /></span>
    <span v-if="as === 'button'" :class="`${dsPrefix}-input__trigger-label`">{{ String(value).length ? value : $attrs.placeholder }}</span>
    <ArkField.Input v-else as-child :model-value="value">
      <input
      ref="input"
      v-bind="controlAttrs()"
      :type="type"
      :disabled="disabled"
      :readonly="readonly"
      :value="value"
      :aria-invalid="invalid || undefined"
      @input="update"
      @blur="updateStepButtons"
      />
    </ArkField.Input>
    <span v-if="as !== 'button' && type === 'number'" :class="`${dsPrefix}-input__number-stepper`">
      <IconButton
        name="arrow-up"
        :label="incrementLabel"
        size="xs"
        intent="action"
        radius-strategy="full"
        :disabled="disabled || readonly || incrementBlocked"
        @click="stepNumber(1)"
      />
      <IconButton
        name="arrow-down-bold"
        :label="decrementLabel"
        size="xs"
        intent="action"
        radius-strategy="full"
        :disabled="disabled || readonly || decrementBlocked"
        @click="stepNumber(-1)"
      />
    </span>
    <span v-if="$slots['trailing-slot']" :class="`${dsPrefix}-input__trailing-slot`"><slot name="trailing-slot" /></span>
  </component>
</template>
<style src="./input.scss" lang="scss" />
