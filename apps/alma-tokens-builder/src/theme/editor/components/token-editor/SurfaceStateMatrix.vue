<template>
 <section class="surface-state-matrix" :class="{'is-surface-setup':isSurface,'is-linked':linkedSurface}">
  <TargetScope v-if="isSurface" owner="Surface" :contract="ALMA_INTERACTION_STATES" editable/>
  <div v-if="isSurface&&!linkedSurface" class="surface-axis-controls">
   <Field label="Intent"><EnumTokenCell v-model="intent" :options="intents.map(value=>({value,label:humanize(value)}))" label="State matrix intent"/></Field>
   <Field label="Treatment"><EnumTokenCell v-model="treatment" :options="treatments.map(value=>({value,label:humanize(value)}))" label="State matrix treatment"/></Field>
   <Field label="Prominence"><SegmentedControl v-model="prominence" :items="prominenceItems" label="State matrix prominence" size="md"/></Field>
  </div>
  <TokenAxisSlice v-else-if="!isSurface" v-model="slice" :paths="tokenPaths" :exclude="['state']" :label="ownerTitle"/>
  <BackgroundEffectSettings v-if="effectOwner&&!linkedSurface" :owner="effectOwner"/>
  <BackgroundLayerSettings v-if="effectOwner&&!linkedSurface" :owner="effectOwner"/>
  <div v-if="isSurface&&settingsOnly" class="surface-global-settings">
   <Field label="Prominence model scope"><EnumTokenCell v-model="prominenceScope" :options="prominenceScopes" label="Prominence model scope"/></Field>
   <SurfaceProminenceSettings v-model:scope="prominenceScope" :intent="intent" :treatment="treatment"/>
   <small>Low adjusts the base color. Medium and High count from Low. Light: +tone · Dark: −tone. Positive Border offsets move toward the palette center. Manual Border colors and independent opacity are kept.</small>
   <SurfaceStatePatternSettings v-for="patternTreatment in ALMA_COLOR_TREATMENTS" :key="patternTreatment" :treatment="patternTreatment"/>
   <AccordionSection title="State generation defaults" size="sm" spacing="none" :content-padding="false">
    <div class="matrix-axis-slice">
     <Field label="Transparency"><EnumTokenCell v-model="store.config.themes.transparency.preset" :options="transparencyPresets" label="Transparency policy"/></Field>
     <Field v-for="setting in patternSettings" :key="setting" :label="generatorPatternLabel(setting)"><NumericTokenCell :model-value="store.config.themes.statePattern[setting]" :min="0" :max="setting==='disabledOpacity'||legacyOpacityPattern?100:4" :unit="setting==='disabledOpacity'||legacyOpacityPattern?'%':undefined" :aria-label="setting+' generator parameter'" @update:model-value="setGeneratorPattern(setting,$event)"/></Field>
    </div>
   </AccordionSection>
   <div class="surface-opacity-settings">
    <Field label="Opacity scope"><SegmentedControl v-model="opacityScope" :items="opacityScopes" label="Surface opacity scope" size="md"/></Field>
    <small>{{opacityScope==='global'?'Shared across all intents, prominence levels and Light/Dark for each treatment and state.':'Local opacity applies to the selected token and mode. Derived variants inherit it until overridden.'}}</small>
   </div>
  </div>
  <template v-else>
   <div v-if="isSurface&&showBase&&!linkedSurface" class="surface-base-settings">
   <Field class="surface-base-color" label="Base color scope"><Select v-model="baseScope" :items="baseScopes" aria-label="Base color scope" :title="baseScopeDescription"/></Field>
     <Field :label="baseScope==='prominence'&&prominence!=='low'?'Variant base color':'Low base color'" class="surface-base-color" :title="baseScopeDescription">
      <InteractiveBaseControl compact :path="basePath" :options="options" :modes="[mode]"/>
     </Field>
     <Field :label="baseScope==='prominence'&&prominence!=='low'&&baseColor?'Variant base opacity':'Low base opacity'" class="surface-base-color" :title="baseColor?alphaDescription:'Default Background opacity shared by all intents, prominence levels and modes of this treatment'">
      <Select v-if="baseColor" :model-value="alphaPath" :items="alphaOptions"
       :aria-label="'Low base opacity · '+baseColor.name" :title="alphaDescription" @update:model-value="setBaseAlpha">
       <template #trigger-leading><img :src="opacityIcon" alt=""/></template>
       <template #menu-top><small>{{alphaDescription}}</small></template>
      </Select>
      <AppearanceOpacityControl v-else compact stacked scope="global"  :path="`${ALMA_SURFACE_MODEL_ROOT}/intent/${intent}/treatment/${treatment}/prominence/low/state/default/background`" :mode="mode"/>
     </Field>
   </div>
   <div v-if="isSurface" class="surface-setup-tools">
    <Tabs v-model="setupTab" :items="setupTabs" label="Surface setup sections" list-only :panel-id="setupPanelId" :ids="setupTabIds" class="surface-setup-tabs"/>
    <AddChannel v-if="canEditChannels && !hasEffect && channelAllowed(store.project,'effect',store.activeTarget?.id)" :available="['effect']" @add="toggleEffect(true)"/>
    <div v-if="showBase" class="surface-base-actions">
     <Button size="sm" intent="action" treatment="transparent" :disabled="!baseCounts.overridden" :title="`Reset ${mode} overrides for ${baseScopeDescription}`" @click="resetOverrides">Reset overrides</Button>
     <small v-if="baseCounts.overridden" :title="baseCounts.inherited+' mappings inherit this base'">{{baseCounts.overridden}} local {{baseCounts.overridden===1?'override':'overrides'}} kept</small>
    </div>
   </div>
   <div :id="isSurface?setupPanelId:undefined" :role="isSurface?'tabpanel':undefined" :aria-labelledby="isSurface?setupTabIds.trigger(setupTab):undefined" class="surface-setup-panel">
   <SurfaceStatePatternSettings v-if="isSurface&&setupTab==='pattern'" :key="treatment" :treatment="treatment as ColorTreatment"/>
   <template v-else>
  <Field v-if="isSurface&&advanced" label="Compare"><EnumTokenCell v-model="comparison" :options="[{value:'none',label:'Selected variant'},{value:'intents',label:'All intents'},{value:'treatments',label:'All treatments'}]" label="State matrix comparison"/></Field>
  <AppearanceChannelTable :label="`${ownerTitle} ${mode} colors`" :heading="isSurface?'State':'Appearance'"
   :rows="rows.slice(0,limit)" :channels="channels" :title-for="channelLabel" :active-state="activeState"
   :path-for="(row,channel)=>channel==='effect'?row.key+'/effect':row.cells[channel]?appearancePath(row.cells[channel]):undefined"
   :removable="canEditChannels && hasEffect ? ['effect'] : []" @remove="toggleEffect(false)"
   @select="(row,channel)=>selectCell(row.cells[channel])">
    <template #name="{row}">
     <div class="surface-state-specimen" :class="{'has-checker':!isSurface&&!row.key.endsWith('/accessibility/focusRing')}" :style="{ backgroundColor: previewBackground }">
      <Button v-if="isSurface" class="surface-state-button" size="md" :intent="row.intent as ButtonProps['intent']" :treatment="row.treatment as ButtonProps['treatment']" :prominence="prominence as ButtonProps['prominence']" :state="row.state as ButtonProps['state']" :style="sampleStyle(row)" @click="emit('selection',row.key)">{{humanize(row.state)}}</Button>
      <button v-else type="button" class="archetype-state-button" @click="emit('selection',row.key)">
       <ElevationSample v-if="isElevation" :level="row.key.split('/').at(-1)" :mode="mode" :product="ownerPath.split('/')[1]"/>
       <span v-else class="archetype-state-swatch" :style="archetypeSampleStyle(row)"><PaletteIcon v-if="isIcon" aria-hidden="true"/><template v-else>Aa</template></span>
       <span>{{row.label}}</span>
      </button>
     </div>
     <small v-if="isElevation" class="elevation-foundation-reference">{{depthReference(row)}}</small>
     <small v-if="isSurface&&comparison!=='none'">{{row.intent}} / {{row.treatment}}</small>
     <template v-if="isSurface||rowContrast(row).length<=1">
      <small v-for="pair in rowContrast(row)" :key="pair.id" class="surface-contrast-status" :data-status="pair.status" :title="`${pair.foreground} → ${pair.background}${pair.reason?' · '+pair.reason:''}`">{{contrastCaption(pair)}}</small>
     </template>
     <details v-else class="surface-contrast-details">
      <summary>{{contrastSummary(row)}} · {{rowContrast(row).length}} checks</summary>
      <small v-for="pair in rowContrast(row)" :key="pair.id" class="surface-contrast-status" :data-status="pair.status" :title="`${pair.foreground} → ${pair.background}${pair.reason?' · '+pair.reason:''}`">{{contrastCaption(pair)}}</small>
     </details>
    </template>
    <template #default="{row,channel}">
     <EffectField v-if="channel==='effect'&&(isElevation||rowEffects(row))" :bindings="rowEffects(row)"
       :state="(row.state||'default') as InteractionState" :mode="mode" :label="(isElevation?row.label:row.state)+' '+mode+' effect'"
       :fallback="isElevation?elevationEffect(level(row)):undefined" @change="writeEffect(row,$event)"/>
     <template v-else-if="row.cells[channel]">
      <AppearanceColorField :model-value="stateReference(row.cells[channel])" :path="appearancePath(row.cells[channel])" :options="options" :mode="mode" :status="status(row.cells[channel])" :resettable="appearanceColorIsOverridden(store.config,appearancePath(row.cells[channel]),mode)" :label="`${isSurface?`${row.intent} ${row.treatment} ${row.state}`:row.label} ${channel} ${mode}`" :opacity-scope="isSurface?opacityScope:'local'" @update:model-value="write(row.cells[channel],$event)" @reset="reset(row.cells[channel])"/>
      <details class="surface-cell-details"><summary :aria-label="`Details for ${isSurface?row.state:row.label} ${channel}`" title="State settings and source">⋯</summary>
       <KeyColorOffset v-if="isSurface && channel==='background' && !linkedSurface && (prominence==='low'||baseScope==='prominence')" :token="row.cells[channel]" :state="row.state" :path="appearancePath(row.cells[channel])" :mode="mode"/>
       <AppearanceOpacityControl :path="appearancePath(row.cells[channel])" :mode="mode"/>
       <Button size="sm" intent="action" treatment="transparent" @click="inspected=appearancePath(row.cells[channel])">Inspect source</Button>
      </details>
     </template><span v-else class="surface-empty-cell">—</span>
    </template>
  </AppearanceChannelTable>
  <p v-if="!rows.length" class="matrix-empty">No colors match this selection.</p>
  <Button v-if="rows.length>limit" size="sm" intent="action" treatment="transparent" @click="limit+=36">Show more rows</Button>
  <div v-if="isSurface&&!linkedSurface" class="surface-more-options">
   <Button size="sm" intent="action" treatment="transparent" :aria-expanded="advanced" @click="toggleComparison">{{advanced?'Done comparing':'Compare variants'}}</Button>
  </div>
   </template>
   </div>
  </template>
  <DependencyInspector v-if="inspected" :path="inspected" :mode="mode" @close="inspected=''"/>
 </section>
