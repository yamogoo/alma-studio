<script setup lang="ts">
import { ark } from '@ark-ui/vue/factory'
import { dsPrefix } from '@alma-tokens/tokens/prefix'

import { computed } from 'vue'
const props=defineProps<{width?:number|string;divider?:boolean;padding?:string;gap?:string}>()
const width=computed(()=>typeof props.width==='number'?props.width+'px':props.width)
</script>
<template><ark.aside :class="`${dsPrefix}-sidebar`" :data-divider="divider" :style="{width}"><div :class="`${dsPrefix}-sidebar__main`"><slot/></div><div v-if="$slots.bottom" :class="`${dsPrefix}-sidebar__bottom`"><slot name="bottom"/></div></ark.aside></template>
