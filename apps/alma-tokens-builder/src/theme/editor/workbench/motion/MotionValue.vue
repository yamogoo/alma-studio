<script setup lang="ts">
import {computed,ref} from 'vue';
import {channels,parseAmount,units,type MotionRule} from './rules';
const props=defineProps<{rule:MotionRule}>();
const emit=defineEmits<{preview:[value?:number];commit:[value:number]}>();
const draft=ref<string>();
const parsed=computed(()=>parseAmount(draft.value??String(props.rule.value),props.rule.channel));
function cancel(){draft.value=undefined;emit('preview')}
function change(text:string){draft.value=text;emit('preview',parsed.value)}
function finish(){
 if(draft.value===undefined||parsed.value===undefined)return;
 const value=parsed.value;
 draft.value=undefined;
 emit('preview');
 if(value!==props.rule.value)emit('commit',value);
}
let start:{x:number;value:number}|undefined;
function drag(e:PointerEvent){
 if(!start)return;
 const step=['opacity','scale'].includes(props.rule.channel)?.01:1;
 change(String(Math.round((start.value+(e.clientX-start.x)*step)*1000)/1000));
}
function stop(){start=undefined;finish()}
</script>
<template>
 <span class="motion-value" @keydown.esc.stop="start=undefined;cancel()">
  <button type="button" class="scrub" :title="'Drag to adjust '+channels[rule.channel]" aria-label="Adjust value"
    @pointerdown="($event.currentTarget as HTMLElement).setPointerCapture($event.pointerId);start={x:$event.clientX,value:rule.value}"
    @pointermove="drag" @pointerup="stop" @pointercancel="start=undefined;cancel()" @keydown.left.prevent="emit('commit',rule.value-0.01)" @keydown.right.prevent="emit('commit',rule.value+0.01)">↔</button>
  <input :aria-label="channels[rule.channel]+' value'" :aria-invalid="parsed===undefined" inputmode="decimal"
    :value="draft??rule.value" @input="change(($event.target as HTMLInputElement).value)" @blur="finish" @keydown.enter.prevent="finish"/>
  {{ units[rule.channel] }}
  <small v-if="parsed===undefined" role="alert">{{rule.channel==='scale'?'Use a positive scale, e.g. 0.93 or 93%':rule.channel==='opacity'?'Use 0 to 1':'Enter a number'}}</small>
 </span>
</template>
<style scoped>
.motion-value{display:inline-flex;align-items:center;gap:3px;position:relative}
.motion-value input{width:58px;font-variant-numeric:tabular-nums}
.motion-value .scrub{cursor:ew-resize;touch-action:none;background:none;padding:2px}
.motion-value small{position:absolute;top:100%;z-index:2;padding:5px;background:var(--workspace-bg);width:142px}
</style>
