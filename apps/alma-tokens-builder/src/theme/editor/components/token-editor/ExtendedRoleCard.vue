<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { Button, Field, Icon, LabeledCheckbox, PlusIcon, Text, TextInput } from '@alma-tokens/ds-vue';
import TargetScope from './TargetScope.vue';
import {targetEffects} from './targetEffects';
import {channelAllowed} from '../../projectInteraction';
import AddChannel from './AddChannel.vue';
import AppearanceChannelTable from './AppearanceChannelTable.vue';
import AppearanceColorField from './AppearanceColorField.vue';
import EffectField from './EffectField.vue';
import { roleProblem, appearanceChannels, channelDefaults, channelLabel, hasColorPair, transferRoleOverrides, type AppearanceChannel } from '../../appearanceChannels';
import { effectReference, type EffectBindings } from '../../metaEffects';
import { useEffectPreview } from '../../useEffectPreview';
import { resetInteractiveValue, setInteractiveValue, isExplicitValue } from '../../interactiveInheritance';
import { ALMA_EXTENDED_ROOT, ALMA_EXTENDED_SURFACE_ROOT, ALMA_INTERACTION_STATES, extendedRoleTokenPath, normalizeExtendedRolePath, type ExtendedSemanticRole, type InteractionState, type ThemeApplicabilityChannel, type ThemeMode } from '../../domain';
import { useThemeBuilderStore } from '../../store';
import { useTokenAuthoring } from '../../useTokenAuthoring';

const props=defineProps<{role:ExtendedSemanticRole}>();
const emit=defineEmits<{nested:[role:ExtendedSemanticRole];remove:[id:string]}>();
const store=useThemeBuilderStore(),catalog=useTokenAuthoring();
const {preview}=useEffectPreview();
const name=ref(props.role.label),path=ref(props.role.path),error=ref('');
watch(()=>props.role.label,value=>{name.value=value;});
watch(()=>props.role.path,value=>{path.value=value;error.value='';});

const colorOptions=computed(()=>[...new Set([...store.generated.colorRoles,...store.generated.colors].map(token=>token.name))].map(value=>({value,label:value})));
const activeChannels=computed(()=>appearanceChannels.filter(channel=>props.role.channels.includes(channel)&&channelAllowed(store.project,channel,store.activeTarget?.id)));
const missingChannels=computed(()=>appearanceChannels.filter(channel=>!props.role.channels.includes(channel)&&channelAllowed(store.project,channel,store.activeTarget?.id)));
const paired=computed(()=>hasColorPair(props.role));
const prefix=computed(()=>props.role.interactive?ALMA_EXTENDED_SURFACE_ROOT:ALMA_EXTENDED_ROOT);
interface Row {key:string;state:InteractionState;mode:ThemeMode}
const rows=computed<Row[]>(()=>props.role.interactive
 ? ALMA_INTERACTION_STATES.filter(state=>store.visibleStates(props.role.id,ALMA_INTERACTION_STATES,store.showInactive).includes(state)).map(state=>({key:state,state,mode:store.previewMode}))
 : [{key:store.previewMode,state:'default',mode:store.previewMode}]);
const tokenPath=(row:Row,channel:AppearanceChannel)=>extendedRoleTokenPath(props.role,channel,row.state);
const generated=computed(()=>new Map(store.generated.canonicalTheme.filter(t=>t.extension==='custom').map(t=>[t.id,t])));
function effects(row:Row){return targetEffects(store.activeTarget,props.role.effect,row.state,row.mode,state=>extendedRoleTokenPath(props.role,'effect',state));}
function sampleStyle(row:Row){
 const color=(channel:ThemeApplicabilityChannel)=>{
  if(!props.role.channels.includes(channel))return;
  const value=catalog.resolved(tokenPath(row,channel),row.mode)??catalog.resolved(reference(row,channel),row.mode);
  return typeof value==='string'?value:undefined;
 };
 return {opacity:props.role.interactive?catalog.surfaceRootOpacity('solid',row.state):undefined,
  backgroundColor:color('background')??(!paired.value?color('foreground'):undefined),color:color('foreground'),borderColor:color('border')??'transparent',
  ...(props.role.channels.includes('effect')?preview(effectReference(effects(row),row.state,row.mode),row.mode):{})};
}
function writeEffect(row:Row,value:EffectBindings){
 if(store.targetValue(tokenPath(row,'effect'),row.mode,value[row.state]?.[row.mode]??'inherit'))return;
 store.editTokens(()=>{props.role.effect={...props.role.effect,[row.state]:value[row.state]};});
}

