<template><Section as="div" layout="content" class="tb-view export-workspace"><div v-if="!workspace" class="matrix-tools"><EnumTokenCell v-model="tab" :options="[{value:'export',label:'Export'},{value:'import',label:'Import'}]" label="Data workflow"/></div>
 <template v-if="tab==='export'">
  <div class="matrix-tools" v-if="store.project&&store.project.output!=='Legacy'">
   <strong>{{store.project.output}}</strong>
   <EnumTokenCell v-if="outputTargets.length&&registryKind&&!web" :model-value="outputTarget" :options="outputTargets" label="Export target" @update:model-value="pickedTarget=$event"/>
   <span v-else-if="web">{{outputTargets.map(t=>t.label).join(' · ')}}</span>
   <Button size="sm" intent="neutral" treatment="transparent" @click="store.openSettings('Output')">Output settings</Button>
  </div>
  <Field label="Export format"><EnumTokenCell v-model="format" :options="formatOptions" label="Export format"/></Field>
  <LabeledCheckbox v-if="format==='css'" v-model="bundle" label="Web package (ZIP)"/>
  <template v-if="web">
   <Field v-if="layers.semantic || layers.themes" label="Color output"><EnumTokenCell v-model="colorMode" :options="colorModes" label="Color output"/></Field>
   <Field label="Preset"><EnumTokenCell v-model="preset" :options="presets" label="Web package preset"/></Field>
   <div class="export-workspace__themes" role="group" aria-label="Export layers">
    <LabeledCheckbox v-for="(label,key) in layerLabels" :key="key" v-model="layers[key]" :disabled="locked(key)" :label="label"/>
   </div>
   <template v-if="layers.components || layers.recipes">
    <LabeledCheckbox v-model="allComponents" label="All components"/>
    <div v-if="!allComponents" class="export-workspace__themes" role="group" aria-label="Selected components">
     <LabeledCheckbox v-for="id in recipeIds" :key="id" :label="id" :model-value="picked.includes(id)" @update:model-value="toggleRecipe(id,$event)"/>
    </div>
   </template>
   <Text as="p" variant="body-sm">Semantic tokens include required foundations. Component CSS needs matching tokens on the page.</Text>
  </template>
  <div v-if="supportsContrast" class="export-workspace__themes" role="group" aria-label="Themes to export">
   <Text variant="label-md">Themes</Text>
   <LabeledCheckbox v-for="theme in themeExport.groups" :key="theme.id" :label="theme.label" :model-value="themeExport.checked(theme.id)" :disabled="themeExport.locked(theme.id)" @update:model-value="themeExport.toggle(theme.id,$event)"/>
  </div>
  <Text v-if="format==='graph'" as="p" variant="body-sm">Only selected variants are generated. The editable configuration keeps every theme for re-import.</Text>
  <LabeledCheckbox v-if="supportsContrast" v-model="contrast" :label="`Contrast · Include a ${CONTRAST_MINIMUM}:1 variant of each selected theme`"/>
  <ExportFacetSelector v-if="registryKind&&registry" v-model="excludedFacets" :registry="registry"/>
  <Text v-else-if="registryKind&&registryError&&format!=='dtcg-public'" as="p" variant="body-sm" color="error" role="alert">{{registryError instanceof Error?registryError.message:String(registryError)}}</Text>
  <Text v-else-if="registryKind&&!registryError" as="p" variant="body-sm" role="status">Preparing export facets…</Text>
  <DtcgExportPanel v-if="format==='dtcg-public'" :active="active" :registry="registry" :registry-error="registryError" :selection="selection"/>
  <FigmaExportPanel v-else-if="format==='figma'" :active="active" :registry="registry" :selection="selection"/>
  <template v-else>
   <div class="specialized-settings">
    <Field label="Filename"><TextInput v-model="filename" aria-label="Export filename"/></Field>
    <Field v-if="styles" label="Prefix"><TextInput v-model="prefix" aria-label="CSS variable prefix"/></Field>
    <Field v-if="styles" label="Default appearance"><EnumTokenCell v-model="mode" :options="themeExport.appearances" label="Stylesheet appearance"/></Field>
    <Field v-if="styles" label="Default geometry density"><EnumTokenCell v-model="density" :options="Object.keys(store.config.axes!.density).map(value=>({value,label:value}))" label="Stylesheet density"/></Field>
   </div>
   <div v-if="web" class="matrix-tools">
    <Button size="sm" intent="accent" treatment="solid" :disabled="packing || !registry" @click="downloadPackage">{{ packing ? 'Preparing package…' : 'Export Web package' }}</Button>
   </div>
   <template v-else>
   <p class="matrix-context">{{selected.detail}}</p>
   <ul class="export-includes"><li v-for="item in selected.includes" :key="item">{{item}}</li></ul>
   <div class="matrix-tools"><Button size="sm" intent="accent" treatment="solid" :disabled="!preview?.output" @click="download">Export {{selected.label}}</Button></div>
   <section v-if="preview?.output" :key="format" class="export-output" aria-label="Export preview">
    <AccordionSection :title="'Export preview · '+preview.output.length.toLocaleString()+' characters'" size="sm" spacing="none" :content-padding="false" :default-expanded="true">
     <Code class="export-syntax-preview" :code="preview.output.slice(0,24000)" :copy-code="preview.output" :title="filename" copy-label="Copy full export" :language="previewLanguage" :line-numbers="false"/>
     <small v-if="preview.output.length>24000">Preview truncated. The downloaded file contains the complete output.</small>
    </AccordionSection>
   </section>
   <Text v-if="preview?.error" as="div" variant="body-sm" color="error" role="alert">{{preview.error}}</Text>
   </template>
  </template>
 </template>
 <template v-else-if="tab==='import'">
  <Field label="Import action"><EnumTokenCell v-model="importAction" :options="[{value:'sync',label:'Sync Figma tokens'},{value:'replace',label:'Replace editable system'}]" label="Import action"/></Field>
  <FigmaSyncPanel v-if="importAction==='sync'"/>
  <template v-else><p class="matrix-context">Import an Alma DTCG system or token graph containing editable configuration. Plain token trees without editable configuration are not system imports.</p><Field class="export-file-label" label="JSON file"><Button size="sm" intent="action" treatment="subtle" aria-controls="alma-system-import" @click="importInput?.click()">Choose JSON file</Button><input ref="importInput" id="alma-system-import" hidden type="file" accept="application/json,.json" aria-label="Import system JSON file" @change="readImport"/></Field><p>Replacement workflow · merge is not supported by the importer.</p><section v-if="candidate" class="import-review"><Text as="h3" variant="title-sm">Review replacement · {{importFilename}}</Text><dl><dt>Foundation profile</dt><dd>{{summary!.profile.before}} → {{summary!.profile.after}}</dd><dt>Palettes</dt><dd>{{summary!.palettes.before}} → {{summary!.palettes.after}}</dd><dt>Semantic seeds</dt><dd>{{summary!.semanticSeeds.before}} → {{summary!.semanticSeeds.after}}</dd><dt>Modes / density</dt><dd>{{summary!.modes.join(', ')}} · {{summary!.density}}</dd><dt>Config schema</dt><dd>{{summary!.schema}}</dd></dl><p>Apply replaces the editable system and its included snapshot. Undo restores the prior editable system.</p><div class="matrix-tools"><Button size="sm" @click="applyImport">Replace editable system</Button><Button size="sm" intent="action" treatment="transparent" @click="candidate=undefined">Cancel import</Button></div></section></template></template>

 <Text as="div" variant="body-sm" v-if="error" color="error" role="alert">{{error}}</Text><p v-if="message" role="status">{{message}}</p>
 </Section></template>
