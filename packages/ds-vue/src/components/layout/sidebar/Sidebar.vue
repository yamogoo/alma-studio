<script setup lang="ts">
import MaterialLayer from '../../surfaces/surface/MaterialLayer.vue'
import { useMaterial } from '../../../composables/material'
import type { MaterialValues } from '@alma-tokens/tokens/materials'
import { ark } from '@ark-ui/vue/factory'
import { dsPrefix } from '@alma-tokens/tokens/prefix'

import { computed } from 'vue'
const props=defineProps<{ material?: string; materialOverrides?: Partial<MaterialValues>; width?:number|string;inlineSize?:'fill'|'auto';divider?:boolean;padding?:string;gap?:string}>()
const width=computed(()=>typeof props.width==='number'?props.width+'px':props.width)

const surface = useMaterial('Sidebar', props)
</script>
<template><ark.aside :class="`${dsPrefix}-sidebar`" :data-divider="divider" :style="{width, inlineSize: inlineSize === 'fill' ? '100%' : inlineSize}"><MaterialLayer v-if="surface" :surface="surface" />
    <slot name="header" />
    <div :class="`${dsPrefix}-sidebar__main`"><slot/></div><div v-if="$slots.bottom" :class="`${dsPrefix}-sidebar__bottom`"><slot name="bottom"/></div></ark.aside></template>
