<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { Button, Field, Icon, IconButton, LabeledCheckbox, PlusIcon, Select, Text, TextInput } from '@alma-tokens/ds-vue';
import TokenReferenceField from './TokenReferenceField.vue';
import opacityIcon from '../../../../assets/navigation/opacityToken.svg';
import { ALMA_EXTENDED_ROOT, ALMA_EXTENDED_SURFACE_ROOT, ALMA_INTERACTION_STATES, almaCodeRoleSchema, extendedRoleTokenPath, normalizeExtendedRolePath, type ExtendedSemanticRole, type ThemeApplicabilityChannel, type ThemeMode } from '../../domain';
import { useThemeBuilderStore } from '../../store';
import { useTokenAuthoring } from '../../useTokenAuthoring';

const props=defineProps<{role:ExtendedSemanticRole}>();
const emit=defineEmits<{nested:[role:ExtendedSemanticRole];remove:[id:string]}>();
const store=useThemeBuilderStore(),catalog=useTokenAuthoring();
const channels:ThemeApplicabilityChannel[]=['background','foreground','border'];
const modes:ThemeMode[]=['light','dark'];
const name=ref(props.role.label),path=ref(props.role.path),error=ref('');
watch(()=>props.role.label,value=>{name.value=value;});
watch(()=>props.role.path,value=>{path.value=value;error.value='';});

const colorOptions=computed(()=>[...new Set([...store.generated.colorRoles,...store.generated.colors].map(token=>token.name))].map(value=>({value,label:value})));
const opacityOptions=computed(()=>store.generated.foundations.filter(token=>token.kind==='opacity').sort((a,b)=>b.value-a.value).map(token=>({value:token.name,label:token.name})));
const activeChannels=computed(()=>channels.filter(channel=>props.role.channels.includes(channel)));
const missingChannels=computed(()=>channels.filter(channel=>!props.role.channels.includes(channel)));
const prefix=computed(()=>props.role.interactive?ALMA_EXTENDED_SURFACE_ROOT:ALMA_EXTENDED_ROOT);
const title=(value:string)=>value.charAt(0).toUpperCase()+value.slice(1);
const tokenPath=(channel:ThemeApplicabilityChannel)=>extendedRoleTokenPath(props.role,channel,'default');

