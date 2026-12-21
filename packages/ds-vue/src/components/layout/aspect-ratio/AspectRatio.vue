<script setup lang="ts">
import { ark } from '@ark-ui/vue/factory'
import { dsPrefix } from '@alma-tokens/tokens/prefix'

import { computed } from 'vue'
const props = withDefaults(defineProps<{ ratio?: number }>(), { ratio: 1 })
const ratio = computed(() => Number.isFinite(props.ratio) && props.ratio > 0 ? props.ratio : 1)
</script>

<template><ark.div :class="`${dsPrefix}-aspect-ratio`" :style="{ aspectRatio: ratio }"><slot /></ark.div></template>

<style scoped lang="scss">
@use "../../../../../tokens/scss/prefix" as *;

.#{$prefix}-aspect-ratio { display: grid; background: var(--#{$prefix}-color-control-secondary-bg); inline-size: 100%; border-radius: var(--#{$prefix}-sizing-radius-control); overflow: hidden; min-inline-size: 0; }
.#{$prefix}-aspect-ratio :slotted(img), .#{$prefix}-aspect-ratio :slotted(video) { inline-size: 100%; block-size: 100%; object-fit: cover; }
</style>
