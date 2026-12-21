<script setup lang="ts">
import { dsPrefix } from '@alma-tokens/tokens/prefix'
defineProps<{ for?: string; disabled?: boolean; required?: boolean }>()
</script>

<template><label :class="dsPrefix + '-label'" :for="$props.for" :data-disabled="disabled"><slot /><span v-if="required" aria-hidden="true"> *</span></label></template>
