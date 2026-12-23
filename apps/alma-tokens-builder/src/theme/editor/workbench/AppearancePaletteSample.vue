<template>
 <div v-if="isSurface" class="appearance-surface-pair" :data-rest="restingState">
  <TextInput class="appearance-surface-input" size="lg" placeholder="Enter text"
   :aria-label="`${surfaceLabel} text input`" :style="inputColors" :disabled="idleState==='disabled'"/>
  <Button class="appearance-palette-sample is-surface" size="lg"
   :intent="variant.intent as ButtonIntent" :treatment="variant.treatment as ButtonTreatment"
   :prominence="variant.prominence as ButtonContract['prominence']" :state="runtimeState"
   :style="buttonColors" :disabled="runtimeState==='disabled'"
   :data-preview-variant="variant.key" :data-preview-state="runtimeState"
   :aria-label="`${surfaceLabel} · ${appearanceLabel(runtimeState)}`"
   @pointerenter="pointer(true,$event)" @pointerleave="pointer(false)" @pointerdown="focused=false;press(true)" @pointerup="press(false)"
   @pointercancel="pointer(false)" @focus="focus(true,$event)" @blur="focus(false)"
   @keydown.space="press(true)" @keydown.enter="press(true)" @keyup.space="press(false)" @keyup.enter="press(false)">
   {{surfaceLabel}}
  </Button>
 </div>
 <button v-else type="button" class="appearance-palette-sample is-archetype" :class="`sample-${ownerName}`" :data-preview-variant="variant.key" :data-preview-state="runtimeState" :aria-label="`${variant.label} · ${appearanceLabel(runtimeState)}`" :aria-pressed="selected" @click="activate">
   <span class="appearance-archetype-paint" :style="paint">
    <span v-if="ownerName==='separator'" class="appearance-separator" :style="{backgroundColor:colors.color??colors.border}"/>
    <PaletteIcon v-else-if="ownerName==='icon'" class="appearance-glyph"/>
    <span v-else-if="ownerName==='text'" class="appearance-text">The quick brown fox</span>
    <span v-else-if="ownerName==='caret'" class="appearance-caret-sample">Text<span class="appearance-caret" :style="{backgroundColor:colors.foreground}"/></span>
    <span v-else-if="ownerName==='accessibility'" class="appearance-focus-demo" :style="ring">Focus</span>
    <ElevationSample v-else-if="ownerName==='elevation'" class="appearance-elevation-demo" :level="variant.key.split('/').at(-1)" :mode="context.mode" :density="context.density" :product="context.product"/>
    <span v-else-if="ownerName==='scrollbar'||ownerName==='track'||ownerName==='thumb'" class="appearance-slider-demo"><span :style="{...layers,backgroundColor:colors.background,borderColor:colors.border,'--preview-backdrop-filter':backdropFilter}"/></span>
    <span v-else-if="ownerName==='overlay'" class="appearance-overlay-demo"><span :style="{...layers,backgroundColor:colors.background,'--preview-backdrop-filter':backdropFilter}"/></span>
    <span v-else-if="ownerName==='indicator'" class="appearance-indicator-demo">1</span>
    <span v-else-if="ownerName==='thumbnail'" class="appearance-thumbnail-demo"/>
    <span v-else class="appearance-panel-demo">{{variant.label}}</span>
   </span>
   <span v-if="usesCaption" class="appearance-archetype-caption">{{variant.label}}</span>
 </button>
</template>
<script setup lang="ts">
import {computed,ref,type CSSProperties} from 'vue';
import {Button,PaletteIcon,TextInput,type ButtonContract,type ButtonIntent,type ButtonTreatment} from '@alma-tokens/ds-vue';
import {dsPrefix} from '@alma-tokens/tokens/prefix';
import {useTokenAuthoring} from '../useTokenAuthoring';
import {useThemeBuilderStore} from '../store';
import {previewLayers,backgroundTarget} from '../backgroundLayers';
import {backgroundEffectOwner,backgroundBlur} from '../backgroundEffects';
import {effectReference} from '../metaEffects';
import {useEffectPreview} from '../useEffectPreview';
import {elevationDepthPath} from '../elevation';
import ElevationSample from '../components/ElevationSample.vue';
import type {SpecimenContext} from './resolveSpecimen';
import {SCENE_STATES,type SceneState} from './sceneResolution';
import {appearanceLabel,appearanceStatePaths,previewFocusRing,type AppearanceOwner,type AppearanceVariant} from './appearancePalette';

