<script setup lang="ts">
import {parseTokenJson,readTokenFile} from "../../importSafety";
import {useThemeBuilderStore} from '../../store';
import {computed,ref,shallowRef,toRef,watch,onBeforeUnmount} from 'vue';
import {Field,TextInput,Button,Text,AccordionSection} from '@alma-tokens/ds-vue';
import EnumTokenCell from '../token-editor/EnumTokenCell.vue';
import {requestService,serviceDiagnostics,type FacetSummary,type PackageSummary,type ExportSelection} from '../../services';
import {isObject,type Document,type Diagnostic} from '../../dtcg/types';

const props=withDefaults(defineProps<{active?:boolean;registry?:FacetSummary;registryError?:unknown;selection:ExportSelection}>(),{active:true});
const settings=useThemeBuilderStore().projectSettings;
const mode=toRef(settings,'dtcgMode','package'),prefix=toRef(settings,'dtcgPrefix','alma'),aliasPolicy=toRef(settings,'aliasPolicy','preserve');
const context=toRef(settings,'dtcgContext',{}),query=ref(''),busy=ref(false),status=ref(''),diagnostics=shallowRef<Diagnostic[]>([]),prepared=shallowRef<PackageSummary>(),baseline=shallowRef<Document>(),baselineName=ref(''),baselineInput=ref<HTMLInputElement>();
let revision=0;
let controller:AbortController|undefined;
const options=computed(()=>({...props.selection,prefix:prefix.value}));
const names=computed(()=>prepared.value?prepared.value.names.filter(([id,path])=>(id+' '+path).toLowerCase().includes(query.value.toLowerCase())):[]);
const blocked=computed(()=>busy.value||!prepared.value||diagnostics.value.some(d=>d.severity==='error')||(mode.value==='diff'&&!baseline.value));
const structure=computed(()=>!prepared.value?[]:mode.value==='package'?prepared.value.files:[mode.value==='diff'?'alma-dtcg-diff.json':'alma-resolved.tokens.json']);
watch([()=>props.registry,options,()=>props.active,()=>props.registryError],([registry,input,active,registryError],_,onCleanup)=>{
 revision++;controller?.abort();prepared.value=undefined;diagnostics.value=[];
 if(!active){status.value='';return;}
 if(registryError){diagnostics.value=serviceDiagnostics(registryError);status.value='Export blocked.';return;}
 if(!registry){status.value='';return;}
 status.value='Preparing export preview…';
 const task=new AbortController();
 const timer=setTimeout(async ()=>{
  try {
   const result=await requestService('inspect',{...input,context:context.value},task.signal);
   if(task.signal.aborted)return;
   context.value=result.context;prepared.value=result;diagnostics.value=result.diagnostics;
   status.value=`${result.total.toLocaleString()} tokens${result.recipes?` · ${result.recipes} recipes`:""} · names, schemas and selected context validated. All contexts are checked before ZIP download.`;
  }catch(error){if(!task.signal.aborted){diagnostics.value=serviceDiagnostics(error);status.value='Export blocked.';}}
 },120);
 onCleanup(()=>{clearTimeout(timer);task.abort();});
},{immediate:true,deep:true});
watch([mode,aliasPolicy,context,baseline],()=>{revision++;controller?.abort();},{deep:true});
onBeforeUnmount(()=>{revision++;controller?.abort();});
async function readBaseline(event:Event){const input=event.target as HTMLInputElement,file=input.files?.[0];if(!file)return;try{const parsed:unknown=parseTokenJson(await readTokenFile(file));if(!isObject(parsed))throw new Error('Baseline must be a DTCG token document.');await requestService('baseline',{document:parsed});baseline.value=parsed;baselineName.value=file.name;}catch(error){diagnostics.value=serviceDiagnostics(error);}finally{input.value='';}}
function downloadReport(){const url=URL.createObjectURL(new Blob([JSON.stringify({feature:'alma-dtcg-validation',diagnostics:diagnostics.value.map(d=>({...d,blocksExport:d.severity==='error'}))})],{type:'application/json'})),link=document.createElement('a');link.href=url;link.download='alma-dtcg-validation.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),0);}
async function download(){
 const model=prepared.value;if(!model||blocked.value)return;const current=revision;controller=new AbortController();busy.value=true;status.value='Validating export…';
 try{
  const blob=await requestService('download',{
   ...options.value,mode:mode.value,context:context.value,resolve:aliasPolicy.value==='resolve',
   baseline:mode.value==='diff'?baseline.value:undefined,
  },controller.signal);
  if(current!==revision)return;
  const filename=mode.value==='package'?'alma-dtcg.zip':mode.value==='diff'?'alma-dtcg-diff.json':'alma-resolved.tokens.json';
  status.value=mode.value==='package'?'All contexts validated.':'Selected context validated.';
  const url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=filename;link.click();setTimeout(()=>URL.revokeObjectURL(url),0);status.value+=' Download ready.';
 }catch(error){if(current===revision){if(controller?.signal.aborted){status.value='Export cancelled. You can retry.';}else{diagnostics.value=serviceDiagnostics(error);status.value='Export blocked.';}}}
 finally{busy.value=false;}
}
</script>

<template>
 <section class="dtcg-export" aria-label="DTCG 2025.10 export">
  <div class="specialized-settings">
   <Field label="Mode"><EnumTokenCell v-model="mode" :options="[{value:'package',label:'DTCG Package · ZIP'},{value:'resolved',label:'DTCG Resolved · JSON'},{value:'diff',label:'DTCG Diff · Alma feature'}]" label="DTCG mode"/></Field>
   <Field label="Namespace"><TextInput v-model="prefix" aria-label="Public token prefix"/></Field>
   <Field v-if="mode!=='package'" label="Aliases"><EnumTokenCell v-model="aliasPolicy" :options="[{value:'preserve',label:'Preserve references'},{value:'resolve',label:'Resolve to values'}]" label="Alias policy"/></Field>
  </div>
  <div v-if="mode!=='package'&&prepared" class="specialized-settings"><Field v-for="(axis,name) in prepared.axes" :key="name" :label="name==='appearance'?'Theme':String(name)"><EnumTokenCell v-model="context[name]" :options="axis.contexts.map(v=>({value:v,label:v}))" :label="'Export '+name"/></Field></div>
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
.dtcg-export{display:grid;gap:16px;min-width:0}.dtcg-name-table{overflow:auto;max-height:420px}.dtcg-name-table table{width:100%;border-collapse:collapse;font-size:12px}.dtcg-name-table th,.dtcg-name-table td{text-align:left;padding:8px;border-bottom:1px solid var(--app-color-border);overflow-wrap:anywhere;vertical-align:top}.dtcg-name-table td{min-width:220px}
</style>
