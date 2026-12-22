<script setup lang="ts">
import { computed } from 'vue'
import { dsPrefix } from '@alma-tokens/tokens/prefix'
import { useAlmaTheme } from '../../../composables/useAlmaTheme'
import type { Visual } from '../../../contracts/visual'
import IconButton from '../../actions/icon-button/IconButton.vue'

export type InputStepperAxes = Partial<Visual['InputStepper']>
type Parent = { [K in keyof InputStepperAxes]: Exclude<InputStepperAxes[K], 'inherit' | 'xs'> }
const props = withDefaults(defineProps<{
  /** Resolved control axes for values set to inherit. */
  parent?: Parent
  size?: Visual['InputStepper']['size']
  intent?: Visual['InputStepper']['intent']
  treatment?: Visual['InputStepper']['treatment']
  prominence?: Visual['InputStepper']['prominence']
  radiusStrategy?: Visual['InputStepper']['radiusStrategy']
  disabled?: boolean
  incrementDisabled?: boolean
  decrementDisabled?: boolean
  incrementLabel?: string
  decrementLabel?: string
}>(), { incrementLabel: 'Increase value', decrementLabel: 'Decrease value' })
const emit = defineEmits<{ step: [direction: 1 | -1] }>()
const { components } = useAlmaTheme()
const visual = computed(() => {
  const { InputStepper: defaults, Input: input } = components.value
  const size = props.size ?? defaults.size
  const intent = props.intent ?? defaults.intent
  const treatment = props.treatment ?? defaults.treatment
  const prominence = props.prominence ?? defaults.prominence
  const radiusStrategy = props.radiusStrategy ?? defaults.radiusStrategy
  return {
    size: size === 'inherit' ? props.parent?.size ?? input.size : size,
    intent: intent === 'inherit' ? props.parent?.intent ?? (input.intent === 'accent' ? 'accent' : 'neutral') : intent,
    treatment: treatment === 'inherit' ? props.parent?.treatment ?? input.treatment : treatment,
    prominence: prominence === 'inherit' ? props.parent?.prominence ?? input.prominence : prominence,
    radiusStrategy: radiusStrategy === 'inherit' ? props.parent?.radiusStrategy ?? 'system' : radiusStrategy,
  } as const
})
</script>

<template>
  <span :class="`${dsPrefix}-input-stepper`" :data-size="visual.size">
    <IconButton
      v-for="direction in [1, -1] as const"
      :key="direction"
      :class="`${dsPrefix}-input-stepper__button`"
      size="xs"
      :intent="visual.intent"
      :treatment="visual.treatment"
      :prominence="visual.prominence"
      :radius-strategy="visual.radiusStrategy"
      :name="direction === 1 ? 'arrow-up' : 'arrow-down-bold'"
      :label="direction === 1 ? incrementLabel : decrementLabel"
      :disabled="disabled || (direction === 1 ? incrementDisabled : decrementDisabled)"
      @click="emit('step', direction)"
    />
  </span>
</template>

<style src="./inputStepper.scss" lang="scss" />
