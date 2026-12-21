<template>
 <section class="theme-appearance-preview" :style="previewStyle" :aria-label="`${ownerTitle} preview`">
  <div v-show="pane!=='code'" class="theme-preview-stage">
   <AppearancePaletteSample v-for="variant in visibleVariants" :key="variant.key" :owner="owner" :variant="variant" :neutral="neutralSurface" :context="context" :idle-state="idleState" :selected="selectedKey===variant.key" @activate="activate(variant)"/>
   <p v-if="!visibleVariants.length" class="theme-preview-empty">No appearance colors are declared for this archetype.</p>
  </div>
  <div v-if="pane==='code'" class="theme-preview-code">
   <Code :code="paletteCode" language="css" :title="`CSS · ${store.appearanceOptions.find(option=>option.value===store.previewAppearance)?.label??store.previewAppearance}`" :line-numbers="false"/>
  </div>
 </section>
</template>
<script setup lang="ts">
import {computed,ref,type CSSProperties} from 'vue';
import {Code} from '@alma-tokens/ds-vue';
import AppearancePaletteSample from '../../workbench/AppearancePaletteSample.vue';
import {useThemeBuilderStore} from '../../store';
import {useTokenAuthoring} from '../../useTokenAuthoring';
import {appearancePalette,appearanceLabel,appearancePreviewBackground,appearancePreviewRole,type AppearanceOwner,type AppearanceVariant} from '../../workbench/appearancePalette';
import {SCENE_STATES} from '../../workbench/sceneResolution';
import type {SpecimenContext} from '../../workbench/resolveSpecimen';
import type {PreviewSelection} from './types';
import {semanticAxes} from '../../../semanticPath';
import {contractCssName} from '../../dtcg/css';
import {elevationDepthPath} from '../../elevation';
import {formatTokenValue} from '../../tokenAuthoring';
import {backgroundDeclarations} from '@alma-tokens/tokens/backgrounds';
import {paintLibrary} from '../../backgroundLayers';
import {backgroundEffectOwner,backgroundEffectCssName,backgroundBlur} from '../../backgroundEffects';

const props=defineProps<{owner:AppearanceOwner;context:SpecimenContext;selection?:PreviewSelection;pane?:string}>();
const store=useThemeBuilderStore(),catalog=useTokenAuthoring();
const previewStyle=computed<CSSProperties>(()=>{
 const {mode,product}=props.context;
 const foreground=appearancePreviewRole(catalog.resolved,mode,product,'text/primary/foreground');
 const color=appearancePreviewRole(catalog.resolved,mode,product,'text/secondary/foreground')??foreground??'currentColor';
 return {'--preview-page':appearancePreviewBackground(catalog.resolved,mode,product),color:foreground??'var(--workspace-text)','--preview-checker-color':color};
});
const variants=computed(()=>appearancePalette(store.generated.canonicalTheme,props.owner,props.context.product));
const isSurface=computed(()=>props.owner==='models/surface');
const ownerTitle=computed(()=>appearanceLabel(props.owner.split('/')[1]));
const axes=computed(()=>semanticAxes(props.selection?.path?.replace(/^theme\/[^/]+\//,'theme/default/')??''));
const idleState=computed(()=>SCENE_STATES.find(state=>state===axes.value.state)??'default');
const surfaceOrder=['action','neutral','warning','success','danger','debug','accent','info','neutralInverse'];
const visibleVariants=computed(()=>{
 if(!isSurface.value)return variants.value;
 const treatment=axes.value.treatment??'solid',prominence=axes.value.prominence??'low';
 return variants.value.filter(variant=>variant.treatment===treatment&&variant.prominence===prominence).sort((a,b)=>surfaceOrder.indexOf(a.intent??'')-surfaceOrder.indexOf(b.intent??''));
});
const neutralSurface=computed(()=>isSurface.value?visibleVariants.value.find(variant=>variant.intent==='neutral'):undefined);
const selectedKey=ref('');
function activate(variant:AppearanceVariant){selectedKey.value=selectedKey.value===variant.key?'':variant.key;}
const paletteCode=computed(()=>{
 const groups=visibleVariants.value.map(variant=>{
  const paths=new Set(Object.values(variant.states).flatMap(channels=>Object.values(channels)));
  const declarations=[...paths].flatMap(path=>{
   const color=catalog.resolved(path,props.context.mode);
   return typeof color==='string'?[`  ${contractCssName(path,'color',store.config)}: ${color};`]:[];
  });
  const owner=backgroundEffectOwner(`theme/default/${props.owner}${variant.treatment&&props.owner==='models/surface'?`/treatment/${variant.treatment}`:''}/background`);
  if(owner){const blur=backgroundBlur(store.config,store.previewAppearance,owner,store.generated.foundations);declarations.push(`  ${backgroundEffectCssName(owner)}: ${blur}px;`);}
  const bindings=store.config.axes?.appearance[store.previewAppearance]?.backgroundLayers;
  if(owner&&bindings?.[owner])for(const [name,value] of backgroundDeclarations(paintLibrary(store.config),bindings,[owner],'alma'))declarations.push(`  ${name}: ${value};`);
  if(props.owner==='archetypes/elevation'){
   const path=elevationDepthPath(variant.key.split('/').at(-1)!);
   const depth=catalog.resolved(path,props.context.density);
   if(typeof depth==='number')declarations.push(`  ${contractCssName(path,'sizing',store.config)}: ${formatTokenValue(depth,'px')};`);
  }
  return [`  /* ${variant.label} */`,...declarations].join('\n');
 });
 return [':root {',groups.join('\n\n'),'}'].join('\n');
});
</script>
<style scoped lang="scss">
@use "../../workbench/previewCheckerboard" as preview;
.theme-appearance-preview { display:flex; flex:1; flex-direction:column; min-width:0; min-height:100%; background-color:var(--preview-page); @include preview.checkerboard(var(--preview-checker-color)); }
.theme-preview-stage { min-width:0; flex:1; padding:16px; display:flex; flex-direction:column; gap:16px; box-sizing:border-box; }
.theme-preview-code { flex:1; min-width:0; padding:16px; background:var(--workspace-bg); color:var(--workspace-text); }
.theme-preview-code :deep(pre) { min-width:0; white-space:pre-wrap; overflow-wrap:anywhere; }
.theme-preview-empty { margin:0; font-size:13px; }
</style>