<script setup lang="ts">
import {readTokenFile} from "../importSafety";
import {useThemeExport} from '../themeExport';
import {CONTRAST_MINIMUM} from '../contrastAppearance';
import {LabeledCheckbox,Text,Section,AccordionSection,Field,Button,TextInput,Code,dsPrefix} from '@alma-tokens/ds-vue';



import FigmaSyncPanel from '../components/workspace/FigmaSyncPanel.vue';
import DtcgExportPanel from '../components/workspace/DtcgExportPanel.vue';
import FigmaExportPanel from '../components/workspace/FigmaExportPanel.vue';
import ExportFacetSelector from '../components/workspace/ExportFacetSelector.vue';
import {requestService,serviceMessage,type FacetSummary,type ExportSelection} from '../services';
import{computed,ref,shallowRef,toRef,watch}from 'vue';import EnumTokenCell from '../components/token-editor/EnumTokenCell.vue';import{useThemeBuilderStore}from '../store';import{EXPORT_FORMATS,EXPORT_FORMAT_OPTIONS,importSummary}from '../exportWorkspace';import type{ThemeBuilderConfig}from '../domain';
const props=defineProps<{workspace?:boolean}>();const importInput=ref<HTMLInputElement>();const store=useThemeBuilderStore(),tab=ref('export');
const settings=store.projectSettings;
const format=toRef(settings,'format','dtcg-public');
const filename=toRef(settings,'filename',EXPORT_FORMATS[0].filename);
const mode=toRef(settings,'appearance',store.previewAppearance);
const prefix=toRef(settings,'prefix',dsPrefix);
const density=toRef(settings,'density',store.config.axes!.selection.density);
const error=ref(''),message=ref(''),candidate=ref<ThemeBuilderConfig>(),importFilename=ref('');let importRevision=0;
const formatOptions=EXPORT_FORMAT_OPTIONS;
const themeExport=useThemeExport();
watch(()=>themeExport.appearances,options=>{
 if(options.some(option=>option.value===mode.value))return;
 const modes=store.config.axes!.appearance;
 const colorMode=modes[mode.value]?.colorMode??store.previewMode;
 mode.value=options.find(option=>modes[option.value].colorMode===colorMode)?.value??options[0].value;
},{immediate:true});
const importAction=ref('sync');
watch(importAction,()=>{importRevision++;candidate.value=undefined;message.value='';error.value='';clearDiagnostic('import');});
const selected=computed(()=>EXPORT_FORMATS.find(item=>item.id===format.value)??EXPORT_FORMATS[0]),styles=computed(()=>format.value==='css'||format.value==='scss'||format.value==='typescript'),summary=computed(()=>candidate.value?importSummary(store.config,candidate.value):undefined);
const previewLanguage=computed(()=>format.value==='css'||format.value==='scss'||format.value==='typescript'?format.value:format.value==='composition'?'markdown':'json');
const active=computed(()=>tab.value==='export'&&(!props.workspace||store.step==='export'));
const contrast=toRef(settings,'contrast',false);
const supportsContrast=computed(()=>styles.value||['graph','dtcg-public','figma'].includes(format.value));
const includeContrast=computed(()=>supportsContrast.value&&contrast.value);
const registry=shallowRef<FacetSummary>(),registryError=shallowRef<unknown>(),excludedFacets=toRef(settings,'excludedFacets',{});
const registryKind=computed(()=>format.value==='figma'?'srgb-linked':format.value==='dtcg-public'||styles.value||format.value==='component-recipes'?'oklch':undefined);
const pickedTarget=ref('');
const outputTargets=computed(()=>store.project?.output==='Targeted'
 ?store.project.targets.filter(t=>t.enabled&&store.project?.outputIds?.includes(t.id)).map(t=>({value:t.id,label:t.name})) :[]);