function validate(candidate:ExtendedSemanticRole){
 return roleProblem(store.config.themes.extended.roles,candidate);
}
function commitName(){
 const label=name.value.trim()||props.role.label;
 if(label!==props.role.label)store.editTokens(()=>{props.role.label=label;});
 name.value=label;
}
function commitPath(){
 const next=normalizeExtendedRolePath(path.value);
 error.value=validate({...props.role,path:next});
 if(error.value)return;
 if(next!==props.role.path)store.editTokens(()=>{transferRoleOverrides(store.config,props.role,{...props.role,path:next});props.role.path=next;});
 path.value=next;
}
function setInteractive(value:boolean){
 error.value=validate({...props.role,interactive:value});
 if(!error.value)store.editTokens(()=>{props.role.interactive=value;});
}
function addChannel(channel:AppearanceChannel){
 if(props.role.channels.includes(channel))return;
 error.value=validate({...props.role,channels:[...props.role.channels,channel]});
 if(error.value)return;
 store.editTokens(()=>{
  props.role.channels.push(channel);
  if(channel==='effect')props.role.effect??={};
  else props.role.values[channel]??={...channelDefaults[channel]};
 });
}
function removeChannel(channel:AppearanceChannel){
 if(props.role.channels.length<=1)return;
 store.editTokens(()=>{
  props.role.channels=props.role.channels.filter(value=>value!==channel);
  if(channel==='effect')delete props.role.effect;
 });
}
function values(channel:ThemeApplicabilityChannel){
 return props.role.values[channel]??{light:'neutral/500',dark:'neutral/500'};
}
function reference(row:Row,channel:ThemeApplicabilityChannel){
 const path=tokenPath(row,channel);
 const scoped=store.activeTarget?.overrides.cells?.[path]?.[row.mode];
 if(scoped)return scoped;
 const explicit=store.config.themes.stateOverrides?.[path];
 if(isExplicitValue(explicit,row.mode))return explicit![row.mode];
 return row.state==='default'?values(channel)[row.mode]:generated.value.get(path)?.[row.mode]??values(channel)[row.mode];
}
function overridden(row:Row,channel:ThemeApplicabilityChannel){
 return isExplicitValue(store.config.themes.stateOverrides?.[tokenPath(row,channel)],row.mode);
}
function reset(row:Row,channel:ThemeApplicabilityChannel){
 if(store.targetValue(tokenPath(row,channel),row.mode))return;
 store.editTokens(()=>resetInteractiveValue(store.config,tokenPath(row,channel),row.mode,false));
}
function writeColor(row:Row,channel:ThemeApplicabilityChannel,ref:string){
 const path=tokenPath(row,channel);
 if(!colorOptions.value.some(option=>option.value===ref)||catalog.problem(path,ref,row.mode)||store.targetValue(path,row.mode,ref))return;
 store.editTokens(()=>{
  if(row.state==='default'){
   if(overridden(row,channel))resetInteractiveValue(store.config,path,row.mode,false);
   (props.role.values[channel]??={...values(channel)})[row.mode]=ref;
  }else{
   // A newly enabled channel can be edited before the worker publishes its first result.
   const token=generated.value.get(path)??{id:path,label:props.role.label,...values(channel)};
   setInteractiveValue(store.config,path,row.mode,ref,token);
  }
 });
}
function writeOpacity(row:Row,channel:ThemeApplicabilityChannel,ref:string){
 store.editTokens(()=>{
  const entry=props.role.values[channel]??={...values(channel)};
  if(ref==='inherit')delete entry[`${row.mode}OpacityRef`];
  else entry[`${row.mode}OpacityRef`]=ref;
  const path=tokenPath(row,channel),overrides=store.config.themes.transparency.overrides;
  if(overrides[path]){delete overrides[path][row.mode];if(!Object.keys(overrides[path]).length)delete overrides[path];}
 });
}
</script>

