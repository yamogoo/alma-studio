<script setup lang="ts">
import { ref } from 'vue'
import TextInput from '../text-input/TextInput.vue'
import type { InputSize } from '../input/Input.vue'
import SearchIcon from '../../../icons/glyphs/SearchIcon.vue'
import { inputHandle, type InputHandle } from '../../../composables/input'

const value = defineModel<string>({ required: true })
withDefaults(defineProps<{ clearLabel?: string; size?: InputSize }>(), { clearLabel: 'Clear search' })
const field = ref<InputHandle>()
defineExpose(inputHandle(field))
</script>

<template>
  <TextInput ref="field" v-model="value" type="search" :clear-label="clearLabel" :size="size">
    <template #leading-slot><slot name="leading-slot"><SearchIcon aria-hidden="true" /></slot></template>
    <template v-if="$slots['trailing-slot']" #trailing-slot><slot name="trailing-slot" /></template>
  </TextInput>
</template>
