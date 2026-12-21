<script setup lang="ts">
import { ark } from '@ark-ui/vue/factory'
import { dsPrefix } from '@alma-tokens/tokens/prefix'

withDefaults(defineProps<{ layout?: 'stack' | 'pair'; label?: string }>(), { layout: 'stack' })
</script>

<template><ark.div :class="`${dsPrefix}-form`" :data-layout="layout" :role="label ? 'group' : undefined" :aria-label="label"><slot /></ark.div></template>

<style scoped lang="scss">
@use "../../../../../tokens/scss/prefix" as *;

.#{$prefix}-form { display: grid; gap: var(--#{$prefix}-sizing-spacing-7); min-inline-size: 0; }
.#{$prefix}-form[data-layout='pair'] { grid-template-columns: repeat(auto-fit, minmax(min(100%, var(--#{$prefix}-sizing-form-column)), 1fr)); }
</style>
