<script setup lang="ts">
import { ark } from '@ark-ui/vue/factory'
import { dsPrefix } from '@alma-tokens/tokens/prefix'

import Swatch from '../swatch/Swatch.vue'
export interface PaletteItem {id:string;name:string;color:string;label?:string;state?:string;locked?:boolean}
withDefaults(defineProps<{items:PaletteItem[];layout?:'compact'|'plain'|'grid';swatchSize?:number|string;swatchMaxSize?:number|string}>(),{layout:'compact',swatchSize:24})
defineEmits<{select:[item:PaletteItem]}>()
const cssSize=(v?:number|string)=>typeof v==='number'?v+'px':v
</script>
<template><ark.div :class="`${dsPrefix}-palette`" :data-layout="layout" :style="{[`--${dsPrefix}-palette-swatch-size`]:cssSize(swatchSize),[`--${dsPrefix}-palette-swatch-max`]:cssSize(swatchMaxSize)}"><button v-for="item in items" :key="item.id" :class="`${dsPrefix}-palette__item`" type="button" :aria-label="'Select color '+(item.label??item.name)" :data-state="item.state" @click="$emit('select',item)"><Swatch :hex="item.color"/><span v-if="layout==='grid'">{{item.label??item.name.split('/').at(-1)}}</span><slot name="control" :token="item"/></button></ark.div></template>
