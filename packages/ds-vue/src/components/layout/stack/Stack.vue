<script setup lang="ts">
import { ark } from '@ark-ui/vue/factory'
import { dsPrefix } from '@alma-tokens/tokens/prefix'
defineProps<{ gap?: number }>()</script>
<template><ark.div :class="`${dsPrefix}-stack`" :style="gap == null ? undefined : { gap: gap + 'px' }"><slot/></ark.div></template>
