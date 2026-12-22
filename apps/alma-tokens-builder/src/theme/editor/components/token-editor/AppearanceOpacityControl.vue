<template>
 <div v-if="compact" class="appearance-opacity-control" :class="{'is-stacked':stacked}" :data-overridden="!!local" :title="reference||'Inherited full opacity'">
  <span v-if="locked&&!stacked" class="appearance-opacity-readonly">{{rawReference}}</span>
  <Select v-else :disabled="locked" :model-value="locked?rawReference:globalRole?.reference??localValue" :items="locked?[{value:rawReference,label:rawReference}]:globalRole?foundationOptions:localOptions" :aria-label="`${globalRole?'Global':mode} opacity for ${path}`" @update:model-value="writeCompact"><template v-if="stacked" #trigger-leading><img :src="opacityIcon" alt=""/></template></Select>
  <small v-if="keyChannel" class="key-color-reference">→ {{keyOpacity}}</small>
  <small v-else-if="!locked&&globalRole&&(local||rawReference!==globalRole.reference)">Effective · {{rawReference}}</small>
  <small v-else-if="local&&!locked">Override</small>
 </div>
 <section v-else class="token-advanced">
  <AccordionSection :title="'Opacity · '+resolvedOpacity+' · '+(local?'overridden':'inherited')" size="sm" spacing="none" :content-padding="false">
   <EnumTokenCell v-if="!locked" :model-value="local??'inherit'" :options="options" :label="`${mode} opacity for ${path}`" @update:model-value="set"/>
   <small>{{reference||'No independent opacity reference'}}</small>
  </AccordionSection>
 </section>
</template>
<script setup lang="ts">
import {AccordionSection,Select} from '@alma-tokens/ds-vue';
import opacityIcon from '../../../../assets/navigation/opacityToken.svg';
import {computed} from 'vue';
import EnumTokenCell from './EnumTokenCell.vue';
import {useThemeBuilderStore} from '../../store';
import {useTokenAuthoring} from '../../useTokenAuthoring';
import {formatTokenValue} from '../../tokenAuthoring';
import {surfaceOpacityRoleId} from '../../tokenArchitecture';
import {metaChannel} from '../../metaColors';
import {semanticAxes,SURFACE_MODEL_ROOT} from '../../../semanticPath';
import type {ThemeMode,AlphaSelection} from '../../domain';

