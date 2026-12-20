<script setup lang="ts">
import { ark } from '@ark-ui/vue/factory'
import { dsPrefix } from '@alma-tokens/tokens/prefix'
defineProps<{ orientation?: 'horizontal' | 'vertical'; divider?: boolean; justifyContent?: string }>()</script>
<template><ark.div :class="`${dsPrefix}-list-item`" :data-orientation="orientation" :data-divider="divider" :style="{justifyContent}"><slot /></ark.div></template>
