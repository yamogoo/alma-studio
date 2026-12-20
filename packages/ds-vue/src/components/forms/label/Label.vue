<script setup lang="ts">
import Text from '../../data-display/text/Text.vue'
defineProps<{ for?: string; disabled?: boolean; required?: boolean }>()
</script>

<template><Text as="label" variant="label-md" :for="$props.for" :disabled="disabled"><slot /><span v-if="required" aria-hidden="true"> *</span></Text></template>
