<script setup lang="ts">
import {ref,watch} from 'vue';
import {curves,validCurve,type Transition,type Durations} from './rules';
const props=defineProps<{name:string;timing:Transition;durations:Durations}>();
const emit=defineEmits<{update:[value:Transition]}>();
const curve=ref(''),duration=ref('');
function reset(){curve.value=props.timing.easing;duration.value=String(props.timing.durationMs)}
watch(()=>JSON.stringify(props.timing),reset,{immediate:true});
function update(patch:Partial<Transition>){emit('update',{...props.timing,...patch})}
function setMs(){if(duration.value.trim() && Number.isFinite(+duration.value)&&+duration.value>=0)update({durationMs:+duration.value})}
</script>
<template>
 <fieldset @keydown.esc="reset"><legend>{{name}}</legend>
  <select v-if="timing.token||Object.keys(durations).length" :aria-label="name+' duration source'" :value="timing.token??''" @change="update({token:($event.target as HTMLSelectElement).value||undefined})">
   <option value="">Milliseconds</option>
   <option v-if="timing.token && durations[timing.token]===undefined" :value="timing.token">Missing · {{timing.token}}</option>
   <option v-for="(value,id) in durations" :key="id" :value="id">{{id}} · {{value}} ms</option>
  </select>
  <div class="m-row">
   <input v-if="!timing.token" :value="duration" @input="duration=($event.target as HTMLInputElement).value" type="number" min="0" :aria-label="name+' ms'" @change="setMs" @keydown.enter.prevent="($event.target as HTMLInputElement).blur()"/><span v-if="!timing.token">ms</span>
   <select :aria-label="name+' easing'" :value="curves.includes(timing.easing)?timing.easing:'custom'" @change="update({easing:($event.target as HTMLSelectElement).value==='custom'?'cubic-bezier(0.2, 0, 0, 1)':($event.target as HTMLSelectElement).value})">
    <option v-for="v in curves" :key="v">{{v}}</option><option value="custom">Cubic Bézier</option>
   </select>
  </div>
  <small role="alert" v-if="!duration.trim()||!Number.isFinite(+duration)||+duration<0">Use 0 ms or more</small>
  <input v-if="!curves.includes(timing.easing)" :aria-label="name+' cubic-bezier'" v-model="curve" @change="validCurve(curve)&&update({easing:curve})"/>
  <small v-if="!validCurve(curve)" role="alert">Use four coordinates with X between 0 and 1</small>
 </fieldset>
</template>