</template>
<script setup lang="ts">
import {Field,Button,PaletteIcon,Select,SegmentedControl,Tabs,AccordionSection,dsPrefix} from '@alma-tokens/ds-vue';
import {computed,ref,watch,onActivated,useId,type CSSProperties} from 'vue';
import EnumTokenCell from './EnumTokenCell.vue';
import BackgroundLayerSettings from './BackgroundLayerSettings.vue';
import {previewLayers,backgroundTarget} from '../../backgroundLayers';
import BackgroundEffectSettings from './BackgroundEffectSettings.vue';
import {backgroundEffectOwner,backgroundBlur} from '../../backgroundEffects';
import NumericTokenCell from './NumericTokenCell.vue';
import TokenAxisSlice from './TokenAxisSlice.vue';
import TargetScope from './TargetScope.vue';
import {targetEffects} from './targetEffects';
import {channelAllowed} from '../../projectInteraction';
import AddChannel from './AddChannel.vue';
import AppearanceChannelTable from './AppearanceChannelTable.vue';
import {colorChannels} from '../../appearanceChannels';
import EffectField from './EffectField.vue';
import {effectReference,elevationEffect,type EffectBindings} from '../../metaEffects';
import {useEffectPreview} from '../../useEffectPreview';
import AppearanceColorField from './AppearanceColorField.vue';
import AppearanceOpacityControl from './AppearanceOpacityControl.vue';
import DependencyInspector from './DependencyInspector.vue';
import InteractiveBaseControl from '../InteractiveBaseControl.vue';
import SurfaceProminenceSettings from './SurfaceProminenceSettings.vue';
import SurfaceStatePatternSettings from './SurfaceStatePatternSettings.vue';
import {PROMINENCES,SEMANTIC_AXES,semanticAxes} from '../../../semanticPath';
import {useThemeBuilderStore} from '../../store';
import {useTokenAuthoring} from '../../useTokenAuthoring';
import {elevationDepthPath} from '../../elevation';
import ElevationSample from '../ElevationSample.vue';
import {appearancePreviewBackground,previewFocusRing} from '../../workbench/appearancePalette';
import {ALMA_SURFACE_MODEL_ROOT,ALMA_INTERACTION_STATES,ALMA_COLOR_TREATMENTS,type InteractionState,type ColorTreatment,type ThemeMode,type ResolvedAlias} from '../../domain';
import {appearancePath} from '../../tokenArchitecture';
import KeyColorOffset from './KeyColorOffset.vue';
import {resolveBaseColor} from '../../interactiveInheritance';
import opacityIcon from '../../../../assets/navigation/opacityToken.svg';
import {isMetaColor,metaColors,metaColorPath,metaChannel,saveKeyColors} from '../../metaColors';
import {appearanceColorIsOverridden,appearanceIsOverridden,writeAppearanceReference,resetAppearanceReference} from '../../tokenAuthoringMutations';
import {colorSwatchValue,filterTokenItems,formatTokenValue,type EditorValueStatus,type TokenFilter} from '../../tokenAuthoring';
import type {ContrastResult} from '../../contrast';
import {matchesMatrixSlice} from '../../tokenMatrix';
import {usesOpacityStateGeneration} from '../../surfaceModel';
type ButtonProps=InstanceType<typeof Button>['$props'];
const emit=defineEmits<{selection:[path:string]}>();
const props=withDefaults(defineProps<{
 mode:ThemeMode;
 linkedSurface?:string;
 activeState?:string;
 query?:string;
 filter?:TokenFilter;
 showBase?:boolean;
 settingsOnly?:boolean;
 initialTab?:'tokens'|'pattern';
 ownerPath?:string;
 referenceOptions?:{value:string;label:string}[];
}>(),{query:'',filter:'all',showBase:true,settingsOnly:false,initialTab:'tokens',ownerPath:ALMA_SURFACE_MODEL_ROOT});
const store=useThemeBuilderStore(),catalog=useTokenAuthoring();
const intent=ref('action'),treatment=ref('solid'),prominence=ref('low'),comparison=ref('none'),advanced=ref(false),limit=ref(36),inspected=ref(''),baseScope=ref('intent');
const effectOwner=computed(()=>backgroundEffectOwner(`${props.ownerPath}${props.ownerPath===ALMA_SURFACE_MODEL_ROOT?`/treatment/${treatment.value}`:''}/background`));
const blur=computed(()=>effectOwner.value?backgroundBlur(store.config,store.previewAppearance,effectOwner.value,store.generated.foundations):0);
const backdropFilter=computed(()=>blur.value?`blur(${blur.value}px)`:undefined);
const slice=ref<Record<string,string>>({});
const opacityScope=ref<'global'|'local'>('local');
const prominenceScope=ref('global');
const setupTab=ref<string>(props.initialTab);
const setupTabs=[{value:'tokens',label:'Tokens'},{value:'pattern',label:'State pattern'}];
const setupPanelId=`${useId()}-surface-setup-panel`;
const setupTabIds={trigger:(value:string)=>`${setupPanelId}-${value}`};
const prominenceScopes=[{value:'global',label:'Surface defaults'},{value:'intent',label:'This intent'},{value:'treatment',label:'This treatment'}];
const opacityScopes=[{value:'global',label:'Global'},{value:'local',label:'Local'}];
const patternSettings=['hover','pressed','focused','disabledOpacity'] as const;
const transparencyPresets=[{value:'opaque',label:'Opaque'},{value:'subtle',label:'Subtle states'},{value:'layered',label:'Layered surfaces'},{value:'glass',label:'Glass'},{value:'custom',label:'Custom rules'}];
const legacyOpacityPattern=computed(()=>usesOpacityStateGeneration(store.config.themes.statePattern,store.config.themes.transparency));
function generatorPatternLabel(setting:typeof patternSettings[number]){
 if(setting==='disabledOpacity')return 'Disabled opacity';
 return legacyOpacityPattern.value?humanize(setting)+' opacity':'Extended '+setting+' tone';
}
function setGeneratorPattern(setting:typeof patternSettings[number],value:number){
 if(!Number.isFinite(value))return;
 store.config.themes.statePattern[setting]=Math.max(0,Math.min(setting==='disabledOpacity'||legacyOpacityPattern.value?100:4,Math.round(value)));
}
const isSurface=computed(()=>props.ownerPath===ALMA_SURFACE_MODEL_ROOT);
const isElevation=computed(()=>props.ownerPath.split('/').at(-1)==='elevation');
const isIcon=computed(()=>props.ownerPath.endsWith('/archetypes/icon'));
function channelLabel(channel:string){if(isElevation.value && channel==='background')return 'Shadow color';return channel==='foreground'&&!isSurface.value?(isIcon.value?'Icon':'Text'):humanize(channel);}
const ownerTitle=computed(()=>humanize(props.ownerPath.split('/').at(-1)??''));
const tokens=computed(()=>store.generated.canonicalTheme.filter(token=>appearancePath(token).startsWith(props.ownerPath+'/')));
// A palette change keeps the same axes. Preserve item identity so that the
// segmented indicator doesn't measure unchanged labels during the switch.
const tokenPaths=computed<string[]>(previous=>{
 const paths=tokens.value.map(appearancePath);
 return previous?.length===paths.length&&paths.every((path,i)=>path===previous[i])?previous:paths;
});
const axesByPath=computed(()=>tokenPaths.value.map(path=>semanticAxes(path)));
const values=(axis:string)=>[...new Set(axesByPath.value.map(axes=>axes[axis]).filter(Boolean))];
const intents=computed(()=>values('intent')),treatments=computed(()=>values('treatment'));
const prominenceItems=computed(()=>{
 const levels=values('prominence');
 return PROMINENCES.filter(value=>levels.includes(value)).map(value=>({value,label:humanize(value)}));
});
const namedChannels=[...colorChannels,'icon'];
const canEditChannels=computed(()=>isSurface.value&&!props.linkedSurface&&setupTab.value==='tokens'&&comparison.value==='none');
const {preview:previewEffect,effects}=useEffectPreview();
const surfaceEffects=computed(()=>store.config.themes.default?.surfaceEffects??{});
const hasEffect=computed(()=>!!surfaceEffects.value[selectionPath.value]);
const level=(row:AppearanceRow)=>row.key.split('/').at(-1)!;
const variantPath=(row:AppearanceRow)=>row.key.split('/state/')[0];
function rowEffects(row:AppearanceRow){
 return isElevation.value?store.config.themes.default?.elevationEffects?.[level(row)]:targetEffects(store.activeTarget,surfaceEffects.value[variantPath(row)],row.state as InteractionState,props.mode,state=>variantPath(row)+'/state/'+state+'/effect');
}
function writeEffect(row:AppearanceRow,value:EffectBindings){
 if(isSurface.value&&store.targetValue(row.key+'/effect',props.mode,value[row.state as InteractionState]?.[props.mode]??'inherit'))return;
 if(isSurface.value)value={...surfaceEffects.value[variantPath(row)],[row.state]:value[row.state as InteractionState]};
 store.editTokens(()=>{
  const theme=store.config.themes.default??={};
  if(isElevation.value)(theme.elevationEffects??={})[level(row)]=value;
  else (theme.surfaceEffects??={})[variantPath(row)]=value;
 });
}
function toggleEffect(enabled:boolean){
 if(!canEditChannels.value)return;
 store.editTokens(()=>{
  const records=(store.config.themes.default??={}).surfaceEffects??={};
  if(enabled)records[selectionPath.value]??={};
  else delete records[selectionPath.value];
 });
}
function channelOf(path:string){const last=path.split('/').at(-1)!;return namedChannels.includes(last)?last:'color';}
function rowKey(path:string){return channelOf(path)==='color'?path:path.slice(0,path.lastIndexOf('/'));}
const channels=computed(()=>{
 const result=[...namedChannels,'color'].filter(channel=>tokenPaths.value.some(path=>channelOf(path)===channel));
 if(isElevation.value||isSurface.value&&(comparison.value==='none'?hasEffect.value:rows.value.some(row=>rowEffects(row))))result.push('effect');
 return result.filter(channel=>!isSurface.value||channelAllowed(store.project,channel,store.activeTarget?.id));
});
const selectionPath=computed(()=>isSurface.value?`${ALMA_SURFACE_MODEL_ROOT}/intent/${intent.value}/treatment/${treatment.value}/prominence/${prominence.value}`:props.ownerPath);
const baseScopes=[{value:'surface',label:'All Surface variants'},{value:'intent',label:'Whole intent'},{value:'treatment',label:'This treatment'},{value:'prominence',label:'This prominence'}];
const basePath=computed(()=>baseScope.value==='surface'?ALMA_SURFACE_MODEL_ROOT:baseScope.value==='intent'?`${ALMA_SURFACE_MODEL_ROOT}/intent/${intent.value}`:baseScope.value==='treatment'?`${ALMA_SURFACE_MODEL_ROOT}/intent/${intent.value}/treatment/${treatment.value}`:selectionPath.value);
const baseColor=computed(()=>{
 const ref=resolveBaseColor(store.config.themes.surfaceBases,basePath.value,props.mode)?.reference;
 return metaColors(store.config).find(row=>metaColorPath(row.name)===ref);
});
const alphaPath=computed(()=>baseColor.value?metaChannel(metaColorPath(baseColor.value.name),'opacity'):'');
const alphaDescription=computed(()=>alphaPath.value+' · '+(baseColor.value?.[`${props.mode}OpacityRef`]??'opacity/100')+' · Changes apply to all uses of this key');
const alphaOptions=computed(()=>[
 {value:alphaPath.value,label:alphaPath.value},
 ...store.config.foundations.alphaSteps.map(step=>({value:'opacity/'+step,label:'opacity/'+step})),
]);
function setBaseAlpha(value:string) {
 const color=baseColor.value;
 if(!color||!store.config.foundations.alphaSteps.some(step=>'opacity/'+step===value))return;
 store.editTokens(()=>saveKeyColors(store.config,metaColors(store.config).map(row=>row.name===color.name?{...row,[props.mode+'OpacityRef']:value}:row)));
}
const baseScopeDescription=computed(()=>baseScope.value==='surface'?'Applies across all intents, treatments and prominence levels':baseScope.value==='intent'?`Applies across ${intent.value} treatments and prominence levels`:baseScope.value==='treatment'?`Applies across ${intent.value} / ${treatment.value} prominence levels`:'Applies to this variant');
const baseCounts=computed(()=>{const affected=tokens.value.filter(token=>appearancePath(token).startsWith(basePath.value+'/')),overridden=affected.filter(token=>appearanceIsOverridden(store.config,appearancePath(token),props.mode)).length;return{inherited:affected.length-overridden,overridden:overridden+effectOverridePaths.value.length};});
const failures=computed(()=>new Set(store.contrast.filter(pair=>pair.status==='fail'&&pair.mode===props.mode).map(pair=>pair.foreground)));
interface AppearanceRow {
 key:string;
 label:string;
 intent:string;
 treatment:string;
 state:string;
 cells:Record<string,ResolvedAlias>;
}
function rowLabel(key:string){
 if(isIcon.value&&key===props.ownerPath)return 'Default';
 const suffix=key.slice(props.ownerPath.length).split('/').filter(Boolean);
 const axes=semanticAxes(key);
 return suffix.filter(part=>!SEMANTIC_AXES.some(axis=>axis===part&&axis in axes)).map(humanize).join(' / ')||ownerTitle.value;
}
function stateReference(token:ResolvedAlias){
 const reference=token[props.mode],path=appearancePath(token);
 const override=store.activeTarget?.overrides.cells?.[path]?.[props.mode];
 if(override)return override;
 if(!isSurface.value||!path.endsWith('/background')||isMetaColor(reference)||appearanceColorIsOverridden(store.config,path,props.mode))return reference;
 // A generated tone can differ from the key that drives the state.
 const base=resolveBaseColor(store.config.themes.surfaceBases,path,props.mode);
 if(!base||!isMetaColor(base.reference))return reference;
 return prominence.value==='low'||semanticAxes(base.source).prominence===prominence.value?base.reference:reference;
}
function status(token:ResolvedAlias):EditorValueStatus {
 if(!token[`${props.mode}Hex`])return 'invalid';
 if(appearanceColorIsOverridden(store.config,appearancePath(token),props.mode))return 'overridden';
 return isSurface.value||token[props.mode].startsWith('theme/')?'inherited':'reference';
}
const rows=computed(()=>{
 const groups=new Map<string,AppearanceRow>();
 const visible=store.visibleStates(props.ownerPath,ALMA_INTERACTION_STATES,store.showInactive);
 for(const [index,token] of tokens.value.entries()){
  const path=tokenPaths.value[index],axes=axesByPath.value[index];
  if(isSurface.value){
   if(axes.state&&!visible.includes(axes.state))continue;
   if(axes.prominence!==prominence.value||comparison.value!=='intents'&&axes.intent!==intent.value||comparison.value!=='treatments'&&axes.treatment!==treatment.value)continue;
  }else if(!matchesMatrixSlice(path,slice.value))continue;
  const overridden=appearanceIsOverridden(store.config,path,props.mode);
  const key=rowKey(path);
  if(!filterTokenItems([{path,label:token.label,statuses:[overridden?'overridden':status(token)],modified:overridden,referenced:true,contrastFailure:failures.value.has(path)}],props.query,props.filter).length){
   const level=key.split('/').at(-1)!;
   const bindings=isElevation.value?store.config.themes.default?.elevationEffects?.[level]:surfaceEffects.value[key.split('/state/')[0]];
   if(!isElevation.value&&!bindings)continue;
   const state=(axes.state??'default') as InteractionState;
   const ref=effectReference(bindings,state,props.mode,isElevation.value?elevationEffect(level):undefined);
   const modified=bindings?.[state]?.[props.mode]!==undefined;
   if(!filterTokenItems([{path:key+'/effect',label:ref+' '+(effects.value[ref]?.label??''),statuses:[modified?'overridden':'inherited'],modified,referenced:ref!=='none'}],props.query,props.filter).length)continue;
  }
  const row=groups.get(key)??{key,label:rowLabel(key),intent:axes.intent??'',treatment:axes.treatment??'',state:axes.state??'',cells:{}};
  row.cells[channelOf(path)]=token;
  groups.set(key,row);
 }
 const result=[...groups.values()];
 if(isSurface.value)result.sort((a,b)=>a.intent.localeCompare(b.intent)||a.treatment.localeCompare(b.treatment)||ALMA_INTERACTION_STATES.indexOf(a.state as 'default')-ALMA_INTERACTION_STATES.indexOf(b.state as 'default'));
 return result;
});
const options=computed(()=>props.referenceOptions??[
 ...[...new Set([...store.generated.colorRoles,...store.generated.colors].map(token=>token.name))].map(value=>({value,label:value})),
 ...store.generated.canonicalTheme.filter(token=>isMetaColor(token.id)).map(token=>({value:token.id,label:token.label})),
]);
function toggleComparison(){advanced.value=!advanced.value;if(!advanced.value)comparison.value='none';}
function humanize(text:string){return text.replace(/([a-z])([A-Z])/g,'$1 $2').replace(/-/g,' ').replace(/^./,c=>c.toUpperCase());}
const contrastByState=computed(()=>{
 const groups=new Map<string,Map<string,ContrastResult>>();
 for(const pair of store.contrast){
  if(pair.mode!==props.mode||!pair.foreground.startsWith(props.ownerPath+'/'))continue;
  const key=rowKey(pair.foreground);
  const checks=groups.get(key)??new Map<string,ContrastResult>();checks.set(pair.id,pair);groups.set(key,checks);
 }
 return groups;
});
function rowContrast(row:AppearanceRow){return [...(contrastByState.value.get(row.key)?.values()??[])];}
function contrastSummary(row:AppearanceRow){
 const checks=rowContrast(row);
 return checks.some(pair=>pair.status==='fail')?'WCAG FAIL':checks.some(pair=>pair.status==='unchecked')?'WCAG NOT CHECKED':checks.every(pair=>pair.status==='exempt')?'WCAG EXEMPT':'WCAG PASS';
}
function contrastCaption(pair:ContrastResult){
 const status=pair.status==='unchecked'?'NOT CHECKED':pair.status.toUpperCase();
 const ratio=pair.ratio===null?'':` · ${(Math.floor(pair.ratio*100)/100).toFixed(2)}:1/${pair.minimum}:1`;
 return `WCAG ${status}${ratio}`;
}
const tokenByPath=computed(()=>new Map(tokens.value.map(token=>[appearancePath(token),token])));
function sampleColor(row:AppearanceRow,channel:string){
 const token=tokenByPath.value.get(channel==='color'?row.key:`${row.key}/${channel}`)??row.cells[channel];
 const value=token?catalog.resolved(appearancePath(token),props.mode):undefined;
 return typeof value==='string'&&colorSwatchValue(value)?value:undefined;
}
function sampleStyle(row:AppearanceRow):CSSProperties{
 return {
  opacity:catalog.surfaceRootOpacity(row.treatment,row.state),
  ...previewEffect(effectReference(rowEffects(row),row.state as InteractionState,props.mode),props.mode),
  ...previewFocusRing(catalog.resolved,props.mode,props.ownerPath.split('/')[1]??'default',store.config.axes!.selection.density),
  ...previewLayers(store.config,store.previewAppearance,backgroundTarget(row.key),semanticAxes(row.key).state,store.generated.colorRoles),
  '--preview-backdrop-filter':backdropFilter.value,
  [`--${dsPrefix}-button-surface-background`]:sampleColor(row,'background')??'transparent',
  [`--${dsPrefix}-button-surface-foreground`]:sampleColor(row,'foreground')??'var(--workspace-text)',
  [`--${dsPrefix}-button-surface-border`]:sampleColor(row,'border')??'transparent',
 };
}
function rowDepthPath(row:AppearanceRow){return elevationDepthPath(row.key.split('/').at(-1)!);}
function depthReference(row:AppearanceRow){
 const path=rowDepthPath(row),token=catalog.index.value.get(path);
 const mode=store.config.axes!.selection.density;
 const reference=token?.references?.[mode]??token?.references?.reference;
 const depth=catalog.resolved(path,mode);
 return typeof depth==='number'?`${reference??path} · ${formatTokenValue(depth,'px')}`:reference??path;
}
function archetypeSampleStyle(row:AppearanceRow):CSSProperties{
 const background=sampleColor(row,'background')??sampleColor(row,'color');
 const foreground=sampleColor(row,'foreground')??sampleColor(row,'icon');
 return {...previewLayers(store.config,store.previewAppearance,effectOwner.value),'--preview-backdrop-filter':backdropFilter.value,backgroundColor:background,color:foreground??'transparent',borderColor:sampleColor(row,'border')??'transparent'};
}
const previewBackground=computed(()=>appearancePreviewBackground(catalog.resolved,props.mode,props.ownerPath.split('/')[1]));
function selectCell(token?:ResolvedAlias){if(token)emit('selection',appearancePath(token));}
function write(token:ResolvedAlias,reference:string){if(!catalog.problem(appearancePath(token),reference,props.mode)&&options.value.some(option=>option.value===reference)&&!store.targetValue(appearancePath(token),props.mode,reference))store.editTokens(()=>writeAppearanceReference(store.config,token,props.mode,reference));}
function reset(token:ResolvedAlias){if(store.targetValue(appearancePath(token),props.mode))return;store.editTokens(()=>resetAppearanceReference(store.config,appearancePath(token),props.mode,false));}
const effectOverridePaths=computed(()=>Object.entries(surfaceEffects.value).filter(([path,bindings])=>
 (path===basePath.value||path.startsWith(basePath.value+'/'))&&Object.values(bindings).some(pair=>pair[props.mode]!==undefined)));
