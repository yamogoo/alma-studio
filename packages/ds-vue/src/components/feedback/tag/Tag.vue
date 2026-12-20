<script setup lang="ts">
import { ark } from '@ark-ui/vue/factory'
import { dsPrefix } from '@alma-tokens/tokens/prefix'
defineProps<{disabled?:boolean}>()</script>
<template><ark.span :class="`${dsPrefix}-tag`" :data-disabled="disabled"><slot/></ark.span></template>
