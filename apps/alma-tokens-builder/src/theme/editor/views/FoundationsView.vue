<template><Section as="div" layout="content" class="tb-view tb-foundations specialized-editor">
 <div class="token-editor-layout has-archetype-navigation">
  <nav ref="navigation" class="token-editor-navigation token-editor-archetypes" aria-label="Foundation modules">
   <h2><Text variant="subhead-sm" color="primary">Modules</Text></h2>
   <Button v-for="module in modules" :key="module.id" class="token-editor-archetype" size="sm" intent="action" treatment="transparent"
     :aria-current="activeModule?.id===module.id?'page':undefined" @click="chooseModule(module.id)">{{module.label}}</Button>
  </nav>
  <div ref="content" class="token-editor-content foundation-content">
 <DocumentationTabs v-model="editorSection" :documentation="activeModule ? documentation : undefined" label="Foundation editor sections">
 <div class="matrix-tools"><TextInput v-model="query" placeholder="Find a step" aria-label="Search foundation steps"/><Button size="sm" intent="action" :treatment="modifiedOnly?'subtle':'transparent'" :aria-pressed="modifiedOnly" @click="modifiedOnly=!modifiedOnly">Customized <span>{{customizedCount}}</span></Button></div>
 <div class="specialized-settings"><Field v-if="activeModule?.id==='spacing'" label="Spacing base"><NumericTokenCell v-model="spacingBase" :min="0.000001" aria-label="Spacing base"/></Field><Field v-if="activeModule?.id==='sizing'" label="Sizing base"><NumericTokenCell v-model="sizingBase" :min="0.000001" aria-label="Sizing base"/></Field><Field v-if="activeModule?.id==='elevation'" label="Intensity"><EnumTokenCell v-model="store.config.foundations.elevation" :options="elevations" label="Elevation intensity"/></Field></div>
 <p v-if="officialRanges[activeModule?.id??'']" class="matrix-context">{{officialRanges[activeModule!.id]}}</p><p v-for="error in errors" :key="error" class="specialized-error" role="alert">{{error}}</p>
 <section v-if="activeModule?.id==='opacity'" class="specialized-config"><AccordionSection :title="'Alpha calibration generator · '+(store.config.foundations.alphaSteps.length)+' steps'" size="sm" spacing="none" :content-padding="false"><div class="matrix-tools"><Field label="Alpha calibration preset"><EnumTokenCell v-model="alphaPreset" :options="alphaPresetOptions" label="Foundation alpha preset"/></Field><Button size="sm" intent="action" treatment="transparent" @click="addAlpha">Add opacity step</Button></div><div class="specialized-alpha"><Field v-for="(value,index) in store.config.foundations.alphaSteps" :key="index" :label="'Step '+(index)"><NumericTokenCell :model-value="value" :min="0" :max="100" unit="%" :aria-label="`Opacity step ${index+1}`" @update:model-value="updateAlpha(index,$event)"/><Button size="sm" intent="action" treatment="transparent" :disabled="store.config.foundations.alphaSteps.length<=2" @click="removeAlpha(index)">Remove step</Button></Field></div></AccordionSection></section>
 <div class="matrix-scroll" @keydown="keyboard"><table class="token-matrix foundation-scale"><thead><tr><th>Step</th><th>Value <small>{{unit}}</small></th><th>{{ordered?'Range':'Preview'}}</th></tr></thead><tbody><tr v-for="token in filteredItems" :key="token.name" :data-workspace-token="token.name" @focusin="previewPath=token.name" @click="previewPath=token.name"><th><code>{{token.name}}</code></th><td><NumericTokenCell :model-value="token.value" :unit="unit" :min="token.kind==='zIndex'?undefined:0" :max="token.kind==='opacity'?1:undefined" :validate="value=>validateThreshold(token.name,value)" :aria-label="token.name" :status="store.config.foundations.values?.[token.name]!==undefined?'overridden':'inherited'" :resettable="store.config.foundations.values?.[token.name]!==undefined" @update:model-value="setPrimitive(token.name,$event)" @reset="delete store.config.foundations.values![token.name]"/></td><td><template v-if="ordered"><RangeBar :min="0" :max="scaleMax*1.15" :start="token.value" :end="Math.max(token.value,rangeEnd(token))" :aria-label="token.name+' responsive range'"/><small>{{formatTokenValue(token.value,'px')}} → {{formatTokenValue(rangeEnd(token),'px')}}{{rangeEnd(token)>scaleMax?' · open upper range (preview)':''}}</small></template><div v-else-if="['radius','roundness'].includes(token.kind)" class="foundation-radius-sample" :style="{borderRadius:Math.max(0,token.value)+'px'}"/><div v-else-if="['stroke','strokeWidth'].includes(token.kind)" class="foundation-line-sample" :style="{borderTopWidth:Math.max(0,token.value)+'px'}"/><ElevationSample v-else-if="token.kind==='elevation'" class="foundation-layer-sample" :foundation="token.name"/><div v-else-if="token.kind==='zIndex'" class="foundation-order-sample" :style="{marginInlineStart:Math.max(0,Math.min(60,token.value/scaleMax*60))+'%'}">Layer {{token.value}}</div><div v-else-if="token.kind==='sizing'" class="foundation-box-sample" :style="{width:previewWidth(token)}"/><ScaleBar v-else :min="0" :max="scaleMax" :value="token.value" :aria-label="token.name+' scale'"/></td></tr></tbody></table></div><p v-if="!filteredItems.length" class="matrix-empty">No steps found. <Button v-if="query||modifiedOnly" size="sm" intent="action" treatment="transparent" @click="query='';modifiedOnly=false">Show all steps</Button></p>
 </DocumentationTabs>
  </div>
 </div>
 </Section></template>
