<script setup lang="ts">
import {computed,ref,shallowRef,watch} from 'vue';
import {Button,Field,Text} from '@alma-tokens/ds-vue';
import EnumTokenCell from '../token-editor/EnumTokenCell.vue';
import {requestService} from '../../services';
import type {SyncReview} from '../../dtcg/figmaSync';
import {readTokenFile} from '../../importSafety';
import {useThemeBuilderStore} from '../../store';

const store=useThemeBuilderStore();
const context=ref<Record<string,string>>({...store.config.axes!.selection,appearance:store.previewAppearance});
const axes=computed(()=>[
 {key:'appearance',options:store.appearanceOptions},
 ...(['density','platform'] as const).map(key=>({key,options:Object.keys(store.config.axes![key]).map(value=>({value,label:value}))})),
]);
const input=ref<HTMLInputElement>(),review=shallowRef<SyncReview>();
const status=ref(''),error=ref(''),busy=ref(false);
let revision=0;
function clear(){
 revision++;
 busy.value=false;
 review.value=undefined;
 status.value='';
 error.value='';
}
watch([()=>store.config,context],clear,{deep:true,flush:'sync'});
async function read(event:Event){
 const field=event.target as HTMLInputElement;
 const selected=Array.from(field.files??[]);
 field.value='';
 if(!selected.length)return;
 clear();
 const current=revision;
 busy.value=true;
 status.value='Comparing tokens with the current project…';
 try{
  if(selected.reduce((total,file)=>total+file.size,0)>64*1024*1024)throw new Error('Choose up to 64 MiB of JSON files.');
  const files=await Promise.all(selected.map(async file=>({name:file.name,text:await readTokenFile(file)})));
  if(current!==revision)return;
  const result=await requestService('sync',{config:store.config,files,context:context.value});
  if(current!==revision)return;
  review.value=result;
  status.value=[result.changes.length+(result.changes.length===1?' change':' changes'),result.unchanged+' unchanged',result.skipped.length+' skipped'].join(' · ');
 }catch(cause){
  if(current!==revision)return;
  status.value='';
  error.value=cause instanceof Error?cause.message:String(cause);
 }finally{if(current===revision)busy.value=false;}
}
function apply(){
 const result=review.value;
 if(!result?.changes.length)return;
 clear();
 store.editTokens(()=>{store.config=result.config;});
 status.value='Changes applied. Undo restores the previous values.';
}
</script>

<template>
 <section class="figma-sync" aria-label="Sync Figma tokens">
  <Text as="p" variant="body-sm">Choose a W3C token tree or extracted plugin JSON files. Include manifest.json to select matching modes, or choose one file per collection. Keep Alma paths unchanged.</Text>
  <div class="specialized-settings">
   <Field v-for="axis in axes" :key="axis.key" :label="axis.key">
    <EnumTokenCell v-model="context[axis.key]" :options="axis.options" :label="'Sync '+axis.key"/>
   </Field>
  </div>
  <div class="matrix-tools">
   <Button size="sm" intent="action" treatment="subtle" :disabled="busy" @click="input?.click()">Compare JSON files</Button>
   <input ref="input" hidden multiple type="file" accept=".json,application/json" aria-label="Figma token files" @change="read"/>
   <Text as="span" variant="body-sm" role="status">{{status}}</Text>
  </div>
  <Text v-if="error" as="p" variant="body-sm" color="error" role="alert">{{error}}</Text>
  <template v-if="review">
   <Text as="p" variant="body-sm">Only listed edits will be applied. Shared primitives, typography calibration and inherited appearances can affect other modes. Missing tokens stay in the project.</Text>
   <div v-if="review.changes.length" class="sync-list">
    <table><thead><tr><th>Token</th><th>Current</th><th>Incoming</th></tr></thead>
     <tbody><tr v-for="change in review.changes" :key="change.path"><td>{{change.path}}</td><td>{{change.before}}</td><td>{{change.after}}</td></tr></tbody>
    </table>
   </div>
   <details v-if="review.skipped.length"><summary>Skipped tokens ({{review.skipped.length}})</summary>
    <div class="sync-list"><p v-for="(item,index) in review.skipped.slice(0,200)" :key="index">{{item.path}} · {{item.reason}}</p>
     <p v-if="review.skipped.length>200">Showing the first 200 skipped tokens.</p>
    </div>
   </details>
   <div class="matrix-tools">
    <Button v-if="review.changes.length" size="sm" intent="accent" treatment="solid" @click="apply">Apply changes</Button>
    <Button size="sm" intent="action" treatment="transparent" @click="clear">Cancel</Button>
   </div>
  </template>
 </section>
</template>

<style scoped lang="scss">
@use "../../../../../../../packages/tokens/scss/foundation/metrics/spacing.scss" as *;
.figma-sync { display:grid; min-width:0; gap:$spacing-4; }
.sync-list { overflow:auto; max-height:40vh; overflow-wrap:anywhere; }
table { width:100%; }
td, th { text-align:start; vertical-align:top; padding:$spacing-2; }
</style>
