<script setup lang="ts">
import {computed} from 'vue'
import {spatialKeys,spatialNumber,transformStyle,type Transform,type SpatialValues} from '@alma-tokens/compiler/editor/workbench/motion/transforms'
const props=defineProps<{spatial?:Transform;tokens?:SpatialValues;flat?:boolean}>()
const base=computed(()=>Object.fromEntries(spatialKeys.filter(k=>props.spatial?.[k]!==undefined).map(k=>[k,spatialNumber(k,props.spatial![k]!,props.tokens)])))
const css=computed(()=>props.flat?{}:transformStyle(props.spatial??{},props.tokens))
const hidden=computed(()=>{
 if(props.flat||props.spatial?.backfaceVisibility!=='hidden'||!css.value.transform||typeof DOMMatrix==='undefined')return false
 return new DOMMatrix(css.value.transform).m33<0
})
</script>
<template><div data-spatial-layer :data-spatial-base="JSON.stringify(base)" :inert="hidden" :style="css"><slot/></div></template>
