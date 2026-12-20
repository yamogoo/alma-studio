<template>
 <Button v-if="isSurface" class="appearance-palette-sample is-surface" size="lg"
  :intent="variant.intent as ButtonIntent" :treatment="variant.treatment as ButtonTreatment"
  :prominence="variant.prominence as ButtonContract['prominence']" :state="runtimeState"
  :style="buttonColors" :pressed="runtimeState==='selected'||selected" :disabled="runtimeState==='disabled'"
  :data-preview-variant="variant.key" :data-preview-state="runtimeState"
  :aria-label="`${surfaceLabel} · ${appearanceLabel(runtimeState)}`"
  @pointerenter="pointer(true)" @pointerleave="pointer(false)" @pointerdown="press(true)" @pointerup="press(false)"
  @pointercancel="press(false)" @focus="focus(true,$event)" @blur="focus(false)"
  @keydown.space="press(true)" @keydown.enter="press(true)" @keyup.space="press(false)" @keyup.enter="press(false)" @click="activate">
  {{surfaceLabel}}
 </Button>
 <button v-else type="button" class="appearance-palette-sample is-archetype" :class="`sample-${ownerName}`" :data-preview-variant="variant.key" :data-preview-state="runtimeState" :aria-label="`${variant.label} · ${appearanceLabel(runtimeState)}`" :aria-pressed="selected" @click="activate">
   <span class="appearance-archetype-paint" :style="paint">
    <span v-if="ownerName==='separator'" class="appearance-separator" :style="{backgroundColor:colors.color??colors.border}"/>
    <PaletteIcon v-else-if="ownerName==='icon'" class="appearance-glyph"/>
    <span v-else-if="ownerName==='text'" class="appearance-text">The quick brown fox</span>
    <span v-else-if="ownerName==='caret'" class="appearance-caret-sample">Text<span class="appearance-caret" :style="{backgroundColor:colors.foreground}"/></span>
    <span v-else-if="ownerName==='accessibility'" class="appearance-focus-demo" :style="{outlineColor:colors.border}">Focus</span>
    <span v-else-if="ownerName==='elevation'" class="appearance-elevation-demo" :style="{boxShadow:elevationBoxShadow,backgroundColor:elevationSurfaceColor}"/>
    <span v-else-if="ownerName==='scrollbar'||ownerName==='track'||ownerName==='thumb'" class="appearance-slider-demo"><span :style="{backgroundColor:colors.background,borderColor:colors.border}"/></span>
    <span v-else-if="ownerName==='overlay'" class="appearance-overlay-demo"><span :style="{backgroundColor:colors.background}"/></span>
    <span v-else-if="ownerName==='indicator'" class="appearance-indicator-demo">1</span>
    <span v-else-if="ownerName==='thumbnail'" class="appearance-thumbnail-demo"/>
    <span v-else class="appearance-panel-demo">{{variant.label}}</span>
   </span>
   <span v-if="usesCaption" class="appearance-archetype-caption">{{variant.label}}</span>
 </button>
</template>
<script setup lang="ts">
import {computed,ref,type CSSProperties} from 'vue';
import {Button,PaletteIcon,type ButtonContract,type ButtonIntent,type ButtonTreatment} from '@alma-tokens/ds-vue';
import {dsPrefix} from '@alma-tokens/tokens/prefix';
import {useTokenAuthoring} from '../use-token-authoring';
import {elevationDepthPath,elevationShadow} from '../elevation';
import type {SpecimenContext} from './resolve-specimen';
import {SCENE_STATES,type SceneState} from './scene-resolution';
import {appearanceLabel,appearanceStatePaths,appearancePreviewRole,type AppearanceOwner,type AppearanceVariant} from './appearance-palette';

const props=defineProps<{
 owner:AppearanceOwner;
 variant:AppearanceVariant;
 context:SpecimenContext;
 idleState:SceneState;
 selected:boolean;
}>();
const emit=defineEmits<{activate:[]}>();
const catalog=useTokenAuthoring();
const hovered=ref(false),pressed=ref(false),focused=ref(false);
const isSurface=computed(()=>props.owner==='models/surface');
const surfaceLabel=computed(()=>props.variant.intent==='danger'?'Error':appearanceLabel(props.variant.intent??props.variant.label));
const ownerName=computed(()=>props.owner.split('/')[1]);
const usesCaption=computed(()=>['separator','icon','text','caret','accessibility','elevation','scrollbar','track','thumb','overlay','indicator','thumbnail'].includes(ownerName.value));
const runtimeState=computed<SceneState>(()=>{
 if(!isSurface.value)return 'default';
 if(props.idleState==='disabled')return 'disabled';
 if(pressed.value)return 'pressed';
 if(focused.value)return 'focused';
 if(hovered.value)return 'hover';
 return props.selected?'selected':props.idleState;
});
const buttonColors=computed<CSSProperties>(()=>{
 const styles:CSSProperties={};
 for(const state of SCENE_STATES){
  const paths=appearanceStatePaths(props.variant,state);
  for(const channel of ['background','foreground','border'] as const){
   const path=paths[channel];
   if(!path)continue;
   const color=catalog.resolved(path,props.context.mode);
   if(typeof color==='string')styles[`--${dsPrefix}-button-surface-${state}-${channel}`]=color;
  }
 }
 return styles;
});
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
const elevationSurfaceColor=computed(()=>appearancePreviewRole(catalog.resolved,props.context.mode,props.context.product,'panel/background'));
const elevationBoxShadow=computed(()=>elevationDepth.value===undefined?undefined:elevationShadow(elevationDepth.value,colors.value.background??'transparent'));

const paint=computed<CSSProperties>(()=>{
 const {background,foreground,border,icon}=colors.value;
 const name=ownerName.value;
 if(name==='elevation')return {color:foreground,paddingBlock:elevationDepth.value===undefined?undefined:`max(var(--${dsPrefix}-sizing-spacing-5), ${elevationDepth.value*4}px)`};
 if(['overlay','scrollbar','track','thumb','accessibility','caret','separator'].includes(name))return {color:foreground};
 const inversePath='theme/default/archetypes/text/inverse/foreground';
 const productInverse=inversePath.replace('/default/',`/${props.context.product}/`);
 const inverse=props.variant.key.includes('/polarity/inverse')?catalog.resolved(catalog.index.value.has(productInverse)?productInverse:inversePath,props.context.mode):undefined;
 return {backgroundColor:background,color:foreground??icon??(typeof inverse==='string'?inverse:undefined),borderColor:border,borderWidth:border?'1px':undefined};
});
function pointer(value:boolean){hovered.value=value;if(!value)pressed.value=false;}
function press(value:boolean){pressed.value=value;}
function focus(value:boolean,event?:FocusEvent){focused.value=value&&!!(event?.target as HTMLElement|undefined)?.matches(':focus-visible');if(!value)pressed.value=false;}
function activate(){emit('activate');}
</script>
<style scoped lang="scss">
.appearance-palette-sample.is-archetype {
 display: grid; min-width: 0; width: 100%; padding: 0; border: 0;
 background: transparent; color: inherit; font: inherit; cursor: pointer;
 text-align: start; align-content: start; border-radius: 12px; flex: 1 0 auto;
}
.appearance-palette-sample.is-surface {
 width: 100%; min-width: 0; flex: 0 0 auto;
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
.appearance-focus-demo { padding: 8px 18px; border-radius: 5px; outline: 2px solid; outline-offset: 3px; }
.appearance-elevation-demo { width: 76px; height: 36px; background: var(--preview-page); border-radius: 6px; border: 1px solid color-mix(in srgb,currentColor 12%,transparent); }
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
