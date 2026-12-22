<script setup lang="ts">
import {computed} from 'vue';
import {Button,Field,LabeledCheckbox,Select} from '@alma-tokens/ds-vue';
import {ALMA_INTERACTION_STATES as states} from './domain';
import {appearanceChannels} from './appearanceChannels';
import {activeTargets,channelAllowed,decide,deviceInput,inputs,resolveStates,type Device,type Interaction,type Policy,type Target} from './projectInteraction';
const props=defineProps<{project:Interaction;target:Target}>();
const emit=defineEmits<{edit:[];target:[string]}>();
const devices:Device[]=['mouse','touch','pen','keyboard','dpad','rotary','assistive'];
const columns=computed(()=>[undefined,...activeTargets(props.project)]);
const policyOptions=[{value:'auto',label:'Auto'},{value:'on',label:'On'},{value:'off',label:'Off'}];
const groups=['states','channels'] as const;
const sources=computed(()=>inputs(props.target));
function update(device:Device,property:string,value:boolean){
 const list=sources.value.filter(d=>d.device!==device);
 if(property!=='enabled'||value){
  const entry={...sources.value.find(d=>d.device===device)??deviceInput(device)};
  if(property==='precision')entry.precision=value?'fine':'coarse';
  else if(property!=='enabled')Object.assign(entry,{[property]:value});
  list.push(entry);
 }
 props.target.overrides.inputs=list;emit('edit');
}
function rules(kind:typeof groups[number],t?:Target):Policy|undefined{
 return t?t.overrides[kind]:props.project[kind];
}
function change(kind:typeof groups[number],key:string,value:string,t?:Target){
 const group=t?t.overrides:props.project;
 const policy=group[kind]??={};
 if(value==='auto')delete policy[key];
 else policy[key]=value==='on'?'on':'off';
 emit('edit');
}
const shared=computed(()=>resolveStates(props.project,'Surface',states).shared);
function reason(kind:typeof groups[number],key:string,t?:Target){
 if(kind==='channels')return key==='background'?'Required base':channelAllowed(props.project,key,t?.id)?'Available':'Restricted';
 if(!t)return key==='default'?'Required base':shared.value.includes(key)?'Shared':'Not shared';
 return decide(props.project,t,key,'Surface').reason;
}
</script>
<template>
 <div class="settings-line">
  <LabeledCheckbox v-for="device in devices" :key="device" :label="device" :model-value="sources.some(d=>d.device===device)" @update:model-value="update(device,'enabled',$event)"/>
  <Button size="sm" treatment="transparent" @click="delete target.overrides.inputs;emit('edit')">Reset inputs</Button>
 </div>
 <div v-for="d in sources" :key="d.device" class="settings-line">
  <strong>{{d.device}}</strong>
  <LabeledCheckbox :label="'Optional '+d.device" :model-value="!!d.optional" @update:model-value="update(d.device,'optional',$event)"/>
  <template v-if="d.device==='mouse'||d.device==='pen'">
   <LabeledCheckbox :label="d.device+' hover'" :model-value="!!d.hover" @update:model-value="update(d.device,'hover',$event)"/>
   <LabeledCheckbox :label="d.device+' fine pointer'" :model-value="d.precision==='fine'" @update:model-value="update(d.device,'precision',$event)"/>
  </template>
  <LabeledCheckbox v-if="d.navigation" :label="d.device+' confirm'" :model-value="!!d.confirm" @update:model-value="update(d.device,'confirm',$event)"/>
  <LabeledCheckbox :label="d.device+' down/up'" :model-value="!!d.hold" @update:model-value="update(d.device,'hold',$event)"/>
 </div>
 <template v-for="kind in groups" :key="kind">
  <strong>{{kind==='states'?'Surface states':'Channels'}}</strong>
  <div class="policy-scroll">
   <table>
    <thead><tr><th>{{kind==='states'?'State':'Channel'}}</th><th v-for="t in columns" :key="t?.id??'shared'">{{t?.name??'Shared'}}</th></tr></thead>
    <tbody><tr v-for="key in kind==='states'?states:appearanceChannels" :key="key">
     <th>{{key}}</th>
     <td v-for="t in columns" :key="t?.id??'shared'">
      <Select v-if="rules(kind,t)?.[key]||(!reason(kind,key,t).startsWith('Required')&&!(kind==='states'&&t&&decide(project,t,key,'Surface').code==='unavailable'))" :aria-label="(t?.name??'Shared')+' '+key" :items="policyOptions" :model-value="rules(kind,t)?.[key]??'auto'" @update:model-value="change(kind,key,$event,t)"/>
      <Button v-if="t&&kind==='states'&&decide(project,t,key,'Surface').code==='unavailable'" size="sm" treatment="transparent" @click="emit('target',t.id)">Unavailable</Button>
      <small>{{reason(kind,key,t)}}</small>
     </td>
    </tr></tbody>
   </table>
  </div>
 </template>
</template>
<style scoped>
.policy-scroll{overflow:auto;max-width:100%}
table{width:100%;text-align:start;border-collapse:collapse}
th,td{padding:8px;border-bottom:1px solid var(--workspace-border);text-align:start}
td{min-width:122px}
th:first-child{text-transform:capitalize}
</style>
