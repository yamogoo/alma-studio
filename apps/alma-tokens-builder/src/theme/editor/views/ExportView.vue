<template><Section as="div" layout="content" class="tb-view export-workspace"><div v-if="!workspace" class="matrix-tools"><EnumTokenCell v-model="tab" :options="[{value:'export',label:'Export'},{value:'import',label:'Import'}]" label="Data workflow"/></div>
 <template v-if="tab==='export'">
  <Field label="Export format"><EnumTokenCell v-model="format" :options="formatOptions" label="Export format"/></Field>
  <DtcgExportPanel v-if="format==='dtcg-public'" :active="active"/>
  <FigmaExportPanel v-else-if="format==='figma'" :active="active"/>
  <MaterialGeneratorPanel v-else-if="format==='md3'"/>
  <template v-else>
   <div class="specialized-settings">
    <Field label="Filename"><TextInput v-model="filename" aria-label="Export filename"/></Field>
    <Field v-if="styles" label="Prefix"><TextInput v-model="prefix" aria-label="CSS variable prefix"/></Field>
    <Field v-if="styles" label="Default appearance"><EnumTokenCell v-model="mode" :options="store.appearanceOptions" label="Stylesheet appearance"/></Field>
    <Field v-if="styles" label="Default geometry density"><EnumTokenCell v-model="density" :options="Object.keys(store.config.axes!.density).map(value=>({value,label:value}))" label="Stylesheet density"/></Field>
   </div>
   <p class="matrix-context">{{selected.detail}}</p>
   <ul class="export-includes"><li v-for="item in selected.includes" :key="item">{{item}}</li></ul>
   <div class="matrix-tools"><Button size="sm" intent="accent" treatment="solid" :disabled="!preview?.output" @click="download">Export {{selected.label}}</Button></div>
   <section v-if="preview?.output" :key="format" class="export-output" aria-label="Export preview">
    <AccordionSection :title="preview.output.length.toLocaleString()+' characters · '+filename" size="sm" spacing="none" :content-padding="false" :default-expanded="true">
     <Code class="export-syntax-preview" :code="preview.output.slice(0,24000)" :language="previewLanguage" :line-numbers="false"/>
     <small v-if="preview.output.length>24000">Preview truncated. The downloaded file contains the complete output.</small>
    </AccordionSection>
   </section>
   <Text v-if="preview?.error" as="div" variant="body-sm" color="error" role="alert">{{preview.error}}</Text>
  </template>
 </template>
 <template v-else-if="tab==='import'"><p class="matrix-context">Import an Alma DTCG system or token graph containing editable configuration. Plain token trees without editable configuration are not system imports.</p><Field class="export-file-label" label="JSON file"><Button size="sm" intent="action" treatment="subtle" aria-controls="alma-system-import" @click="importInput?.click()">Choose JSON file</Button><input ref="importInput" id="alma-system-import" hidden type="file" accept="application/json,.json" aria-label="Import system JSON file" @change="readImport"/></Field><p>Replacement workflow · merge is not supported by the importer.</p><section v-if="candidate" class="import-review"><Text as="h3" variant="title-sm">Review replacement · {{importFilename}}</Text><dl><dt>Foundation profile</dt><dd>{{summary!.profile.before}} → {{summary!.profile.after}}</dd><dt>Palettes</dt><dd>{{summary!.palettes.before}} → {{summary!.palettes.after}}</dd><dt>Semantic seeds</dt><dd>{{summary!.semanticSeeds.before}} → {{summary!.semanticSeeds.after}}</dd><dt>Modes / density</dt><dd>{{summary!.modes.join(', ')}} · {{summary!.density}}</dd><dt>Config schema</dt><dd>{{summary!.schema}}</dd></dl><p>Apply replaces the editable system and its included snapshot. Undo restores the prior editable system.</p><div class="matrix-tools"><Button size="sm" @click="applyImport">Replace editable system</Button><Button size="sm" intent="action" treatment="transparent" @click="candidate=undefined">Cancel import</Button></div></section></template>

 <Text as="div" variant="body-sm" v-if="error" color="error" role="alert">{{error}}</Text><p v-if="message" role="status">{{message}}</p>
 </Section></template>
<script setup lang="ts">
import {readTokenFile} from "../import-safety";
import MaterialGeneratorPanel from '../components/MaterialGeneratorPanel.vue';
import {Text,Section,AccordionSection,Field,Button,TextInput,Code,dsPrefix} from '@alma-tokens/ds-vue';