<template>
 <section class="extended-role-card" :aria-label="role.label" :data-extension-role-id="role.id">
  <div class="extended-role-header">
   <Field label="Name"><TextInput v-model="name" size="sm" aria-label="Role name" @blur="commitName" @keydown.enter.prevent="($event.target as HTMLInputElement).blur()"/></Field>
   <Field label="Token path"><TextInput v-model="path" size="sm" aria-label="Role token path" :aria-invalid="!!error" @blur="commitPath" @keydown.enter.prevent="($event.target as HTMLInputElement).blur()"/><Text as="small" variant="code-sm" color="secondary">{{prefix}}/{{role.path}}</Text></Field>
   <Button size="sm" intent="neutral" treatment="transparent" :aria-label="`Remove ${role.label}`" @click="emit('remove',role.id)"><template #leading-slot><Icon name="close"/></template>Remove</Button>
  </div>
  <Text v-if="error" role="alert" color="error" variant="body-sm">{{error}}</Text>
  <div class="extended-role-actions">
   <LabeledCheckbox :model-value="role.interactive" label="Interactive" @update:model-value="setInteractive"/>
   <AddChannel :available="missingChannels" @add="addChannel"/>
  </div>
  <TargetScope v-if="role.interactive" :owner="role.id" :contract="ALMA_INTERACTION_STATES" editable/>
  <AppearanceChannelTable :label="`${role.label} appearance`" :heading="role.interactive?'State':'Appearance'"
    :rows="rows" :channels="activeChannels" :path-for="tokenPath" :removable="activeChannels.length>1?activeChannels:[]" @remove="removeChannel">
   <template #name="{row}">
    <Text v-if="!paired" variant="label-sm" color="secondary">{{channelLabel(row.key)}}</Text>
    <span class="role-sample" :style="sampleStyle(row)" :aria-hidden="!paired">{{paired?channelLabel(row.key):''}}</span>
   </template>
   <template #default="{row,channel}">
    <EffectField v-if="channel==='effect'" :bindings="effects(row)" :state="row.state" :mode="row.mode"
     :label="`${role.label} ${row.state} ${row.mode} effect`" @change="writeEffect(row,$event)"/>
    <AppearanceColorField v-else :model-value="reference(row,channel)" :path="tokenPath(row,channel)" :options="colorOptions" :mode="row.mode"
     :label="`${role.label} ${row.state} ${channel} ${row.mode} color`" :resettable="overridden(row,channel)"
     :base-opacity="row.state==='default'?(values(channel)[`${row.mode}OpacityRef`]??null):undefined"
     @update:model-value="writeColor(row,channel,$event)" @update:base-opacity="writeOpacity(row,channel,$event)" @reset="reset(row,channel)"/>
   </template>
  </AppearanceChannelTable>
  <div class="extended-role-actions">
   <Button class="extended-role-nested" size="sm" intent="neutral" treatment="transparent" @click="emit('nested',role)"><template #leading-slot><PlusIcon/></template>Add nested role</Button>
  </div>
 </section>
</template>

<style scoped lang="scss">
@use '../../../../../../../packages/tokens/scss/prefix' as *;
@use '../../../../../../../packages/tokens/scss/foundation/metrics/spacing.scss' as *;
@use '../../../../../../../packages/tokens/scss/foundation/metrics/roundness.scss' as *;
@use '../../../../../../../packages/tokens/scss/foundation/typography/metrics.scss' as type;
.extended-role-card { display:grid; gap:$spacing-5; padding-block:$spacing-4; min-width:0; }
.extended-role-header { display:grid; grid-template-columns:minmax(0,1fr) minmax(0,1fr) auto; gap:$spacing-5; align-items:start; }
.extended-role-header small { overflow-wrap:anywhere; }
.role-sample { min-height:var(--#{$prefix}-sizing-size-7); box-sizing:border-box; display:grid; place-items:center; border:1px solid; padding:$spacing-4; border-radius:$roundness-4; font-size:type.$font-size-2; }
.extended-role-actions { display:flex; align-items:center; flex-wrap:wrap; gap:$spacing-4; }
.extended-role-nested,.extended-role-actions > :last-child:not(:first-child) { margin-inline-start:auto; }
@container editor (max-width:620px) {
 .extended-role-header { grid-template-columns:minmax(0,1fr); }
 .extended-role-header > :last-child { justify-self:start; }
 .extended-role-nested { margin-inline-start:0; }
}
</style>
