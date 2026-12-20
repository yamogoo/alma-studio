<script setup lang="ts">
import { ark } from '@ark-ui/vue/factory'
import { dsPrefix } from '@alma-tokens/tokens/prefix'

withDefaults(defineProps<{ as?: string; layout?: string; spacing?: string; spacingY?: string; spacingTop?: string | boolean; spacingBottom?: string | boolean }>(), { as: 'section' })
</script>
<template><component :is="ark[as as keyof typeof ark]" :class="`${dsPrefix}-section`" :data-layout="layout" :data-spacing="spacing" :data-spacing-y="spacingY" :data-spacing-top="spacingTop" :data-spacing-bottom="spacingBottom"><slot /></component></template>
