<template>
 <section class="application-preview" :data-preview-section="section">
  <div v-if="!owner" class="application-preview__toolbar">
   <EnumTokenCell v-if="themes.length>1" v-model="product" :options="themes" label="Preview theme"/>
   <EnumTokenCell :model-value="store.previewAppearance" @update:model-value="workspaceTheme.selectAppearance" :options="store.appearanceOptions" label="Preview appearance"/>
   <EnumTokenCell v-model="viewport" :options="viewports" label="Application viewport"/>
   <Button size="sm" intent="action" treatment="transparent" @click="scene?.reset()">Reset preview</Button>
   <Button size="sm" intent="action" treatment="transparent" :aria-expanded="inspectorOpen" @click="inspectorOpen=!inspectorOpen">Inspector</Button>
  </div>
  <div v-else-if="pane!=='code'" class="application-preview__toolbar application-preview__background">
   <Field label="Background">
    <EnumTokenCell v-model="background" :options="backgroundOptions" label="Preview background"/>
   </Field>
  </div>
  <p v-if="!owner&&inspection.errors.length" role="alert" class="preview-error">Preview: {{inspection.errors[0]}}<Button v-if="inspection.errors.length>1" size="sm" intent="action" treatment="transparent" @click="inspectorOpen=true">{{inspection.errors.length}} issues</Button></p>
  <div class="application-preview__viewport" :class="{'is-emulated':!owner&&viewport!=='auto'}">
   <div class="application-preview__canvas" :style="{width:owner||viewport==='auto'?'100%':viewport+'px'}">
    <ThemeAppearancePreview v-if="owner" :key="owner" :owner="owner" :background="background" :context="context" :selection="selection" :pane="pane"/>
    <ApplicationScene v-else ref="scene" :context="context" @inspect="inspection=$event"/>
   </div>
  </div>
  <PreviewInspector v-if="!owner&&inspectorOpen" :dependencies="inspection.dependencies" :errors="inspection.errors" :styles="inspection.styles" :context="context" :selection="selection" @close="inspectorOpen=false"/>
 </section>
</template>
<script setup lang="ts">
import {useWorkspaceTheme} from '../../workspaceTheme';
import {computed,ref,watch} from 'vue';
import {Button,Field} from '@alma-tokens/ds-vue';
import ApplicationScene from '../../workbench/ApplicationScene.vue';
import ThemeAppearancePreview from './ThemeAppearancePreview.vue';
import PreviewInspector from './PreviewInspector.vue';
import EnumTokenCell from '../token-editor/EnumTokenCell.vue';
import {useThemeBuilderStore} from '../../store';
import {appearancePreviewOwner} from '../../workbench/appearancePalette';
import {backgroundOptions,type PreviewBackground} from '../../workbench/usePreviewBackground';
import type {PreviewSelection} from './types';
import type {StepId} from '../../domain';
import type {SpecimenContext,SpecimenDependency} from '../../workbench/resolveSpecimen';

const props=defineProps<{section:StepId;selection?:PreviewSelection;pane?:string}>();
const workspaceTheme = useWorkspaceTheme();
const store=useThemeBuilderStore(),product=ref('default'),viewport=ref('auto'),inspectorOpen=ref(false),scene=ref<{reset:()=>void}>();
const inspection=ref<{dependencies:SpecimenDependency[];errors:string[];styles:unknown}>({dependencies:[],errors:[],styles:{}});
const owner=computed(()=>props.section==='themes'?appearancePreviewOwner(props.selection):undefined);
const backgroundKey='alma.themePreview.background.v1';
function savedBackground(){
 try{
  const value=localStorage.getItem(backgroundKey);
  return backgroundOptions.find(option=>option.value===value)?.value;
 }catch{return undefined;}
}
const selectedBackground=ref(savedBackground());
const background=computed<PreviewBackground>({
 get:()=>selectedBackground.value??(owner.value?.startsWith('meta/')||owner.value==='archetypes/accessibility'?'default':'checker'),
 set(value){
  selectedBackground.value=value;
  try{localStorage.setItem(backgroundKey,value);}catch{/* Keep the in-memory selection. */}
 },
});
const themes=computed(()=>[{value:'default',label:'Default'},...store.config.products.map(p=>({value:p.slug,label:p.name}))]);
const context=computed<SpecimenContext>(()=>({mode:store.previewMode,density:store.config.axes!.selection.density,product:themes.value.some(theme=>theme.value===product.value)?product.value:'default'}));
const viewports=[{value:'auto',label:'Fit'},{value:'360',label:'Mobile · 360'},{value:'960',label:'Desktop · 960'}];
watch(()=>props.selection?.path,path=>{const slug=path?.match(/^theme\/([^/]+)(?:\/|$)/)?.[1];if(slug&&themes.value.some(theme=>theme.value===slug))product.value=slug;},{immediate:true});
watch(owner,value=>{if(value)inspectorOpen.value=false;});
</script>
