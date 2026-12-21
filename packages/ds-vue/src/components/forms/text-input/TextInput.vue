<script setup lang="ts">
import type { RadiusStrategy } from '../../../contracts/control'
import { dsPrefix } from '@alma-tokens/tokens/prefix'

import { ref } from 'vue'
import Input, { type InputSize } from '../input/Input.vue'
import IconButton from '../../actions/icon-button/IconButton.vue'
import { inputHandle, type InputHandle } from '../../../composables/input'
defineOptions({ inheritAttrs: false })
defineProps<{ modelValue?: string | number; defaultValue?: string | number; clearLabel?: string; size?: InputSize; radiusStrategy?: RadiusStrategy }>()
const emit = defineEmits<{ 'update:modelValue': [value: string]; clear: [] }>()
const field = ref<InputHandle>()
function update(value: string) {
  emit('update:modelValue', value)
}
function clear() {
  if (field.value?.input) {
    field.value.input.value = ''
    field.value.input.dispatchEvent(new Event('input', { bubbles: true }))
    emit('clear')
    field.value.focus()
  }
}
defineExpose(inputHandle(field))
</script>
<template>
  <Input
    ref="field"
    v-bind="$attrs"
    :model-value="modelValue"
    :default-value="defaultValue"
    :size="size"
    :radius-strategy="radiusStrategy"
    @update:model-value="update"
  >
    <template v-if="$slots['leading-slot']" #leading-slot><slot name="leading-slot" /></template>
    <template v-if="clearLabel || $slots['trailing-slot']" #trailing-slot>
      <slot name="trailing-slot" />
      <IconButton
        v-if="clearLabel"
        :class="`${dsPrefix}-input__clear`"
        name="close-small"
        size="xs"
        :label="clearLabel"
        :disabled="
          ($attrs.disabled !== undefined && $attrs.disabled !== false) ||
          ($attrs.readonly !== undefined && $attrs.readonly !== false)
        "
        @click="clear"
      />
    </template>
  </Input>
</template>