const props=defineProps<{
 owner:AppearanceOwner;
 variant:AppearanceVariant;
 neutral?:AppearanceVariant;
 context:SpecimenContext;
 idleState:SceneState;
 selected:boolean;
}>();
const emit=defineEmits<{activate:[]}>();
const catalog=useTokenAuthoring(),store=useThemeBuilderStore();
const {preview:previewEffect}=useEffectPreview();
const effectOwner=computed(()=>backgroundEffectOwner(`theme/default/${props.owner}${props.owner==='models/surface'?`/treatment/${props.variant.treatment}`:''}/background`));
const layers=computed(()=>previewLayers(store.config,store.previewAppearance,effectOwner.value));
const blur=computed(()=>effectOwner.value?backgroundBlur(store.config,store.previewAppearance,effectOwner.value,store.generated.foundations):0);
const backdropFilter=computed(()=>blur.value?`blur(${blur.value}px)`:undefined);
const hovered=ref(false),pressed=ref(false),focused=ref(false);
const isSurface=computed(()=>props.owner==='models/surface');
const surfaceLabel=computed(()=>props.variant.intent==='danger'?'Error':appearanceLabel(props.variant.intent??props.variant.label));
const ownerName=computed(()=>props.owner.split('/')[1]);
const usesCaption=computed(()=>['separator','icon','text','caret','accessibility','elevation','scrollbar','track','thumb','overlay','indicator','thumbnail'].includes(ownerName.value));
// Editing the Hover row must not simulate a pointer over every control.
const restingState=computed(()=>props.idleState==='hover'?'default':props.idleState);
const runtimeState=computed<SceneState>(()=>{
 if(!isSurface.value)return 'default';
 if(props.idleState==='disabled')return 'disabled';
 if(pressed.value)return 'pressed';
 if(focused.value)return 'focused';
 if(hovered.value)return 'hover';
 return restingState.value;
});
function surfaceColors(control:'button'|'input'):CSSProperties {
 const target=backgroundTarget(props.variant.key,control);
 const styles:CSSProperties={...ring.value,...previewLayers(store.config,store.previewAppearance,target,control === 'button' ? runtimeState.value : 'default',store.generated.colorRoles),'--preview-backdrop-filter':backdropFilter.value};
 if(control==='button'){
  styles.opacity=catalog.surfaceRootOpacity(props.variant.treatment!,runtimeState.value);
  const key=effectReference(store.config.themes.default?.surfaceEffects?.[props.variant.key],runtimeState.value,props.context.mode);
  Object.assign(styles,previewEffect(key,props.context.mode,props.context.density));
 }
 const prefix=control==='button'?`--${dsPrefix}-button-surface`:'--preview-input';
 for(const state of SCENE_STATES){
  if(control==='input')styles[`--preview-input-${state}-opacity`]=catalog.surfaceRootOpacity(props.variant.treatment!,state);
  const paths=appearanceStatePaths(props.variant,state);
  // The field keeps its neutral surface. Only its border conveys the row's intent.
  const base=control==='button'?paths:props.neutral&&appearanceStatePaths(props.neutral,state);
  for(const channel of ['background','foreground','border'] as const){
   const path=channel==='border'?paths.border:base?.[channel];
   if(!path)continue;
   const color=catalog.resolved(path,props.context.mode);
   if(typeof color==='string')styles[`${prefix}-${state}-${channel}`]=color;
  }
 }
 return styles;
}
const ring=computed(()=>previewFocusRing(catalog.resolved,props.context.mode,props.context.product,props.context.density));
const buttonColors=computed(()=>surfaceColors('button'));
const inputColors=computed(()=>surfaceColors('input'));
const colors=computed(()=>{
 const paths=appearanceStatePaths(props.variant,runtimeState.value);
 return Object.fromEntries(Object.entries(paths).map(([channel,path])=>[channel,catalog.resolved(path,props.context.mode)])) as Record<string,string|undefined>;
});
const elevationDepth=computed(()=>{
 if(ownerName.value!=='elevation')return;
 const level=props.variant.key.split('/').at(-1)!;
 const depth=catalog.resolved(elevationDepthPath(level),props.context.density);
 return typeof depth==='number'?depth:undefined;
});

