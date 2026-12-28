<script setup lang="ts">
import {isClassicVersion} from '@alma-tokens/tokens/recipe-facets'

import type { RadiusStrategy } from '../../../contracts/control'
import {useAlmaTheme} from '../../../composables/useAlmaTheme'
import { ref } from 'vue'
import { dsPrefix } from '@alma-tokens/tokens/prefix'
import TextInput from '../text-input/TextInput.vue'
import type { InputSize } from '../input/Input.vue'
import SearchIcon from '../../../icons/glyphs/SearchIcon.vue'
import Kbd from '../../data-display/kbd/Kbd.vue'
import { inputHandle, type InputHandle } from '../../../composables/input'

defineOptions({ inheritAttrs: false })
withDefaults(defineProps<{
  modelValue?: string
  size?: InputSize
  radiusStrategy?: RadiusStrategy
  intent?: 'primary' | 'plain' | 'accent'
  placeholder?: string
  clearLabel?: string
  /** Render a native button when search opens a separate dialog. */
  trigger?: boolean
  shortcut?: string
}>(), { intent: 'plain', placeholder: 'Search' })
const emit = defineEmits<{ 'update:modelValue': [value: string]; clear: [] }>()
const {theme}=useAlmaTheme()
const field = ref<InputHandle>()
defineExpose(inputHandle(field))
</script>

<template>
  <TextInput
    ref="field"
    :treatment="isClassicVersion(theme.overrides.controlSurface?.revision) ? 'outline' : intent === 'plain' ? 'transparent' : undefined"
    v-bind="$attrs"
    :class="`${dsPrefix}-search-input`"
    :as="trigger ? 'button' : 'input'"
    type="search"
    :model-value="modelValue"
    :size="size"
    :radius-strategy="radiusStrategy"
    :intent="intent"
    :placeholder="placeholder"
    :clear-label="trigger ? undefined : clearLabel"
    @update:model-value="emit('update:modelValue', $event)"
    @clear="emit('clear')"
  >
    <template #leading-slot><slot name="leading-slot"><SearchIcon aria-hidden="true" /></slot></template>
    <template v-if="shortcut || $slots['trailing-slot']" #trailing-slot>
      <slot name="trailing-slot" />
      <Kbd v-if="shortcut" :title="`Keyboard shortcut: ${shortcut}`" aria-hidden="true">{{ shortcut }}</Kbd>
    </template>
  </TextInput>
</template>