<script setup lang="ts">
import DocumentationTabs from '../documentation/DocumentationTabs.vue';
import {foundationDocumentation} from '../documentation/tokenDocumentation';
import {Section,AccordionSection,Field,Button,RangeBar,ScaleBar,Text,TextInput} from '@alma-tokens/ds-vue';


import ElevationSample from '../components/ElevationSample.vue';
import {computed, nextTick, ref, useTemplateRef} from 'vue';
import NumericTokenCell from '../components/token-editor/NumericTokenCell.vue';import EnumTokenCell from '../components/token-editor/EnumTokenCell.vue';import{useThemeBuilderStore}from '../store';import{formatTokenValue}from '../tokenAuthoring';import{foundationUnit,thresholdProblem}from '../specializedEditors';import type{FoundationToken}from '../domain';
const store=useThemeBuilderStore();
const emit=defineEmits<{navigated:[]}>();
const navigation=useTemplateRef<HTMLElement>('navigation');
const content=useTemplateRef<HTMLElement>('content');
const editorSection=ref('setup');
const previewPath=ref('');const selectedModule=ref("breakpoint");
const moduleOrder=["breakpoint","container","spacing","sizing","radius","roundness","strokeWidth","stroke","blur","elevation","zIndex"];
const modules=computed(()=>{
 const available=Object.keys(groups.value);
 const ordered=[...moduleOrder.filter(id=>available.includes(id)),...available.filter(id=>!moduleOrder.includes(id))];
 return ordered.map(id=>({id,items:groups.value[id]??[],label:groupLabel(id)}));
});
const activeModule=computed(()=>modules.value.find(module=>module.id===selectedModule.value)??modules.value[0]);
const scaleMax=computed(()=>Math.max(1,...(activeModule.value?.items??[]).map(item=>item.value)));
async function selectModule(id:string) {
 editorSection.value='setup';
 selectedModule.value=id;
 previewPath.value='';
 await nextTick();
 content.value?.scrollTo({top:0});
 navigation.value?.querySelector('[aria-current="page"]')?.scrollIntoView({block:'nearest',inline:'nearest'});
}
async function chooseModule(id:string) {
 await selectModule(id);
 emit('navigated');
}
async function reveal(id:string) {
 const token=store.generated.foundations.find(token=>token.name===id);
 if(!token)return;
 query.value='';
 modifiedOnly.value=false;
 await selectModule(token.kind);
 previewPath.value=id;
 content.value?.querySelector(`[data-workspace-token="${CSS.escape(id)}"]`)?.scrollIntoView({block:'nearest'});
}
const numericFoundation=(key:"spacingBase"|"sizingBase",fallback:number)=>computed({get:()=>String(store.config.foundations[key]??fallback),set:value=>{const number=Number(value);if(Number.isFinite(number)&&number>0)store.config.foundations[key]=number}}),spacingBase=numericFoundation("spacingBase",1),sizingBase=numericFoundation("sizingBase",1);
const elevations=["soft","medium","strong"].map(value=>({value,label:value}));
const alphaPresets={minimal:[0,50,100],state:[0,4,8,12,16,24,100],surface:[0,40,64,72,80,88,92,96,100],full:[0,4,8,12,16,24,32,40,48,64,72,80,88,92,96,100]} as const;
const alphaPresetOptions=[...Object.keys(alphaPresets).map(value=>({value,label:value.charAt(0).toUpperCase()+value.slice(1)})),{value:"custom",label:"Custom"}];
const alphaPreset=computed({get:()=>store.config.foundations.alphaPreset??"full",set:value=>{store.config.foundations.alphaPreset=value as keyof typeof alphaPresets|"custom";if(value in alphaPresets)store.config.foundations.alphaSteps=[...alphaPresets[value as keyof typeof alphaPresets]]}});
const groups=computed(()=>Object.groupBy(store.generated.foundations.filter(item=>!["alpha"].includes(item.kind)),item=>item.kind));
const groupLabel=(kind:string)=>({spacing:"Spacing",sizing:"Sizing",radius:"Roundness",strokeWidth:"Stroke width",blur:"Blur",elevation:"Elevation",zIndex:"Z-index",breakpoint:"Breakpoints",container:"Containers",opacity:"Opacity",motionDuration:"Motion duration",motion:"Motion","window-width":"Width classes","window-height":"Height classes"}[kind]??kind),officialRanges:Record<string,string>={"window-width":"compact < 600dp · medium 600–839dp · expanded 840–1199dp · large 1200–1599dp · extra-large ≥ 1600dp","window-height":"compact < 480dp · medium 480–899dp · expanded ≥ 900dp"};
function normalizeAlpha(){store.config.foundations.alphaSteps=[...new Set(store.config.foundations.alphaSteps.map(value=>Math.max(0,Math.min(100,Math.round(value)))) )].sort((a,b)=>a-b);store.config.foundations.alphaPreset="custom"}
function updateAlpha(index:number,value:string|number){const next=Number(value);if(Number.isFinite(next)){store.config.foundations.alphaSteps[index]=next;normalizeAlpha()}}
function removeAlpha(index:number){store.config.foundations.alphaSteps.splice(index,1);normalizeAlpha()}
function addAlpha(){const steps=store.config.foundations.alphaSteps,next=[4,8,12,16,24,32,40,48,64,72,80,88,92,96].find(value=>!steps.includes(value))??50;steps.push(next);normalizeAlpha()}
function setPrimitive(name:string,value:string|number){const numeric=Number(value);if(!Number.isFinite(numeric))return;store.config.foundations.values??={};store.config.foundations.values[name]=numeric}
defineExpose({
 preview:computed(()=>({path:previewPath.value,paths:filteredItems.value.map(token=>token.name),label:activeModule.value?.label})),
 navigation:computed(()=>modules.value.map(({id,label})=>({id,label}))),
 selection:computed(()=>activeModule.value?.id),
 navigate:selectModule,
 reveal,
});