const outputTarget=computed(()=>outputTargets.value.find(t=>t.value===pickedTarget.value)?.value??
 outputTargets.value.find(t=>t.value===store.project?.defaultTargetId)?.value??outputTargets.value[0]?.value??'');
const selection=computed<ExportSelection>(()=>({
 appearanceIds:supportsContrast.value?themeExport.appearances.map(option=>option.value):undefined,
 config:store.config,targetId:registryKind.value?outputTarget.value||undefined:undefined,contrast:includeContrast.value,figma:registryKind.value==='srgb-linked',excludedFacets:excludedFacets.value,
}));
watch([selection,registryKind,active],([input,kind,enabled],_,onCleanup)=>{
 registryError.value=undefined;
 if(!kind||!enabled){registry.value=undefined;return;}
 const controller=new AbortController();
 const timer=setTimeout(async ()=>{
  try {
   const next=await requestService('facets',input,controller.signal);
   if(!controller.signal.aborted)registry.value=next;
  }catch(cause){if(!controller.signal.aborted){registry.value=undefined;registryError.value=cause;}}
 },120);
 onCleanup(()=>{clearTimeout(timer);controller.abort();});
},{deep:true,immediate:true});

const colorModes=['Static','Referenced','Runtime'].map(label=>({value:label.toLowerCase(),label}));
const colorMode=ref<'static'|'referenced'|'runtime'>('referenced');
const bundle=ref(false), web=computed(()=>bundle.value && format.value==='css'), packing=ref(false);
const presets=['Tokens only','Tokens + Themes','Recipes only','Selected components','Full Design System'].map(label=>({value:label,label}));
const preset=ref('Full Design System');
const layerLabels={foundations:'Foundations',semantic:'Semantic tokens',themes:'Themes',recipes:'Recipes JSON',components:'Component CSS',overrides:'Component overrides'};
const layers=ref({foundations:true,semantic:true,themes:true,recipes:true,components:true,overrides:true});
const allComponents=ref(true),picked=ref(['Button']);
const recipeIds=computed(()=>registry.value?.groups.find(group=>group.id==='recipe')?.values ?? []);
function toggleRecipe(id:string,checked:boolean){picked.value=checked?[...picked.value,id]:picked.value.filter(name=>name!==id)}
function locked(key:keyof typeof layerLabels){
 return (key==='foundations' && (layers.value.semantic || layers.value.themes)) ||
   (key==='semantic' && layers.value.themes) || (key==='components' && layers.value.overrides);
}
watch(layers,value=>{
 if(value.themes)value.semantic=true;
 if(value.semantic)value.foundations=true;
 if(value.overrides)value.components=true;
},{deep:true});
watch(preset,value=>{
 const full=value==='Full Design System', selected=value==='Selected components';
 const tokens=value!=='Recipes only';
 layers.value={foundations:tokens,semantic:tokens,themes:tokens&&value!=='Tokens only',recipes:full||!tokens,components:full||selected,overrides:full||selected};
 allComponents.value=!selected;
});
watch(web,value=>{filename.value=value?'alma.zip':selected.value.filename;});
async function downloadPackage(){
 error.value='';packing.value=true;
 try {
  if(!filename.value.trim()||/[\/]/.test(filename.value))throw Error('Enter a filename without directory separators.');
  const blob=await requestService('web',{...selection.value,prefix:prefix.value,appearance:mode.value,density:density.value,
    selection:{...layers.value,colorMode:layers.value.semantic || layers.value.themes ? colorMode.value : undefined,selected:allComponents.value?undefined:picked.value}});
  const link=document.createElement('a');
  link.href=URL.createObjectURL(blob);link.download=filename.value;link.click();
  window.setTimeout(()=>URL.revokeObjectURL(link.href),0);
 }catch(cause){error.value=serviceMessage(cause)}finally{packing.value=false}
}
const preview=shallowRef<{output?:string;error?:string}>();
watch([selection,format,mode,density,prefix,active,web],([input,choice,appearance,density,prefix,enabled],_,onCleanup)=>{
 preview.value=undefined;
 if(!enabled||web.value||choice==='dtcg-public'||choice==='figma')return;
 const controller=new AbortController();
 const timer=setTimeout(async ()=>{
  try{
   const output=await requestService('export',{...input,format:choice,appearance,density,prefix},controller.signal);
   if(!controller.signal.aborted)preview.value={output};
  }catch(e){if(!controller.signal.aborted)preview.value={error:serviceMessage(e)};}
 },150);
 onCleanup(()=>{clearTimeout(timer);controller.abort();});
},{deep:true,immediate:true});
watch(format,()=>{filename.value=selected.value.filename;error.value='';message.value='';});
watch(preview,value=>{if(value?.error)diagnose('export',value.error);else clearDiagnostic('export');});
function diagnose(category:'import'|'export',text:string){window.dispatchEvent(new CustomEvent('alma:diagnostic',{detail:{id:'workflow-'+category,severity:'error',category,path:category==='import'?importFilename.value:filename.value,message:text}}))}
function clearDiagnostic(category:'import'|'export'){window.dispatchEvent(new CustomEvent('alma:diagnostic',{detail:{id:'workflow-'+category,clear:true}}))}
function download(){try{if(!filename.value.trim()||/[\\/]/.test(filename.value))throw new Error('Enter a filename without directory separators.');const text=preview.value?.output;if(!text)return;const url=URL.createObjectURL(new Blob([text],{type:selected.value.mime})),link=document.createElement('a');link.href=url;link.download=filename.value;link.click();window.setTimeout(()=>URL.revokeObjectURL(url),0);clearDiagnostic('export');error.value='';message.value=`Exported ${filename.value}.`;}catch(e){error.value=e instanceof Error?e.message:String(e);diagnose('export',error.value);}}
async function readImport(event:Event){const input=event.target as HTMLInputElement,file=input.files?.[0],revision=++importRevision;candidate.value=undefined;error.value='';message.value='';if(!file)return;importFilename.value=file.name;try{const next=await requestService('import',{raw:await readTokenFile(file)});if(revision===importRevision){candidate.value=next;clearDiagnostic('import');message.value='File validated. Review the replacement before applying.'}}catch(e){if(revision===importRevision){error.value=e instanceof Error?e.message:String(e);diagnose('import',error.value)}}finally{input.value=''}}
function applyImport(){if(!candidate.value)return;store.replaceEditableConfig(candidate.value);candidate.value=undefined;message.value='Editable system replaced locally. Review the resolved values before exporting.';window.dispatchEvent(new CustomEvent('alma:diagnostic',{detail:{id:'workflow-import',clear:true}}))}
defineExpose({navigation:[{id:'export',label:'Export'},{id:'import',label:'Import'}],selection:tab,navigate:(id:string)=>{if(['export','import'].includes(id))tab.value=id},preview:computed(()=>({entity:format.value,label:formatOptions.find(option=>option.value===format.value)?.label??selected.value.label}))});
</script>
