<script setup lang="ts">
import {useThemeBuilderStore} from '../../store';
import {computed,ref,shallowRef,toRef,watch} from 'vue';
import {Button,Field,Text} from '@alma-tokens/ds-vue';
import EnumTokenCell from '../token-editor/EnumTokenCell.vue';
import {requestService,serviceMessage,type FacetSummary,type PackageSummary,type ExportSelection} from '../../services';

const props=defineProps<{active:boolean;registry?:FacetSummary;selection:ExportSelection}>();
const profiles=[
 {value:'linked',label:'W3C DTCG 2025.10 · JSON'},
 {value:'plugin',label:'Design Token Manager · JSON'},
 {value:'modes',label:'Design Token Manager · All modes ZIP'},
];
const settings=useThemeBuilderStore().projectSettings;
const profile=toRef(settings,'figmaProfile','linked'),context=toRef(settings,'figmaContext',{});
const prepared=shallowRef<PackageSummary>(),error=ref(''),busy=ref(false);
const axes=computed(()=>Object.entries(props.registry?.axes??{}).filter(([key])=>key!=='viewport'));
let controller:AbortController|undefined;
watch([()=>props.registry,()=>props.selection,()=>props.active],([registry,selection,active],_,onCleanup)=>{
 prepared.value=undefined;
 error.value='';
 if(!active||!registry)return;
 const task=new AbortController();
 controller=task;
 const timer=setTimeout(async ()=>{
  try{
   const result=await requestService('inspect',{...selection,prefix:'alma',context:context.value},task.signal);
   if(task.signal.aborted)return;
   prepared.value=result;
   context.value=Object.fromEntries(Object.entries(result.context).filter(([key])=>key!=='viewport'));
  }catch(cause){if(!task.signal.aborted)error.value=serviceMessage(cause);}
 },120);
 onCleanup(()=>{clearTimeout(timer);task.abort();});
},{immediate:true,deep:true});

async function download(){
 const model=prepared.value;
 if(!model||!controller||busy.value)return;
 busy.value=true;error.value='';
 const {signal}=controller;
 const mode=profile.value;
 const selected={...context.value};
 try{
  const archive=mode==='modes';
  const blob=await requestService('download',{...props.selection,prefix:'alma',mode,context:selected},signal);
  if(signal.aborted||model!==prepared.value)return;
  const url=URL.createObjectURL(blob),link=document.createElement('a');
  link.href=url;
  link.download=archive?'alma-figma-modes.zip':['alma',mode,...Object.values(selected).map(encodeURIComponent),'tokens','json'].join('.');
  link.click();
  setTimeout(()=>URL.revokeObjectURL(url),0);
 }catch(cause){if(!signal.aborted)error.value=serviceMessage(cause);}
 finally{busy.value=false;}
}
</script>

<template>
 <section class="figma-export" aria-label="Figma W3C tokens">
  <div class="specialized-settings">
   <Field label="Token format"><EnumTokenCell v-model="profile" :options="profiles" label="Figma token format"/></Field>
   <template v-if="profile!=='modes'&&prepared">
    <Field v-for="[axis,spec] in axes" :key="axis" :label="axis">
     <EnumTokenCell v-model="context[axis]" :options="spec.contexts.map(value=>({value,label:value}))" :label="'Figma '+axis"/>
    </Field>
   </template>
  </div>
  <Text v-if="profile==='linked'" as="p" variant="body-sm">Keep fill and alpha linked. Each composed color references its sRGB channels and opacity in one DTCG document.</Text>
  <template v-else>
   <Text as="p" variant="body-sm">For plugins that read HEX and pixel strings. Ordinary aliases stay linked. Fill and alpha become one RGBA value. Keep the W3C file to retain both links.</Text>
   <Text v-if="profile==='modes'" as="p" variant="body-sm">The archive includes a collection manifest and one token file per mode.</Text>
  </template>
  <div class="matrix-tools">
   <Button size="sm" intent="accent" treatment="solid" :disabled="!prepared||busy" @click="download">Download {{profile==='modes'?'ZIP':'JSON'}}</Button>
   <Text as="span" variant="body-sm" role="status">{{busy?'Preparing download…':prepared?prepared.total.toLocaleString()+' tokens':registry&&!error?'Preparing tokens…':''}}</Text>
  </div>
  <Text v-if="error" as="div" variant="body-sm" color="error" role="alert">{{error}}</Text>
  <Text as="p" variant="body-sm">To bring edits back, open Import and choose Sync Figma tokens.</Text>
 </section>
</template>

<style scoped lang="scss">
@use "../../../../../../../packages/tokens/scss/foundation/metrics/spacing.scss" as *;
.figma-export { display: grid; gap: $spacing-4; min-width: 0; }
</style>
