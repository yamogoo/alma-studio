<script setup lang="ts">
import type { RadiusStrategy } from '../../../contracts/control'
import { ref } from 'vue'
import SearchInput from './SearchInput.vue'
import type { InputSize } from '../input/Input.vue'
import { inputHandle, type InputHandle } from '../../../composables/input'

const value = defineModel<string>({ required: true })
withDefaults(defineProps<{ clearLabel?: string; size?: InputSize; radiusStrategy?: RadiusStrategy }>(), { clearLabel: 'Clear search' })
const field = ref<InputHandle>()
defineExpose(inputHandle(field))
</script>

<template>
  <SearchInput ref="field" v-model="value" :clear-label="clearLabel" :size="size" :radius-strategy="radiusStrategy">
    <template v-if="$slots['leading-slot']" #leading-slot><slot name="leading-slot" /></template>
    <template v-if="$slots['trailing-slot']" #trailing-slot><slot name="trailing-slot" /></template>
  </SearchInput>
</template>
