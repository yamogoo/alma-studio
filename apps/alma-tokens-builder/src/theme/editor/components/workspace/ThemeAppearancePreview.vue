<template>
 <section class="theme-appearance-preview" :data-background="background" :style="[previewStyle,backgroundStyle]" :aria-label="`${ownerTitle} preview`">
  <div v-show="pane!=='code'" class="theme-preview-stage">
   <template v-if="owner==='meta/color'">
    <ul v-if="cards.length" class="key-color-grid">
     <li v-for="card in cards" :key="card.key" :data-color-key="card.key">
      <div class="key-color-swatch"><span :style="{backgroundColor:card.value}"/></div>
      <strong>{{card.label}}</strong>
      <code>{{card.caption}}</code>
     </li>
    </ul>
    <p v-else class="theme-preview-empty">No key colors yet.</p>
   </template>
   <ul v-else-if="owner==='meta/effects'" class="key-color-grid">
    <li v-for="(effect,key) in effects" :key="key">
     <div class="effect-sample" :style="preview(key,context.mode,context.density)">Aa</div>
     <strong>{{effect.label}}</strong><code>{{key}}</code>
    </li>
   </ul>
   <template v-else-if="owner==='meta/gradient'">
    <ul v-if="gradients.length" class="key-color-grid" :style="roleColors">
     <li v-for="[id,item] in gradients" :key="id" :data-gradient-key="id">
      <div class="key-color-swatch"><span :style="{backgroundImage:gradientCss(item)}"/></div>
      <strong>{{item.name}}</strong>
     </li>
    </ul>
    <p v-else class="theme-preview-empty">No brand gradients yet.</p>
   </template>
   <template v-else-if="owner==='archetypes/gradientSurface'">
    <template v-if="surface">
     <strong>{{ surface.name }}</strong>
     <div v-for="state in gradientStates" :key="state" class="gradient-sample">
      <span>{{ appearanceLabel(state) }}</span>
      <div :style="[roleColors,gradientPreview(surface,state)]" :data-gradient-state="state"/>
     </div>
    </template>
    <p v-else class="theme-preview-empty">Select a gradient to preview its states.</p>
   </template>
   <template v-else>
   <AppearancePaletteSample v-for="variant in visibleVariants" :key="variant.key" :owner="owner" :variant="variant" :neutral="neutralSurface" :context="context" :idle-state="idleState" :selected="selectedKey===variant.key" @activate="activate(variant)"/>
   <p v-if="!visibleVariants.length" class="theme-preview-empty">No appearance colors are declared for this archetype.</p>
   </template>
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
import {appearancePalette,appearanceLabel,appearancePreviewBackground,appearancePreviewRole,type AppearancePreviewOwner,type AppearanceVariant} from '../../workbench/appearancePalette';
import {SCENE_STATES} from '../../workbench/sceneResolution';
import {usePreviewBackground,type PreviewBackground} from '../../workbench/usePreviewBackground';
import type {SpecimenContext} from '../../workbench/resolveSpecimen';
import type {PreviewSelection} from './types';
import {semanticAxes} from '../../../semanticPath';
import {contractCssName,surfaceRootCssName} from '../../dtcg/css';
import {elevationDepthPath} from '../../elevation';
import {colorSwatchValue,formatTokenValue} from '../../tokenAuthoring';
import {effectCollection,effectDeclarations} from '../../metaEffects';
import {useEffectPreview} from '../../useEffectPreview';
import {metaColors,metaColorPath} from '../../metaColors';
import {backgroundDeclarations, gradientCss, gradientStates, libraryDeclarations, roleVariable} from '@alma-tokens/tokens/backgrounds';
import {paintLibrary,gradientPreview} from '../../backgroundLayers';
import {backgroundEffectOwner,backgroundEffectCssName,backgroundBlur} from '../../backgroundEffects';