function pathsFor(role:ExtendedSemanticRole){
 return role.channels.flatMap(channel=>role.interactive?ALMA_INTERACTION_STATES.map(state=>extendedRoleTokenPath(role,channel,state)):[extendedRoleTokenPath(role,channel)]);
}
function validate(candidate:ExtendedSemanticRole){
 const normalized=normalizeExtendedRolePath(candidate.path),parts=normalized.split('/');
 if(!normalized||parts.some(part=>!/[a-z0-9]/.test(part)||['__proto__','constructor','prototype'].includes(part)))return 'Enter a valid token path.';
 if(!candidate.interactive&&parts[0]==='surface')return 'The surface namespace is used by interactive roles.';
 if(candidate.interactive&&parts[0]==='card')return 'Card appearance is defined in Alma default.';
 const used=[...almaCodeRoleSchema.map(role=>`${ALMA_EXTENDED_ROOT}/${role.id}`),...store.config.themes.extended.roles.filter(role=>role.id!==candidate.id).flatMap(pathsFor)];
 if(pathsFor(candidate).some(id=>used.some(other=>id===other||id.startsWith(other+'/')||other.startsWith(id+'/'))))return 'This token path is already used by another role.';
 return '';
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
 if(next!==props.role.path)store.editTokens(()=>{props.role.path=next;});
 path.value=next;
}
function setInteractive(value:boolean){
 error.value=validate({...props.role,interactive:value});
 if(!error.value)store.editTokens(()=>{props.role.interactive=value;});
}
function addChannel(channel:ThemeApplicabilityChannel){
 if(props.role.channels.includes(channel))return;
 error.value=validate({...props.role,channels:[...props.role.channels,channel]});
 if(error.value)return;
 store.editTokens(()=>{
  props.role.channels.push(channel);
  props.role.values[channel]??=channel==='foreground'?{light:'neutral/950',dark:'neutral/50'}:channel==='border'?{light:'neutral/200',dark:'neutral/800'}:{light:'neutral/100',dark:'neutral/900'};
 });
}
function removeChannel(channel:ThemeApplicabilityChannel){
 if(props.role.channels.length<=1)return;
 store.editTokens(()=>{props.role.channels=props.role.channels.filter(value=>value!==channel);});
}
const values=(channel:ThemeApplicabilityChannel)=>props.role.values[channel]??{light:'neutral/500',dark:'neutral/500'};
function writeColor(channel:ThemeApplicabilityChannel,mode:ThemeMode,reference:string){
 if(!colorOptions.value.some(option=>option.value===reference)||catalog.problem(tokenPath(channel),reference,mode))return;
 store.editTokens(()=>{(props.role.values[channel]??={...values(channel)})[mode]=reference;});
}
function effectiveOpacity(channel:ThemeApplicabilityChannel,mode:ThemeMode){
 const reference=catalog.index.value.get(tokenPath(channel))?.opacityReferences?.[mode]||'opacity/100';
 return store.config.opacity.find(role=>role.id===reference)?.reference??reference;
}
function opacityValue(channel:ThemeApplicabilityChannel,mode:ThemeMode){return values(channel)[`${mode}OpacityRef`]??'inherit';}
function opacityItems(channel:ThemeApplicabilityChannel,mode:ThemeMode){
 const current=opacityValue(channel,mode);
 return [{value:'inherit',label:current==='inherit'?`Inherit · ${effectiveOpacity(channel,mode)}`:'Inherit opacity'},...opacityOptions.value,
  ...(current!=='inherit'&&!opacityOptions.value.some(option=>option.value===current)?[{value:current,label:current,disabled:true}]:[])];
}
function writeOpacity(channel:ThemeApplicabilityChannel,mode:ThemeMode,reference:string){
 if(reference!=='inherit'&&!opacityOptions.value.some(option=>option.value===reference))return;
 store.editTokens(()=>{
  const value=props.role.values[channel]??={...values(channel)};
  if(reference==='inherit')delete value[`${mode}OpacityRef`];
  else value[`${mode}OpacityRef`]=reference;
  const overrides=store.config.themes.transparency.overrides,existing=overrides[tokenPath(channel)];
  if(existing){delete existing[mode];if(!Object.keys(existing).length)delete overrides[tokenPath(channel)];}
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
  <LabeledCheckbox :model-value="role.interactive" label="Interactive" @update:model-value="setInteractive"/>
  <div v-if="activeChannels.length" class="extended-role-matrix" role="table" :aria-label="`${role.label} appearance`">
   <div class="extended-role-columns" role="row"><span role="columnheader">Channel</span><span role="columnheader">Light</span><span role="columnheader">Dark</span></div>
   <div v-for="channel in activeChannels" :key="channel" role="row" class="extended-role-row" :data-workspace-token="tokenPath(channel)">
    <div class="extended-role-channel" role="rowheader"><Text variant="label-md">{{title(channel)}}</Text><IconButton size="xs" intent="neutral" treatment="transparent" :disabled="activeChannels.length<=1" :label="`Remove ${title(channel)}`" name="close-small" @click="removeChannel(channel)"/></div>
    <div v-for="mode in modes" :key="mode" role="cell" class="extended-role-cell">
     <Text class="extended-role-mode" variant="label-sm" color="secondary">{{title(mode)}}</Text>
     <TokenReferenceField compact :model-value="values(channel)[mode]" :target="tokenPath(channel)" :options="colorOptions" :mode="mode" :label="`${role.label} ${channel} ${mode} color`" @update:model-value="writeColor(channel,mode,$event)"/>
     <Select class="extended-role-opacity" :model-value="opacityValue(channel,mode)" :items="opacityItems(channel,mode)" :label="`${role.label} ${channel} ${mode} opacity`" @update:model-value="writeOpacity(channel,mode,$event)"><template #trigger-leading><img :src="opacityIcon" alt=""/></template></Select>
    </div>
   </div>
  </div>
  <div class="extended-role-actions">
   <Button v-for="channel in missingChannels" :key="channel" size="sm" intent="neutral" treatment="subtle" @click="addChannel(channel)"><template #leading-slot><PlusIcon/></template>Add {{title(channel)}}</Button>
   <Button class="extended-role-nested" size="sm" intent="neutral" treatment="transparent" @click="emit('nested',role)"><template #leading-slot><PlusIcon/></template>Add nested role</Button>
  </div>
 </section>
</template>

<style scoped lang="scss">
@use '../../../../../../../packages/tokens/scss/prefix' as *;
@use '../../../../../../../packages/tokens/scss/foundation/metrics/spacing.scss' as *;
@use '../../../../../../../packages/tokens/scss/foundation/metrics/roundness.scss' as *;
@use '../../../../../../../packages/tokens/scss/foundation/typography/metrics.scss' as type;
.extended-role-card { display:grid; gap:$spacing-5; padding:$spacing-6; border:var(--#{$prefix}-sizing-strokewidth-2) solid var(--workspace-border); border-radius:$roundness-6; min-width:0; }
.extended-role-header { display:grid; grid-template-columns:minmax(0,1fr) minmax(0,1fr) auto; gap:$spacing-5; align-items:start; }
.extended-role-header small { overflow-wrap:anywhere; }
.extended-role-matrix { display:grid; }
.extended-role-columns,.extended-role-row { display:grid; grid-template-columns:minmax(0,1fr) repeat(2,minmax(0,2fr)); gap:$spacing-5; padding-block:$spacing-5; align-items:start; border-block-start:var(--#{$prefix}-sizing-strokewidth-2) solid var(--workspace-border); }
.extended-role-columns { font-size:type.$font-size-2; color:var(--workspace-muted); }
.extended-role-channel { display:flex; align-items:center; gap:$spacing-2; justify-content:space-between; }
.extended-role-cell { display:grid; min-width:0; gap:$spacing-3; }
.extended-role-mode { display:none; }
.extended-role-cell .extended-role-opacity :deep(.#{$prefix}-select__trigger) { min-height:var(--#{$prefix}-sizing-size-5); height:var(--#{$prefix}-sizing-size-5); padding-inline:$spacing-4 $spacing-3; gap:$spacing-4; border:0; border-radius:$roundness-4; background:var(--workspace-hover); color:var(--workspace-text); font:var(--shell-font); font-size:type.$font-size-2; line-height:type.$line-height-2; letter-spacing:normal; }
.extended-role-opacity :deep(.#{$prefix}-select__leading) { display:flex; align-items:center; }
.extended-role-opacity img { inline-size:var(--#{$prefix}-sizing-archetype-icon-sm-size); block-size:var(--#{$prefix}-sizing-archetype-icon-sm-size); }
.extended-role-opacity :deep([data-part='value-text']) { flex:1; text-align:start; }
.extended-role-actions { display:flex; align-items:center; flex-wrap:wrap; gap:$spacing-4; }
.extended-role-nested { margin-inline-start:auto; }
@container editor (max-width:620px) {
 .extended-role-header { grid-template-columns:minmax(0,1fr); }
 .extended-role-header > :last-child { justify-self:start; }
 .extended-role-columns { display:none; }
 .extended-role-row { grid-template-columns:minmax(0,1fr); }
 .extended-role-mode { display:block; }
 .extended-role-nested { margin-inline-start:0; }
}
</style>
