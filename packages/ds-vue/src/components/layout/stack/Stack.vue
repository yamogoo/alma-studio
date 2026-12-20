<script setup lang="ts">
import { ark } from '@ark-ui/vue/factory'
import { dsPrefix } from '@alma-tokens/tokens/prefix'
withDefaults(defineProps<{gap?:number}>(),{gap:12})</script>
<template><ark.div :class="`${dsPrefix}-stack`" :style="{gap:gap+'px'}"><slot/></ark.div></template>
