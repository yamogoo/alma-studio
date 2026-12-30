<script setup lang="ts">
import { ark } from '@ark-ui/vue/factory'
import { dsPrefix } from '@alma-tokens/tokens/prefix'

import {computed} from 'vue'
const p=withDefaults(defineProps<{min?:number;max?:number;start?:number;end?:number;ariaLabel?:string}>(),{min:0,max:100,start:0,end:15,ariaLabel:'Range'})
const range=computed(()=>{const min=Number.isFinite(p.min)?p.min:0,max=Number.isFinite(p.max)&&p.max>min?p.max:min+1;const clamp=(v:number)=>Math.min(max,Math.max(min,Number.isFinite(v)?v:min));const start=Math.min(clamp(p.start),clamp(p.end)),end=Math.max(clamp(p.start),clamp(p.end));return{min,max,start,end,left:(start-min)/(max-min)*100,width:(end-start)/(max-min)*100}})
</script>
<template><ark.div :class="`${dsPrefix}-meter`" role="meter" :aria-label="ariaLabel" :aria-valuemin="range.min" :aria-valuemax="range.max" :aria-valuenow="range.end" :aria-valuetext="range.start+' to '+range.end"><span :class="`${dsPrefix}-meter__track`"/><span :class="`${dsPrefix}-meter__fill`" :style="{left:range.left+'%',width:range.width+'%'}"/></ark.div></template>