function resetOverrides(){
 const affected=tokens.value.map(appearancePath).filter(path=>path.startsWith(basePath.value+'/')&&appearanceIsOverridden(store.config,path,props.mode));
 if(affected.length||effectOverridePaths.value.length)store.editTokens(()=>{
  for(const [,bindings] of effectOverridePaths.value)for(const pair of Object.values(bindings))delete pair[props.mode];
  for(const path of affected)resetAppearanceReference(store.config,path,props.mode);
 });
}
function selectAxes(path:string){
 if(isSurface.value){
  const axes=semanticAxes(path);
  intent.value=axes.intent??intent.value;
  treatment.value=axes.treatment??treatment.value;
  prominence.value=axes.prominence??prominence.value;
 }else if(!matchesMatrixSlice(path,slice.value))slice.value={};
}
function reveal(path:string){
 setupTab.value='tokens';
 selectAxes(path);
 if(!path.includes('/state/'))baseScope.value=path.includes('/prominence/')?'prominence':path.includes('/treatment/')?'treatment':path.includes('/intent/')?'intent':'surface';
}
watch(()=>props.linkedSurface,path=>{if(path)selectAxes(path);},{immediate:true});
defineExpose({reveal});
watch([intent,treatment,prominence,slice],()=>{limit.value=36;emit('selection',selectionPath.value);},{immediate:true});
watch(()=>props.query,value=>{if(value)setupTab.value='tokens';});
onActivated(()=>emit('selection',selectionPath.value));
</script>
<style scoped lang="scss">
@use "../../../../../../../packages/tokens/scss/prefix" as *;
@use "../../../../../../../packages/tokens/scss/foundation/metrics/spacing.scss" as *;
@use "../../../../../../../packages/tokens/scss/foundation/typography/metrics.scss" as type;
@use "./tokenEditorLayout" as layout;
@use "../../workbench/previewCheckerboard" as preview;