const props=defineProps<{owner:AppearancePreviewOwner;context:SpecimenContext;background:PreviewBackground;selection?:PreviewSelection;pane?:string}>();
const store=useThemeBuilderStore(),catalog=useTokenAuthoring();
const {effects,preview}=useEffectPreview();
const gradients=computed(()=>Object.entries(store.config.themes.gradients??{}));
const gradientId=computed(()=>props.selection?.path?.split('/')[4]);
const surface=computed(()=>gradientId.value && store.config.themes.gradients?.[gradientId.value]);
const roleColors=computed(()=>Object.fromEntries(store.generated.colorRoles.map(role=>[roleVariable(role.name),role.hex])));
const backgroundStyle=usePreviewBackground(()=>props.background,()=>props.context);
const previewStyle=computed<CSSProperties>(()=>{
 const {mode,product}=props.context;
 const foreground=appearancePreviewRole(catalog.resolved,mode,product,'text/primary/foreground');
 const color=appearancePreviewRole(catalog.resolved,mode,product,'text/secondary/foreground')??foreground??'currentColor';
 return {'--preview-page':appearancePreviewBackground(catalog.resolved,mode,product),color:foreground??'var(--workspace-text)','--preview-checker-color':color};
});
const variants=computed<AppearanceVariant[]>(()=>{
 if(props.owner==='meta/gradient'||props.owner==='meta/effects')return [];
 if(props.owner!=='meta/color')return appearancePalette(store.generated.canonicalTheme,props.owner,props.context.product);
 return metaColors(store.config).map(({name,label})=>{
  const key=metaColorPath(name);
  return {key,label:label||name,states:{default:{color:key}}};
 });
});
const cards=computed(()=>variants.value.map(({key,label})=>{
 const value=catalog.resolved(key,props.context.mode);
 const swatch=colorSwatchValue(value);
 const caption=swatch?swatch.hex+(swatch.alpha===1?'':' · '+formatTokenValue(swatch.alpha*100,'%')):'Unresolved';
 return {key,label,value:typeof value==='string'?value:undefined,caption};
}));
const isSurface=computed(()=>props.owner==='models/surface');
const ownerTitle=computed(()=>props.owner==='meta/color'?'Key colors':props.owner==='meta/gradient'?'Brand gradients':appearanceLabel(props.owner.split('/')[1]));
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
 if(props.owner==='meta/effects'){
  const declarations=effectDeclarations(effectCollection(store.config),props.context.mode,'alma',id=>{
   if(id.startsWith('colors/roles/'))return 'var('+roleVariable(id.slice('colors/roles/'.length))+')';
   return 'var('+contractCssName(id,id.startsWith('component/')?'sizing':'color')+')';
  });
  return [':root {',...[...declarations].map(([name,value])=>'  '+name+': '+value+';'),'}'].join('\n');
 }
 if(props.owner==='meta/gradient'){
  const declarations=libraryDeclarations({gradients:store.config.themes.gradients},'alma');
  return [':root {',...[...declarations].map(([name,value])=>'  '+name+': '+value+';'),'}'].join('\n');
 }
 if(props.owner==='archetypes/gradientSurface'){
  if(!gradientId.value||!surface.value)return '';
  const library={gradients:{[gradientId.value]:surface.value}};
  const bindings=backgroundDeclarations(library,{'button/solid':{gradient:gradientId.value}},['button/solid'],'alma');
  return [':root {', ...[...libraryDeclarations(library,'alma'),...bindings].map(([name,value])=>'  '+name+': '+value+';'),'}'].join('\n');
 }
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
 const treatment=isSurface.value && visibleVariants.value[0]?.treatment;
 if(treatment)groups.unshift(SCENE_STATES.map(state=>
  `  ${surfaceRootCssName(treatment,state)}: ${catalog.surfaceRootOpacity(treatment,state)};`
 ).join('\n'));
 return [':root {',groups.join('\n\n'),'}'].join('\n');
});
</script>
<style scoped lang="scss">
@use "../../workbench/previewCheckerboard" as preview;
.theme-appearance-preview { display:flex; flex:1; flex-direction:column; min-width:0; min-height:100%; }
.theme-appearance-preview[data-background="checker"] { @include preview.checkerboard(var(--preview-checker-color)); }
.theme-preview-stage { min-width:0; flex:1; padding:16px; display:flex; flex-direction:column; gap:16px; box-sizing:border-box; }
.key-color-grid {
 display:grid;
 grid-template-columns:repeat(auto-fill,minmax(min(100%,132px),1fr));
 gap:16px 12px;
 list-style:none;
 padding:0;
 margin:0;
}
.key-color-grid li { display:grid; align-content:start; gap:4px; overflow-wrap:anywhere; }
.key-color-swatch {
 @include preview.checkerboard(var(--preview-checker-color));
 border-radius:10px;
 overflow:hidden;
 margin-bottom:4px;
}
.key-color-swatch span {
 display:block;
 height:clamp(84px,22cqi,128px);
 border-radius:inherit;
 box-shadow:inset 0 0 0 1px color-mix(in srgb,currentColor 10%,transparent);
}
.key-color-grid strong { font-size:13px; font-weight:500; }
.key-color-grid code { color:var(--preview-checker-color); font-size:11px; }
.theme-preview-code { flex:1; min-width:0; padding:16px; background:var(--workspace-bg); color:var(--workspace-text); }
.theme-preview-code :deep(pre) { min-width:0; white-space:pre-wrap; overflow-wrap:anywhere; }
.gradient-sample { display:grid; grid-template-columns:68px minmax(0,1fr); align-items:center; gap:8px; }
.gradient-sample div { height:40px; border-radius:10px; box-shadow:inset 0 0 0 1px var(--workspace-border); }
.theme-preview-empty { margin:0; font-size:13px; }
.effect-sample {display:grid;place-items:center;margin:1rem;min-height:3rem;background:var(--workspace-panel);border-radius:.5rem}
</style>
