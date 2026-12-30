<script setup lang="ts">
import type { RadiusStrategy } from '../../../contracts/control'
import { ark } from '@ark-ui/vue/factory'
import { dsPrefix } from '@alma-tokens/tokens/prefix'

import Checkbox from '../checkbox/Checkbox.vue'
defineOptions({inheritAttrs:false})
defineProps<{modelValue?:boolean;label:string;disabled?:boolean;size?:'sm'|'md'|'lg';radiusStrategy?:RadiusStrategy}>()
defineEmits<{'update:modelValue':[value:boolean]}>()
</script>
<template><ark.label :class="`${dsPrefix}-labeled-checkbox`" :data-disabled="disabled"><Checkbox v-bind="$attrs" :model-value="modelValue" :disabled="disabled" :size="size" :radius-strategy="radiusStrategy" @update:model-value="$emit('update:modelValue',$event)"/><span>{{label}}</span></ark.label></template>