.surface-state-matrix {
  display: grid;
  gap: 24px;
}
.surface-axis-controls {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) minmax(184px, auto);
  align-items: start;
  gap: 12px;
  padding-block: 24px;
}
.surface-opacity-settings {
  display: grid; grid-template-columns: minmax(0,1fr); gap: 8px 12px; align-items: start;
  small { grid-column: 1/-1; color: var(--workspace-muted); font-size: 12px; }
}
.is-surface-setup {
  --surface-setup-label-width: #{$spacing-12 + $spacing-9 + $spacing-2};
  gap: 0;
}
.is-surface-setup > .surface-axis-controls {
  padding-block: $spacing-9;
  border-bottom: var(--#{$prefix}-sizing-strokewidth-2) solid var(--workspace-border);
}
.surface-base-settings { display:grid; gap:$spacing-4; padding-block:$spacing-6; }
.surface-global-settings { display: grid; gap: $spacing-6; padding-block: $spacing-8; }
.surface-global-settings > small { color: var(--workspace-muted); font-size: type.$font-size-2; line-height: type.$line-height-2; }
.surface-setup-tools { display: flex; justify-content: space-between; align-items: center; gap: $spacing-5; padding: $spacing-5 $spacing-4; flex-wrap: wrap; }
.surface-setup-tabs { @include layout.section-tabs; }
.surface-setup-panel { min-width: 0; }
.surface-base-color {
  display: grid; grid-template-columns: var(--surface-setup-label-width) minmax(0,1fr);
  align-items: center; gap: $spacing-4; padding-block: $spacing-2;
}
.surface-base-color :deep([data-part='value-text']) { flex: 1; text-align: start; }
.surface-base-color :deep(.#{$prefix}-field__label) {
  font-size: type.$font-size-2; line-height: type.$line-height-2; color: var(--workspace-muted); font-weight: 400;
}
.surface-base-actions {
  display: grid; justify-items: end; gap: $spacing-5; margin-inline-start: auto;
  > .#{$prefix}-button {
    width: auto;
    background: var(--workspace-hover);
  }
  small { color: var(--workspace-muted); font-size: type.$font-size-2; }
}
.surface-base-color :deep(.tb-interactive-base>div) { min-width: 0; }
.surface-empty-cell { color: var(--workspace-muted); }
.surface-state-specimen {
  width: 100%;
  border-radius: $spacing-4;
  &.has-checker { @include preview.checkerboard(var(--workspace-text)); }
}
.surface-state-button.#{$prefix}-button {
  width: 100%;
  --#{$prefix}-button-surface-height: var(--#{$prefix}-sizing-size-7);
  --#{$prefix}-button-surface-radius: #{$spacing-4};
  font-size: var(--#{$prefix}-typography-label-sm-fontsize);
}
.archetype-state-button {
  display: flex; align-items: center; gap: $spacing-4; min-width: 0;
  width: 100%; padding: $spacing-2 0; border: 0; background: transparent;
  color: var(--workspace-text); font: inherit; text-align: start;
  cursor: pointer; overflow-wrap: anywhere;
}
.archetype-state-button:has(.elevation-sample) { padding: $spacing-6; gap: $spacing-6; }
.archetype-state-swatch {
  display: grid; place-items: center; flex: none;
  width: var(--#{$prefix}-sizing-size-7); height: var(--#{$prefix}-sizing-size-7);
  border: var(--#{$prefix}-sizing-strokewidth-2) solid; border-radius: $spacing-4;
  font-size: var(--#{$prefix}-typography-label-lg-fontsize); font-weight: var(--#{$prefix}-typography-label-lg-fontweight);
}
.surface-contrast-details { font-size: type.$font-size-2; color: var(--workspace-muted); }
.surface-contrast-details summary { cursor: pointer; }
.surface-contrast-details[open] > small { margin-block-start: $spacing-2; }
.elevation-foundation-reference,
.surface-contrast-status {
  display: block;
  font-family: var(--#{$prefix}-typography-code-sm-fontfamily);
  font-size: var(--#{$prefix}-typography-code-sm-fontsize);
  line-height: var(--#{$prefix}-typography-code-sm-lineheight);
  overflow-wrap: anywhere;
  &[data-status='fail'] { color: var(--#{$prefix}-color-text-error-fg); }
}
.surface-cell-details {
  position: absolute; inset: auto 0 100% auto;
  font-size: type.$font-size-2; color: var(--workspace-muted);
  &[open] { position: relative; inset: auto; grid-column: 1/-1; }
  &[open] > summary { margin-inline-start: auto; }
  summary { opacity: 0; cursor: pointer; width: fit-content; }
  > .#{$prefix}-button { width: auto; }
}
:deep(.surface-state-cell:hover) .surface-cell-details > summary,
:deep(.surface-state-cell:focus-within) .surface-cell-details > summary,
.surface-cell-details[open] > summary { opacity: 1; }
.surface-more-options { margin-block-start: $spacing-8; color: var(--workspace-muted); font-size: 12px; }
.surface-more-options summary { cursor: pointer; width: fit-content; }
.surface-more-options > div:not(.surface-opacity-settings) { display: flex; align-items: end; flex-wrap: wrap; gap: 12px; margin-top: 12px; }
.surface-more-options .#{$prefix}-field { width: auto; min-width: 160px; }
.surface-more-options .surface-opacity-settings { margin-block-start: $spacing-5; }
.surface-more-options small { color: var(--workspace-muted); }
.surface-more-options .#{$prefix}-button { width: auto; }
@container editor (max-width: 850px) {
  .surface-axis-controls { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .surface-axis-controls > .#{$prefix}-field:last-child { grid-column: 1/-1; }
}
@container editor (max-width: 380px) {
  .surface-opacity-settings, .surface-axis-controls { grid-template-columns: minmax(0, 1fr); }
  .is-surface-setup { --surface-setup-label-width: #{$spacing-11 + $spacing-9}; }
}
</style>
