<script setup lang="ts">
import {ref} from 'vue'
import Input, { type InputSize } from '../input/Input.vue'
import SearchIcon from '../../../icons/glyphs/SearchIcon.vue'
import {inputHandle,type InputHandle} from '../../../composables/input'
defineOptions({inheritAttrs:false})
defineProps<{modelValue?:string; size?: InputSize}>();defineEmits<{'update:modelValue':[value:string]}>()
const field=ref<InputHandle>();defineExpose(inputHandle(field))
</script>
<template><Input ref="field" v-bind="$attrs" type="search" :model-value="modelValue" :size="size" @update:model-value="$emit('update:modelValue',$event)"><template #leading-slot><slot name="leading-slot"><SearchIcon aria-hidden="true"/></slot></template><template v-if="$slots['trailing-slot']" #trailing-slot><slot name="trailing-slot"/></template></Input></template>
