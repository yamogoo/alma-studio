<template><SearchInput size="sm" :model-value="modelValue" :placeholder="label" :aria-label="label" @update:model-value="$emit('update:modelValue',String($event))"/></template>
<script setup lang="ts">
import {SearchInput} from '@alma-tokens/ds-vue';
defineProps<{modelValue:string;label:string}>();defineEmits<{'update:modelValue':[value:string]}>();
</script>