const paint=computed<CSSProperties>(()=>{
 const {background,foreground,border,icon}=colors.value;
 const name=ownerName.value;
 if(name==='elevation')return {color:foreground,paddingBlock:elevationDepth.value===undefined?undefined:`max(var(--${dsPrefix}-sizing-spacing-5), ${elevationDepth.value*4}px)`};
 if(['overlay','scrollbar','track','thumb','accessibility','caret','separator'].includes(name))return {color:foreground};
 const inversePath='theme/default/archetypes/text/inverse/foreground';
 const productInverse=inversePath.replace('/default/',`/${props.context.product}/`);
 const inverse=props.variant.key.includes('/polarity/inverse')?catalog.resolved(catalog.index.value.has(productInverse)?productInverse:inversePath,props.context.mode):undefined;
 return {...layers.value,'--preview-backdrop-filter':backdropFilter.value,backgroundColor:background,color:foreground??icon??(typeof inverse==='string'?inverse:undefined),borderColor:border,borderWidth:border?'1px':undefined};
});
function pointer(value:boolean,event?:PointerEvent){
 hovered.value=value;
 // A snapshot capture can briefly retarget the pointer to the document.
 // Restore the actual held state on re-entry, including a drag back inside.
 if(!value)pressed.value=false;
 else if(event?.buttons===1&&event.currentTarget instanceof Element&&event.currentTarget.matches(':active'))pressed.value=true;
}
function press(value:boolean){pressed.value=value;}
function focus(value:boolean,event?:FocusEvent){focused.value=value&&!!(event?.target as HTMLElement|undefined)?.matches(':focus-visible');if(!value)pressed.value=false;}
function activate(){emit('activate');}
</script>
<style scoped lang="scss">
@use "../../../../../../packages/tokens/scss/prefix" as *;
.appearance-palette-sample.is-archetype {
 display: grid; min-width: 0; width: 100%; padding: 0; border: 0;
 background: transparent; color: inherit; font: inherit; cursor: pointer;
 text-align: start; align-content: start; border-radius: 12px; flex: 1 0 auto;
}
.appearance-surface-pair {
 display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); align-items: center; gap: 8px;
}
.appearance-palette-sample.is-surface { width: 100%; min-width: 0; }
@mixin input-surface($state) {
 opacity: var(--preview-input-#{$state}-opacity, 1);
 --input-background: var(--preview-input-#{$state}-background);
 --input-foreground: var(--preview-input-#{$state}-foreground);
 --input-border: var(--preview-input-#{$state}-border);
}
@each $state in default, pressed, focused, selected {
 .appearance-surface-pair:where([data-rest="#{$state}"]) .appearance-surface-input { @include input-surface($state); }
}
.appearance-surface-pair .appearance-surface-input {
 &:hover { @include input-surface(hover); }
 &:focus-within { @include input-surface(focused); }
 &:active { @include input-surface(pressed); }
 &:has(> input:disabled) { @include input-surface(disabled); }
 :deep(input::placeholder) { color: inherit; }
}
.appearance-palette-sample.is-archetype:focus-visible { outline: 2px solid currentColor; outline-offset: 3px; }
.appearance-archetype-paint {
 display: grid; place-content: center; justify-items: center; min-height: 126px;
 padding: 12px; border: 1px solid transparent; border-radius: 12px;
 font-size: 16px; line-height: 1.4; overflow: hidden;
}
.appearance-archetype-caption { font-size: 12px; padding: 5px 2px 0; overflow-wrap: anywhere; }
.is-archetype[aria-pressed="true"] .appearance-archetype-paint { outline:1px solid currentColor; outline-offset:2px; }
.appearance-glyph { width: 28px; height: 28px; }
.appearance-separator { width: clamp(100px, 52cqi, 320px); height: 1px; }
.appearance-text { font-size: 16px; }
.appearance-caret-sample { display:flex; align-items:center; gap:3px; }
.appearance-caret { width: 1px; height: 18px; }
.appearance-focus-demo { padding: 8px 18px; border-radius: 5px; outline: var(--#{$prefix}-sizing-archetype-accessibility-focusring-borderwidth) solid var(--#{$prefix}-color-accessibility-focusring-border);
 outline-offset: var(--#{$prefix}-sizing-archetype-accessibility-focusring-offset); }
.appearance-slider-demo { width: 92px; height: 5px; background: color-mix(in srgb,currentColor 16%,transparent); border-radius: 999px; position:relative; }
.appearance-slider-demo > span { display:block; width:36px; height:5px; border-radius:inherit; border:1px solid transparent; box-sizing:border-box; }
.sample-thumb .appearance-slider-demo > span, .sample-scrollbar .appearance-slider-demo > span { width: 26px; height: 10px; margin: -2px 0 0 32px; }
.sample-track .appearance-slider-demo > span { width:100%; }
.appearance-overlay-demo { width: 86px; height: 48px; background: var(--preview-page); border: 1px solid color-mix(in srgb,currentColor 20%,transparent); border-radius: 6px; position: relative; overflow:hidden; }
.appearance-overlay-demo::before { content:''; position:absolute; inset:8px; background:color-mix(in srgb,currentColor 18%,transparent); border-radius:4px; }
.appearance-overlay-demo > span { position:absolute; inset:0; }
.appearance-indicator-demo { font-variant-numeric: tabular-nums; font-weight: 600; }
.appearance-thumbnail-demo { width:32px; height:24px; }
.appearance-panel-demo { overflow-wrap:anywhere; text-align:center; }
</style>
