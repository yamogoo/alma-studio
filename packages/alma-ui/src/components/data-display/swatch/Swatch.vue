<script setup lang="ts">
import { ark } from '@ark-ui/vue/factory'
import { dsPrefix } from '@alma-tokens/tokens/prefix'

import { computed } from 'vue'
const props=withDefaults(defineProps<{hex?:string;alpha?:number;size?:'sm'|'md'|'lg';interactive?:boolean;disabled?:boolean;ariaLabel?:string}>(),{hex:'#000000',alpha:1,size:'md'})
const color=computed(()=>({backgroundColor:props.hex,opacity:Math.min(1,Math.max(0,props.alpha))}))
</script>
<template><component :is="interactive ? ark.button : ark.span" :class="`${dsPrefix}-swatch`" :data-size="size" :type="interactive?'button':undefined" :disabled="interactive?disabled:undefined" :aria-label="ariaLabel??hex" :role="interactive?undefined:'img'"><span :style="color"/></component></template>
