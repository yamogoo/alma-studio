<template><Tooltip v-model:open="open" :bubble-id="tooltipId" class="resolved-tooltip" :content-style="{...styles.root,maxWidth:'calc(100vw - 16px)',display:'block',pointerEvents:'auto'}"><SpecimenChildren v-if="item?.slots?.default" :item="item" side="default" /><Button v-else class="resolved-button" :style="triggerStyle" :aria-describedby="open?tooltipId:undefined">Tooltip trigger</Button><template #content><SpecimenChildren v-if="item?.slots?.content" :item="item" side="content" /><span v-else class="resolved-tooltip__content"><span>{{content.title}}</span><span :style="styles.description">{{content.description}}</span></span></template></Tooltip></template>
<script setup lang="ts">
import SpecimenChildren from './SpecimenChildren.vue';
import type { Composition } from '../product/brand';

import {useId,type CSSProperties} from 'vue';import {Tooltip,Button} from '@alma-tokens/ds-vue';import type {SpecimenContent} from '../specifications';
defineProps<{item?: Composition;styles:Record<string,CSSProperties>;content:SpecimenContent;triggerStyle?:CSSProperties}>();const open=defineModel<boolean>('open',{required:true}),tooltipId=useId();
</script>
