<template>
 <Section as="aside" layout="content" class="context-preview" :class="{'is-focused':focused,'is-theme-demo':appearance||setup,'is-typography-setup':setup}" :style="{width:focused?undefined:setup?`calc(${width}px - var(--setup-panel-insets))`:`${width}px`}" aria-label="Context preview">
  <div class="context-preview__resize" role="separator" tabindex="0" aria-label="Resize preview" aria-orientation="vertical" :aria-valuenow="width" :aria-valuemin="300" :aria-valuemax="maxWidth??720" @pointerdown="startResize" @keydown="resizeKey"/>
  <div v-if="appearance||setup" class="context-preview__tabs">
   <SegmentedControl v-model="pane" :items="panes" label="Preview view" size="md"/>
   <IconButton class="context-preview__expand" size="sm" intent="neutral" treatment="transparent" :label="focused?'Restore preview':'Open preview full screen'" :aria-pressed="focused" @click="emit('update:focused',!focused)">
    <img :src="expandIcon" alt=""/>
   </IconButton>
   <IconButton class="context-preview__compact-close" size="sm" intent="neutral" treatment="transparent" label="Close preview" @click="emit('close')"><CrossIcon/></IconButton>
  </div>
  <SurfaceHeader v-else :title="label" :divider="true">
   <template #actions><Button size="sm" intent="action" treatment="transparent" @click="emit('update:focused',!focused)">{{focused?'Restore':'Focus'}}</Button><IconButton size="sm" intent="action" treatment="transparent" label="Close preview" @click="emit('close')"><CrossIcon/></IconButton></template>
  </SurfaceHeader>
  <div class="context-preview__content"><slot :pane="setup?(pane==='code'?'code':'setup'):appearance?pane:'preview'"/></div>
 </Section>
</template>
<script setup lang="ts">
import {computed,onUnmounted,ref,watch} from 'vue';
import {Section,SurfaceHeader,IconButton,CrossIcon,Button,SegmentedControl} from '@alma-tokens/ds-vue';
import expandIcon from '../../../../assets/navigation/previewExpand.svg';
const pane=ref('preview');
const props=defineProps<{width:number;maxWidth?:number;focused:boolean;label:string;appearance?:boolean;setup?:boolean}>();const emit=defineEmits<{'update:width':[value:number];'update:focused':[value:boolean];close:[]}>();
const panes=computed(()=>[{value:props.setup?'setup':'preview',label:props.setup?'Setup':'Preview'},{value:'code',label:'Code'}]);
watch(()=>props.setup, setup=>{pane.value=setup?'setup':'preview';},{immediate:true});
let start=0,initial=0;const clamp=(value:number)=>Math.min(props.maxWidth??720,Math.max(300,value));
function move(event:PointerEvent){emit('update:width',clamp(initial+start-event.clientX))}function stop(){window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',stop);window.removeEventListener('pointercancel',stop)}
function startResize(event:PointerEvent){if(props.focused)return;event.preventDefault();start=event.clientX;initial=props.width;window.addEventListener('pointermove',move);window.addEventListener('pointerup',stop);window.addEventListener('pointercancel',stop)}
function resizeKey(event:KeyboardEvent){if(['ArrowLeft','ArrowRight','Home','End'].includes(event.key)){event.preventDefault();emit('update:width',event.key==='Home'?300:event.key==='End'?(props.maxWidth??720):clamp(props.width+(event.key==='ArrowLeft'?16:-16)))}}
onUnmounted(stop);
</script>
