<script setup lang="ts">
import {parseTokenJson,readTokenFile} from "../../import-safety";
import {computed,ref,shallowRef,watch,onBeforeUnmount} from 'vue';
import {Field,TextInput,Button,Text,AccordionSection,LabeledCheckbox} from '@alma-tokens/ds-vue';
import EnumTokenCell from '../token-editor/EnumTokenCell.vue';
import {useThemeBuilderStore} from '../../store';
import {preparePackage,resolvePackage,buildPackage,buildDiff,exportDiagnostics,type PreparedPackage} from '../../dtcg/package';
import {stableJson} from '../../dtcg/graph';
import {COMPONENT_RECIPES_FILE} from '../../dtcg/recipes';
import {validateDocument,assertValid} from '../../dtcg/validator';
import {LAYERS,isObject,type Layer,type Document,type Diagnostic} from '../../dtcg/types';

const store=useThemeBuilderStore();
const props=withDefaults(defineProps<{active?:boolean}>(),{active:true});
const mode=ref('package'),prefix=ref('alma'),layers=ref<Layer[]>([...LAYERS]),product=ref('all'),aliasPolicy=ref('preserve');
const context=ref<Record<string,string>>({}),query=ref(''),busy=ref(false),status=ref(''),diagnostics=shallowRef<Diagnostic[]>([]),prepared=shallowRef<PreparedPackage>(),baseline=shallowRef<Document>(),baselineName=ref(''),baselineInput=ref<HTMLInputElement>();
let revision=0;
let controller:AbortController|undefined;
const options=computed(()=>({prefix:prefix.value,layers:layers.value,product:product.value}));
const names=computed(()=>prepared.value?[...prepared.value.names.byId].filter(([id,path])=>(id+' '+path).toLowerCase().includes(query.value.toLowerCase())):[]);
const blocked=computed(()=>busy.value||!prepared.value||diagnostics.value.some(d=>d.severity==='error')||(mode.value==='diff'&&!baseline.value));
const structure=computed(()=>!prepared.value?[]:mode.value==='package'?[...Object.keys(prepared.value.files),'theme.resolver.json','manifest.json','naming-audit.json',...prepared.value.componentRecipes?[COMPONENT_RECIPES_FILE]:[]].sort():[mode.value==='diff'?'alma-dtcg-diff.json':'alma-resolved.tokens.json']);
watch([()=>store.config,options,()=>props.active],([,,active],_,onCleanup)=>{
 if(!active)return;
 revision++;controller?.abort();prepared.value=undefined;diagnostics.value=[];status.value='Preparing export preview…';
 const timer=setTimeout(preparePreview,0);
 onCleanup(()=>clearTimeout(timer));
},{deep:true,immediate:true});
watch([mode,aliasPolicy,context,baseline],()=>{revision++;controller?.abort();},{deep:true});
onBeforeUnmount(()=>{revision++;controller?.abort();});
function toggle(layer:Layer,checked:boolean){layers.value=checked?[...layers.value,layer]:layers.value.filter(v=>v!==layer);}
function preparePreview(){
 try{
  const result=preparePackage(store.config,options.value);
  const selection=Object.fromEntries(Object.entries(result.registry.axes).map(([axis,definition])=>{
   const previous=context.value[axis];
   return [axis,definition.contexts.includes(previous)?previous:definition.default];
  }));
  resolvePackage(result,selection);context.value=selection;prepared.value=result;diagnostics.value=result.diagnostics;
  status.value=`${result.counts.total.toLocaleString()} tokens${result.componentRecipes?` · ${result.componentRecipes.recipes.length} recipes`:""} · names, schemas and selected context validated. All contexts are checked before ZIP download.`;
 }catch(error){diagnostics.value=exportDiagnostics(error);status.value='Export blocked.';}
}
async function readBaseline(event:Event){const input=event.target as HTMLInputElement,file=input.files?.[0];if(!file)return;try{const parsed:unknown=parseTokenJson(await readTokenFile(file));if(!isObject(parsed))throw new Error('Baseline must be a DTCG token document.');assertValid(validateDocument(parsed));baseline.value=parsed;baselineName.value=file.name;}catch(error){diagnostics.value=exportDiagnostics(error);}finally{input.value='';}}
function downloadReport(){const url=URL.createObjectURL(new Blob([stableJson({feature:'alma-dtcg-validation',diagnostics:diagnostics.value.map(d=>({...d,blocksExport:d.severity==='error'}))})],{type:'application/json'})),link=document.createElement('a');link.href=url;link.download='alma-dtcg-validation.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),0);}
async function download(){
 const model=prepared.value;if(!model||blocked.value)return;const current=revision;controller=new AbortController();busy.value=true;status.value='Validating export…';
 try{
  await new Promise(resolve=>setTimeout(resolve,0));let bytes:Uint8Array|string,filename:string,mime:string;
  if(mode.value==='package'){
   const result=await buildPackage(model,{...options.value,timestamp:new Date().toISOString()},(done,total)=>{status.value=`Validating contexts · ${done}/${total}`;},controller.signal);bytes=result.zip;filename='alma-dtcg.zip';mime='application/zip';status.value=`${result.verification.combinations} contexts validated · ${result.manifest.counts.total.toLocaleString()} tokens${model.componentRecipes?` · ${model.componentRecipes.recipes.length} recipes`:""}.`;
  }else{
   const document=resolvePackage(model,context.value,aliasPolicy.value==='resolve'?'resolve':'preserve');
   bytes=stableJson(mode.value==='diff'?await buildDiff(document,baseline.value!):document);filename=mode.value==='diff'?'alma-dtcg-diff.json':'alma-resolved.tokens.json';mime='application/json';status.value='Selected context validated.';
  }
  if(current!==revision)return;
  const blob=new Blob([typeof bytes==='string'?bytes:bytes.slice().buffer as ArrayBuffer],{type:mime}),url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=filename;link.click();setTimeout(()=>URL.revokeObjectURL(url),0);status.value+=' Download ready.';
 }catch(error){if(current===revision){if(controller?.signal.aborted){status.value='Export cancelled. You can retry.';}else{diagnostics.value=exportDiagnostics(error);status.value='Export blocked.';}}}
 finally{busy.value=false;}
}
</script>

<template>
 <section class="dtcg-export" aria-label="DTCG 2025.10 export">
  <div class="specialized-settings">
   <Field label="Mode"><EnumTokenCell v-model="mode" :options="[{value:'package',label:'DTCG Package · ZIP'},{value:'resolved',label:'DTCG Resolved · JSON'},{value:'diff',label:'DTCG Diff · Alma feature'}]" label="DTCG mode"/></Field>
   <Field label="Namespace"><TextInput v-model="prefix" aria-label="Public token prefix"/></Field>
   <Field v-if="store.config.products.length" label="Products"><EnumTokenCell v-model="product" :options="[{value:'all',label:'All declared products'},...store.config.products.map(p=>({value:p.slug,label:p.name}))]" label="Export product"/></Field>
   <Field v-if="mode!=='package'" label="Aliases"><EnumTokenCell v-model="aliasPolicy" :options="[{value:'preserve',label:'Preserve references'},{value:'resolve',label:'Resolve to values'}]" label="Alias policy"/></Field>
  </div>
  <fieldset class="dtcg-layers"><legend>Token layers</legend><LabeledCheckbox v-for="layer in LAYERS" :key="layer" :model-value="layers.includes(layer)" :label="layer==='component'?'component + recipes':layer" :aria-label="'Include '+layer" @update:model-value="toggle(layer,$event)"/></fieldset>
  <p class="matrix-context">Dependencies of selected layers are included. Component recipes contain their token references and public names.</p>
  <div v-if="mode!=='package'&&prepared" class="specialized-settings"><Field v-for="(axis,name) in prepared.registry.axes" :key="name" :label="name==='appearance'?'Theme':String(name)"><EnumTokenCell v-model="context[name]" :options="axis.contexts.map(v=>({value:v,label:v}))" :label="'Export '+name"/></Field></div>
  <div v-if="mode==='diff'" class="matrix-tools"><Button size="sm" intent="action" treatment="subtle" @click="baselineInput?.click()">Choose baseline</Button><span>{{baselineName||'Select a resolved DTCG token document'}}</span><input ref="baselineInput" hidden type="file" accept=".json,application/json" aria-label="DTCG baseline" @change="readBaseline"/></div>
  <div class="matrix-tools"><Button size="sm" intent="accent" treatment="solid" :disabled="blocked" @click="download">Download {{mode==='package'?'ZIP':'JSON'}}</Button><Button v-if="busy" size="sm" intent="action" treatment="transparent" @click="controller?.abort()">Cancel</Button></div>
  <p role="status" aria-live="polite">{{status}}</p>
  <template v-if="prepared">
   <AccordionSection title="Public naming" size="sm" :default-expanded="true"><TextInput v-model="query" aria-label="Search public token names" placeholder="Find a token"/><div class="dtcg-name-table"><table><thead><tr><th>Source identity</th><th>Public name</th></tr></thead><tbody><tr v-for="[id,name] in names.slice(0,40)" :key="id"><td>{{id}}</td><td>{{name}}</td></tr></tbody></table></div><small>{{names.length.toLocaleString()}} matches · showing {{Math.min(names.length,40)}}. Complete mapping is included in naming-audit.json.</small></AccordionSection>
   <AccordionSection title="Output files" size="sm"><ul><li v-for="file in structure" :key="file">{{file}}</li></ul></AccordionSection>
  </template>
  <Text as="div" variant="body-sm" v-for="(d,index) in diagnostics.slice(0,30)" :key="index" :color="d.severity==='error'?'error':d.severity==='warning'?'warning':'info'" :role="d.severity==='error'?'alert':undefined"><strong>{{d.id}}</strong><span v-if="d.path"> → {{d.path}}</span><p>{{d.message}} {{d.correction}}</p></Text>
  <p v-if="diagnostics.length>30">{{diagnostics.length-30}} further diagnostics; complete report accompanies a valid package.</p>
  <Button v-if="diagnostics.some(d=>d.severity==='error')" size="sm" intent="action" treatment="subtle" @click="downloadReport">Download validation report</Button>
 </section>
</template>

<style scoped>
.dtcg-export{display:grid;gap:16px;min-width:0}.dtcg-layers{display:flex;gap:16px;flex-wrap:wrap;border:0;padding:0;margin:0}.dtcg-layers legend{margin-bottom:8px}.dtcg-name-table{overflow:auto;max-height:420px}.dtcg-name-table table{width:100%;border-collapse:collapse;font-size:12px}.dtcg-name-table th,.dtcg-name-table td{text-align:left;padding:8px;border-bottom:1px solid var(--app-color-border);overflow-wrap:anywhere;vertical-align:top}.dtcg-name-table td{min-width:220px}
</style>
