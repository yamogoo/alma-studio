<script setup lang="ts">
import { ark } from '@ark-ui/vue/factory'
import { useSlider } from '@ark-ui/vue/slider'
import { dsPrefix } from '@alma-tokens/tokens/prefix'

import {computed,inject} from 'vue'
import type { RadiusStrategy } from '../../../contracts/control'
import {fieldLabelKey} from '../../layout/field/context'
const model=defineModel<number>({default:0})
const props=withDefaults(defineProps<{min?:number;max?:number;step?:number;label?:string;disabled?:boolean;radiusStrategy?:RadiusStrategy}>(),{min:0,max:100,step:1})
const progress = computed(() => props.max > props.min ? Math.max(0, Math.min(100, (model.value - props.min) / (props.max - props.min) * 100)) : 0)
const fieldLabel=inject(fieldLabelKey,undefined),label=computed(()=>props.label??fieldLabel?.value??'Value')
const slider = useSlider(computed(() => ({
  value: [model.value],
  min: props.min,
  max: props.max,
  step: props.step,
  disabled: props.disabled,
  onValueChange: ({ value }) => { model.value = value[0] },
})))
const rootProps = computed(() => {
  const { style, ...root } = slider.value.getRootProps()
  return root
})
</script>
<template><ark.input v-bind="rootProps" :class="`${dsPrefix}-slider`" :data-radius-strategy="radiusStrategy" :style="{ [`--_${dsPrefix}-slider-progress`]: progress + '%', [`--${dsPrefix}-slider-progress`]: progress + '%' }" type="range" :value="slider.value[0]" @input="slider.setThumbValue(0, ($event.target as HTMLInputElement).valueAsNumber)" :min="min" :max="max" :step="step" :aria-label="label" :disabled="disabled"/></template>


<style lang="scss">
@use "../../../styles/backgroundEffects" as effects;
@use "../../../../../tokens/scss/prefix" as *;
@use "../../../styles/controlRadius" as radius;

.#{$prefix}-slider {
  --#{$prefix}-slider-track-size: var(--#{$prefix}-sizing-spacing-4);
  --#{$prefix}-slider-thumb-size: var(--#{$prefix}-sizing-size-3);
  @include radius.control(var(--#{$prefix}-sizing-radius-full), var(--#{$prefix}-slider-thumb-size));
  appearance: none;
  color: var(--#{$prefix}-color-text-primary-fg);
  height: var(--#{$prefix}-slider-thumb-size);
  background: transparent;
  margin: 0;
  cursor: pointer;
  &:disabled { cursor: not-allowed; }
  &::-webkit-slider-runnable-track {
    height: var(--#{$prefix}-slider-track-size);
    border-radius: var(--#{$prefix}-control-radius);
    background-color: var(--#{$prefix}-color-track-bg);
    background-image: linear-gradient(to right, var(--#{$prefix}-color-control-primary-bg) var(--#{$prefix}-slider-progress), transparent var(--#{$prefix}-slider-progress)), var(--#{$prefix}-effect-background-track-image, none);
    background-size: auto, var(--#{$prefix}-effect-background-track-size, auto);
    background-repeat: no-repeat, var(--#{$prefix}-effect-background-track-repeat, no-repeat);
    background-position: center;
  }
  &::-moz-range-track {
    height: var(--#{$prefix}-slider-track-size);
    border-radius: var(--#{$prefix}-control-radius);
    background-color: var(--#{$prefix}-color-track-bg);
    @include effects.layers(track);
  }
  &::-moz-range-progress {
    height: var(--#{$prefix}-slider-track-size);
    border-radius: var(--#{$prefix}-control-radius);
    background: var(--#{$prefix}-color-control-primary-bg);
  }
  &::-webkit-slider-thumb {
    appearance: none;
    width: var(--#{$prefix}-slider-thumb-size);
    height: var(--#{$prefix}-slider-thumb-size);
    margin-top: calc((var(--#{$prefix}-slider-track-size) - var(--#{$prefix}-slider-thumb-size)) / 2);
    border: var(--#{$prefix}-sizing-strokewidth-2) solid var(--#{$prefix}-color-thumb-border);
    border-radius: var(--#{$prefix}-control-radius);
    background-color: var(--#{$prefix}-color-thumb-bg);
    @include effects.layers(thumb);
  }
  &::-moz-range-thumb {
    width: var(--#{$prefix}-slider-thumb-size);
    height: var(--#{$prefix}-slider-thumb-size);
    border: var(--#{$prefix}-sizing-strokewidth-2) solid var(--#{$prefix}-color-thumb-border);
    border-radius: var(--#{$prefix}-control-radius);
    background-color: var(--#{$prefix}-color-thumb-bg);
    @include effects.layers(thumb);
  }
}
</style>
