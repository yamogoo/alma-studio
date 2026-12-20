<script setup lang="ts">
import { ark } from '@ark-ui/vue/factory'
import { dsPrefix } from '@alma-tokens/tokens/prefix'
defineProps<{ gap?: string; justifyContent?: string; alignItems?: string }>()</script>
<template><ark.div :class="`${dsPrefix}-inline`" :style="{justifyContent, alignItems}"><slot /></ark.div></template>
