<script setup lang="ts">
import { dsPrefix } from '@alma-tokens/tokens/prefix'

import {computed,useId} from 'vue'
import Accordion from '../../data-display/accordion/Accordion.vue'
import AccordionItem from '../../data-display/accordion/AccordionItem.vue'
import AccordionTrigger from '../../data-display/accordion/AccordionTrigger.vue'
import AccordionContent from '../../data-display/accordion/AccordionContent.vue'
import Icon from '../../data-display/icon/Icon.vue'
const props=withDefaults(defineProps<{title:string;expanded?:boolean;defaultExpanded?:boolean;expandable?:boolean;disabled?:boolean}>(),{expanded:undefined,defaultExpanded:true,expandable:true})
const emit=defineEmits<{'update:expanded':[value:boolean]}>()
const id=useId();const value=computed(()=>props.expanded===undefined?undefined:props.expanded?[id]:[])
</script>
<template><Accordion v-if="expandable" :model-value="value" :default-value="defaultExpanded?[id]:[]" @update:model-value="emit('update:expanded',$event.includes(id))"><AccordionItem :value="id" :disabled="disabled"><div :class="`${dsPrefix}-accordion-section__header`"><AccordionTrigger><slot name="leading"/>{{title}}<template #indicator><Icon name="arrow-down" :size="10"/></template></AccordionTrigger><div v-if="$slots.actions" :class="`${dsPrefix}-inline`"><slot name="actions"/></div></div><AccordionContent><slot/></AccordionContent></AccordionItem></Accordion><section v-else :class="`${dsPrefix}-section`"><header :class="`${dsPrefix}-section-header`"><h3>{{title}}</h3><slot name="actions"/></header><slot/></section></template>