const props=defineProps<{path:string;mode:ThemeMode;keyColor?:string;compact?:boolean;stacked?:boolean;readonly?:boolean;scope?:'global'|'local'}>();
const store=useThemeBuilderStore(),catalog=useTokenAuthoring();
const locked=computed(()=>props.readonly);
const local=computed(()=>{
 const value=store.config.themes.transparency.overrides[props.path]?.[props.mode];
 return value==='inherit'?undefined:value;
});
const semanticRole=computed(()=>{
 if(!props.path.startsWith(SURFACE_MODEL_ROOT+'/'))return;
 const axes=semanticAxes(props.path),channel=props.path.split('/').at(-1);
 if(!axes.treatment||!axes.state||!channel)return;
 return store.config.opacity.find(role=>role.id===surfaceOpacityRoleId(axes.treatment,axes.state,channel));
});
const globalRole=computed(()=>props.scope==='global'?semanticRole.value:undefined);
const reference=computed(()=>{
 const seen=new Set<string>();
 let path=props.path;
 while(path&&!seen.has(path)){
  seen.add(path);
  const token=catalog.index.value.get(path),opacity=token?.opacityReferences?.[props.mode];
  if(opacity)return opacity;
  path=token?.references?.[props.mode]??'';
 }
});
const rawReference=computed(()=>reference.value?store.config.opacity.find(role=>role.id===reference.value)?.reference??reference.value:'opacity/100');
const keyChannel=computed(()=>props.keyColor&&!globalRole.value&&!local.value&&!locked.value?metaChannel(props.keyColor,'opacity'):undefined);
const keyOpacity=computed(()=>props.keyColor&&catalog.index.value.get(props.keyColor)?.opacityReferences?.[props.mode]||rawReference.value);
const resolvedOpacity=computed(()=>{
 const value=catalog.resolved(rawReference.value);
 return typeof value==='number'?formatTokenValue(value*100,'%'):'Unresolved';
});
const steps=computed(()=>[...new Set([...store.config.foundations.alphaSteps,100])].sort((a,b)=>b-a));
const foundationOptions=computed(()=>steps.value.map(value=>({value:`opacity/${value}`,label:`opacity/${value}`})));
const options=computed(()=>[{value:'inherit',label:'Use semantic opacity'},...steps.value.map(value=>({value:value>=100?'opaque':`alpha/${value}`,label:value+'%'}))]);
const localValue=computed(()=>local.value==='opaque'?'opacity/100':local.value?.replace(/^alpha\//,'opacity/')??'inherit');
const localOptions=computed(()=>[{value:'inherit',label:local.value?'Use inherited opacity':keyChannel.value??rawReference.value},...foundationOptions.value.map((option,index)=>index===0?{...option,dividerBefore:true}:option)]);
function set(value:string){
 if(locked.value)return;
 if(!options.value.some(option=>option.value===value))return;
 store.editTokens(()=>{
  const records=store.config.themes.transparency.overrides;
  if(value==='inherit'){
   if(records[props.path]){
    delete records[props.path][props.mode];
    if(!Object.keys(records[props.path]).length)delete records[props.path];
   }
  }else{
   records[props.path]??={};
   records[props.path][props.mode]=value as AlphaSelection;
  }
 });
}
function writeCompact(value:string){
 if(locked.value)return;
 const role=globalRole.value;
 if(role){
  if(foundationOptions.value.some(option=>option.value===value))store.editTokens(()=>{role.reference=value;});
 }else set(value==='opacity/100'?'opaque':value.replace(/^opacity\//,'alpha/'));
}
</script>
<style scoped lang="scss">
@use "../../../../../../../packages/tokens/scss/prefix" as *;
@use "../../../../../../../packages/tokens/scss/foundation/metrics/spacing.scss" as *;
@use "../../../../../../../packages/tokens/scss/foundation/typography/metrics.scss" as type;
.appearance-opacity-control { width: 90px; min-width: 0; display: grid; align-content: center; gap: 2px; }
.appearance-opacity-control :deep(.#{$prefix}-select .#{$prefix}-select__trigger) {
 min-height: 28px; width: 100%; padding-inline: 4px; gap: 4px;
 border: 1px solid var(--workspace-border); border-radius: 6px;
 background: transparent; color: var(--workspace-muted); font: var(--shell-font); letter-spacing: normal;
}
.appearance-opacity-control :deep([data-part='value-text']) { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.appearance-opacity-control[data-overridden='true'] :deep(.#{$prefix}-select__trigger) { color: var(--workspace-text); }
.appearance-opacity-readonly { display:block; min-height:28px; padding:6px 4px; box-sizing:border-box; font:var(--shell-font); letter-spacing:normal; color:var(--workspace-muted); }
.appearance-opacity-control small { font-size: 10px; color: var(--workspace-muted); }
.appearance-opacity-control.is-stacked { width: 100%; }
.appearance-opacity-control.is-stacked :deep(.#{$prefix}-select__trigger) {
 min-height: var(--#{$prefix}-sizing-size-5); height: var(--#{$prefix}-sizing-size-5);
 padding-inline: $spacing-4 $spacing-3; gap: $spacing-4;
 border: 0; border-radius: $spacing-4; color: var(--workspace-text);
 background: var(--workspace-hover); font-size: type.$font-size-2; line-height: type.$line-height-2;
}
.appearance-opacity-control.is-stacked :deep(.#{$prefix}-select__leading) { display: flex; flex: none; align-items: center; }
.appearance-opacity-control.is-stacked :deep([data-part='value-text']) { flex: 1; text-align: start; }
.appearance-opacity-control.is-stacked :deep([data-part='indicator']) {
 display: block; flex: none; width: $spacing-5; height: $spacing-7;
 background: url('../../../../assets/navigation/tokenSelector.svg') center no-repeat;
}
.appearance-opacity-control.is-stacked :deep([data-part='indicator'] svg) { visibility: hidden; }
</style>
