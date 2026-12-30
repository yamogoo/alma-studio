<script setup lang="ts">
import { ark } from '@ark-ui/vue/factory'
import { dsPrefix } from '@alma-tokens/tokens/prefix'

import {computed,useAttrs} from 'vue'
import {safeLinkHref,safeLinkRel} from '../../../composables/safeLink'
defineOptions({inheritAttrs:false})
const p=defineProps<{href?:string;disabled?:boolean}>(),attrs=useAttrs()
const forwarded=()=>Object.fromEntries(Object.entries(attrs).filter(([key])=>key!=='onClick'&&key!=='rel'))
const href=computed(()=>safeLinkHref(p.href))
function click(event:MouseEvent){if(p.disabled){event.preventDefault();event.stopImmediatePropagation();return}const handlers=attrs.onClick;if(typeof handlers==='function')handlers(event);else if(Array.isArray(handlers))handlers.forEach(handler=>handler(event))}
</script>
<template><ark.a v-bind="forwarded()" :class="`${dsPrefix}-link`" :href="disabled?undefined:href" :rel="safeLinkRel(attrs.target,attrs.rel)" :role="disabled?'link':undefined" :tabindex="disabled?-1:undefined" :aria-disabled="disabled||undefined" @click="click"><slot/></ark.a></template>