import DtcgExportPanel from '../components/workspace/DtcgExportPanel.vue';
import FigmaExportPanel from '../components/workspace/FigmaExportPanel.vue';
import{computed,ref,watch}from 'vue';import EnumTokenCell from '../components/token-editor/EnumTokenCell.vue';import{useThemeBuilderStore}from '../store';import{EXPORT_FORMATS,prepareExport,prepareImport,importSummary,type ExportFormat}from '../export-workspace';import type{ThemeBuilderConfig}from '../domain';
const props=defineProps<{workspace?:boolean}>();const importInput=ref<HTMLInputElement>();const store=useThemeBuilderStore(),tab=ref('export'),format=ref<ExportFormat|'dtcg-public'|'figma'|'md3'>('dtcg-public'),filename=ref<string>(EXPORT_FORMATS[0].filename),mode=ref(store.previewAppearance),prefix=ref(dsPrefix),density=ref(store.config.axes!.selection.density),error=ref(''),message=ref(''),candidate=ref<ThemeBuilderConfig>(),importFilename=ref('');let importRevision=0;
const formatOptions=[{value:'dtcg-public',label:'DTCG 2025.10'},{value:'figma',label:'Figma Variables'},{value:'md3',label:'Material Design 3'},...EXPORT_FORMATS.filter(item=>item.id!=='document').map(item=>({value:item.id,label:item.label}))];
const selected=computed(()=>EXPORT_FORMATS.find(item=>item.id===format.value)??EXPORT_FORMATS[0]),styles=computed(()=>format.value==='css'||format.value==='scss'||format.value==='typescript'),summary=computed(()=>candidate.value?importSummary(store.config,candidate.value):undefined);
const previewLanguage=computed(()=>format.value==='css'||format.value==='scss'||format.value==='typescript'?format.value:format.value==='composition'?'markdown':'json');
const active=computed(()=>tab.value==='export'&&(!props.workspace||store.step==='export'));
const preview=computed(()=>{
 const choice=format.value;
 if(!active.value||choice==='dtcg-public'||choice==='figma'||choice==='md3')return;
 try{return{output:prepareExport(store.config,choice,mode.value,density.value,prefix.value)};}
 catch(e){return{error:e instanceof Error?e.message:String(e)};}
});
watch(format,()=>{filename.value=selected.value.filename;error.value='';message.value='';});
watch(preview,value=>{if(value?.error)diagnose('export',value.error);else clearDiagnostic('export');});
function diagnose(category:'import'|'export',text:string){window.dispatchEvent(new CustomEvent('alma:diagnostic',{detail:{id:'workflow-'+category,severity:'error',category,path:category==='import'?importFilename.value:filename.value,message:text}}))}
function clearDiagnostic(category:'import'|'export'){window.dispatchEvent(new CustomEvent('alma:diagnostic',{detail:{id:'workflow-'+category,clear:true}}))}
function download(){try{if(!filename.value.trim()||/[\\/]/.test(filename.value))throw new Error('Enter a filename without directory separators.');const text=preview.value?.output;if(!text)return;const url=URL.createObjectURL(new Blob([text],{type:selected.value.mime})),link=document.createElement('a');link.href=url;link.download=filename.value;link.click();window.setTimeout(()=>URL.revokeObjectURL(url),0);clearDiagnostic('export');error.value='';message.value=`Exported ${filename.value}.`;}catch(e){error.value=e instanceof Error?e.message:String(e);diagnose('export',error.value);}}
async function readImport(event:Event){const input=event.target as HTMLInputElement,file=input.files?.[0],revision=++importRevision;candidate.value=undefined;error.value='';message.value='';if(!file)return;importFilename.value=file.name;try{const next=prepareImport(await readTokenFile(file));if(revision===importRevision){candidate.value=next;clearDiagnostic('import');message.value='File validated. Review the replacement before applying.'}}catch(e){if(revision===importRevision){error.value=e instanceof Error?e.message:String(e);diagnose('import',error.value)}}finally{input.value=''}}
function applyImport(){if(!candidate.value)return;store.replaceEditableConfig(candidate.value);candidate.value=undefined;message.value='Editable system replaced locally. Review the resolved values before exporting.';window.dispatchEvent(new CustomEvent('alma:diagnostic',{detail:{id:'workflow-import',clear:true}}))}
defineExpose({navigation:[{id:'export',label:'Export'},{id:'import',label:'Import'}],selection:tab,navigate:(id:string)=>{if(['export','import'].includes(id))tab.value=id},preview:computed(()=>({entity:format.value,label:formatOptions.find(option=>option.value===format.value)?.label??selected.value.label}))});
</script>
