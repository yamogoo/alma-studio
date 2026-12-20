<script setup lang="ts">
import { ark } from '@ark-ui/vue/factory'
import { dsPrefix } from '@alma-tokens/tokens/prefix'

withDefaults(defineProps<{ size?: 'md'; divider?: boolean }>(), { size: 'md', divider: true })
</script>

<template><ark.footer :class="`${dsPrefix}-footer`" :data-size="size" :data-divider="divider"><slot /></ark.footer></template>

<style scoped lang="scss">
@use "../../../../../tokens/scss/prefix" as *;

.#{$prefix}-footer[data-size='md'] { padding-block: var(--#{$prefix}-sizing-spacing-7); }
.#{$prefix}-footer[data-divider='true'] { border-block-start: var(--#{$prefix}-sizing-archetype-separator-default-borderwidth) solid var(--#{$prefix}-color-separator-strong-border); }
</style>
