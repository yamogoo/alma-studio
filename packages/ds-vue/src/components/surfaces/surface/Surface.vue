<script setup lang="ts">
import { ark } from '@ark-ui/vue/factory'
import { dsPrefix } from '@alma-tokens/tokens/prefix'
withDefaults(defineProps<{as?:string;disabled?:boolean}>(),{as:'div'})</script>
<template><component :is="ark[as as keyof typeof ark]" :class="`${dsPrefix}-card ${dsPrefix}-surface`" :data-disabled="disabled"><slot/></component></template>