const query=ref(''),modifiedOnly=ref(false);
const customizedCount=computed(()=>activeModule.value?.items.filter(token=>store.config.foundations.values?.[token.name]!==undefined).length??0);
const filteredItems=computed(()=>activeModule.value?.items.filter(token=>token.name.toLowerCase().includes(query.value.trim().toLowerCase())&&(!modifiedOnly.value||store.config.foundations.values?.[token.name]!==undefined))??[]);
const thresholdKinds=new Set(['breakpoint','window-width','window-height']);
const ordered=computed(()=>thresholdKinds.has(activeModule.value?.id??''));
const errors=computed(()=>ordered.value?(activeModule.value?.items??[]).flatMap(item=>{const message=thresholdProblem(activeModule.value!.items,item.name,item.value);return message?[item.name+': '+message]:[]}):[]);
const unit=computed(()=>foundationUnit(activeModule.value?.id??''));
const documentation=computed(()=>foundationDocumentation(activeModule.value?.id??'',activeModule.value?.label??'Foundations',activeModule.value?.items??[],unit.value));
function validateThreshold(name:string,value:number){return ordered.value?thresholdProblem(activeModule.value!.items,name,value):undefined}
function rangeEnd(token:FoundationToken){const items=activeModule.value!.items,i=items.findIndex(item=>item.name===token.name);return items[i+1]?.value??scaleMax.value*1.15}
function previewWidth(token:FoundationToken){return Math.max(0,Math.min(100,token.value/scaleMax.value*100))+'%'}
function keyboard(event:KeyboardEvent){if(!event.altKey||!['ArrowDown','ArrowUp'].includes(event.key))return;const inputs=Array.from((event.currentTarget as HTMLElement).querySelectorAll<HTMLInputElement>('tbody input'));const i=inputs.indexOf(event.target as HTMLInputElement),next=inputs[i+(event.key==='ArrowDown'?1:-1)];if(next){event.preventDefault();next.focus();next.select()}}
</script>

<style scoped lang="scss">
@use "../../../../../../packages/tokens/scss/prefix" as *;
@use "../../../../../../packages/tokens/scss/foundation/metrics/spacing.scss" as *;
@use "../components/token-editor/tokenEditorLayout" as layout;

@include layout.styles;

.token-editor-archetypes { --#{$prefix}-typography-subhead-sm-letterspacing: 0.5px; }
.foundation-content {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  align-content: start;
  gap: $spacing-6;
  scroll-padding-block-start: $spacing-12;
}
</style>
