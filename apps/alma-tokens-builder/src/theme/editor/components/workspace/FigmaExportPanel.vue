<script setup lang="ts">
import {ref,shallowRef,watch} from 'vue';
import {Button,Text} from '@alma-tokens/ds-vue';
import {useThemeBuilderStore} from '../../store';
import {prepareFigmaVariables,type FigmaVariablesExport} from '../../dtcg/figma';
import {zipFiles} from '../../dtcg/zip';

const props=defineProps<{active:boolean}>();
const store=useThemeBuilderStore();
const prepared=shallowRef<FigmaVariablesExport>();
const status=ref(''),error=ref('');

watch([()=>store.config,()=>props.active],([config,active],_,onCleanup)=>{
 prepared.value=undefined;
 error.value='';
 if(!active)return;
 status.value='Preparing Figma variables…';
 const timer=setTimeout(()=>{
  try{
   prepared.value=prepareFigmaVariables(config);
   status.value=`${prepared.value.tokenCount.toLocaleString()} variables · ${prepared.value.collections.length} collections`;
  }catch(cause){
   status.value='';
   error.value=cause instanceof Error?cause.message:String(cause);
  }
 },0);
 onCleanup(()=>clearTimeout(timer));
},{deep:true,immediate:true});

function download(){
 if(!prepared.value)return;
 try{
  const bytes=zipFiles(prepared.value.files);
  const url=URL.createObjectURL(new Blob([bytes.slice().buffer as ArrayBuffer],{type:'application/zip'}));
  const link=document.createElement('a');
  link.href=url;
  link.download='alma-figma-variables.zip';
  link.click();
  setTimeout(()=>URL.revokeObjectURL(url),0);
 }catch(cause){error.value=cause instanceof Error?cause.message:String(cause);}
}
</script>

<template>
 <section class="figma-export" aria-label="Figma Variables export">
  <Text as="p" variant="body-sm">Export all generated tokens as native Figma Variables JSON files. Extract the archive, create the named collections in order, and import their mode files together.</Text>
  <div class="matrix-tools">
   <Button size="sm" intent="accent" treatment="solid" :disabled="!prepared" @click="download">Download Figma Variables ZIP</Button>
   <a href="https://help.figma.com/hc/en-us/articles/15343816063383-Modes-for-variables" target="_blank" rel="noopener noreferrer">Figma import guide</a>
  </div>
  <Text as="p" variant="body-sm" role="status">{{status}}</Text>
  <Text v-if="error" as="div" variant="body-sm" color="error" role="alert">{{error}}</Text>
  <template v-if="prepared">
   <table class="figma-collections">
    <thead><tr><th scope="col">Collection</th><th scope="col">Variables</th><th scope="col">Modes</th></tr></thead>
    <tbody>
     <tr v-for="collection in prepared.collections" :key="collection.name">
      <td>{{collection.name}}</td>
      <td>{{collection.variableCount.toLocaleString()}}</td>
      <td>{{collection.modes.map(mode=>mode.name).join(', ')}}</td>
     </tr>
    </tbody>
   </table>
   <Text as="p" variant="body-sm">{{prepared.aliasBindings.toLocaleString()}} alias bindings across modes. Colors with non-unit opacity use sRGB with alpha and retain their source references in metadata.</Text>
   <Text as="p" variant="body-sm">The archive also includes component recipes, the canonical identity mapping and import instructions. Available modes depend on your Figma plan.</Text>
  </template>
 </section>
</template>

<style scoped lang="scss">
@use "../../../../../../../packages/tokens/scss/foundation/metrics/spacing.scss" as *;
@use "../../../../../../../packages/tokens/scss/prefix" as *;
.figma-export { display: grid; gap: $spacing-4; min-width: 0; }
.figma-collections { width: 100%; border-collapse: collapse; }
.figma-collections th, .figma-collections td {
 text-align: start;
 padding: $spacing-3 $spacing-4;
 border-bottom: var(--#{$prefix}-sizing-strokewidth-2) solid var(--workspace-border);
 vertical-align: top;
}
.figma-collections th { color: var(--workspace-muted); }
</style>
