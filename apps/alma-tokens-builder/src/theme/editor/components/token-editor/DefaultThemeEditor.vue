<script setup lang="ts">
import { computed, watch } from 'vue';
import { Button, SearchInput, Select, Text, TextInput } from '@alma-tokens/ds-vue';
import { uiMode } from '../../scopeColors';
import { useScopeDefinitions } from '../../useScopeColors';
import { useThemeDefinitions } from '../../useThemeDefinitions';
import { useThemeBuilderStore } from '../../store';
import AppearanceChannelTable from './AppearanceChannelTable.vue';
import TokenReferenceField from './TokenReferenceField.vue';

const props = defineProps<{ id:string; duplicate:boolean }>();
const emit = defineEmits<{ select:[id:string]; apply:[id:string] }>();
const store=useThemeBuilderStore();
const state=useScopeDefinitions();
const {registry,error,colors}=state;
const {current,draft,replacement,deleting,uses,editable,parents,options,source,search,open,create,
  save,remove,startEdit}=useThemeDefinitions(state);
open(props.id);
if(props.duplicate) create('duplicate');
const mode=computed(()=>uiMode(registry.value,current.value));
watch(mode,value=>{store.previewMode=value;},{immediate:true});
const choices=computed(()=>parents.value.map(theme=>({value:theme.id,label:theme.name})));
const palette=computed(()=>new Map(colors.value.map(color=>[color.name,color.hex])));
const rows=computed(()=>Object.entries(source.value).filter(([key,row])=>
  (key+' '+row.ref).toLowerCase().includes(search.value.trim().toLowerCase())
).map(([key,row])=>({key,state:key,...row})));
const channels=['color','source'];
const duplicateName=computed(()=>draft.value && registry.value.definitions.some(item=>
  item.domain==='ui' && item.id!==draft.value!.id && item.name.toLowerCase()===draft.value!.name.trim().toLowerCase()));
function commit(){
  if(!draft.value || duplicateName.value)return;
  save();
  if(!error.value)emit('select',current.value.id);
}
function cancel(){
  if(props.duplicate)emit('select',props.id);
  else open(current.value.id);
}
function erase(){
  const fallback=mode.value;
  remove();
  if(!error.value)emit('select',fallback);
}
</script>

<template>
  <section class="default-theme" aria-label="UI theme">
    <header>
      <Text as="h2" variant="title-md">{{duplicate?'Duplicate '+current.name:current.name}}</Text>
      <template v-if="!draft && !deleting">
        <Button size="sm" treatment="transparent" @click="emit('apply',current.id)">Open theme scopes</Button>
        <Button v-if="editable" size="sm" treatment="transparent" @click="deleting=true">Delete theme</Button>
        <Button v-if="editable" size="sm" @click="startEdit">Edit theme</Button>
      </template>
    </header>
    <form v-if="draft" @submit.prevent="commit">
      <TextInput v-model="draft.name" size="sm" aria-label="Theme name" placeholder="Theme name"/>
      <Select :model-value="draft.extends??'light'" @update:model-value="draft.extends=$event" :items="choices" size="sm" aria-label="Extends" placeholder="Light"/>
      <Button size="sm" type="button" treatment="transparent" @click="cancel">Cancel</Button>
      <Button size="sm" type="submit" :disabled="!draft.name.trim()||duplicateName">Save theme</Button>
      <Text v-if="duplicateName" role="alert" color="error" variant="body-sm">That name is already in use.</Text>
    </form>
    <div v-else-if="deleting && editable">
      <p>Delete {{current.name}}?</p>
      <p v-for="use in uses" :key="use">{{use}}</p>
      <div class="actions">
        <Select v-if="uses.length" v-model="replacement" size="sm" :items="choices" aria-label="Replacement theme" placeholder="Choose replacement"/>
        <Button size="sm" treatment="transparent" @click="cancel">Cancel</Button>
        <Button size="sm" intent="danger" :disabled="!!uses.length&&!replacement" @click="erase">Confirm delete</Button>
      </div>
    </div>
    <Text v-if="error" role="alert" color="error" variant="body-sm">{{error}}</Text>
    <Text variant="body-sm" color="secondary">Base · {{registry.lookup('ui',(draft??current).extends??'light').name}} · Key colors</Text>
    <SearchInput v-model="search" size="sm" placeholder="Search colors" aria-label="Search theme colors"/>
    <AppearanceChannelTable label="Theme colors" heading="Appearance" :rows="rows" :channels="channels">
      <template #name="{row}">
        <div class="sample" :style="{backgroundColor:palette.get(row.ref)}"/>
        {{row.key}}
      </template>
      <template #default="{row,channel}">
        <TokenReferenceField v-if="channel==='color' && draft" compact :label="row.key" :mode="mode"
          :model-value="row.ref" :options="options" :resettable="!!draft&&row.from===draft.id"
          @update:model-value="draft && (draft.values[row.key]=$event)" @reset="draft && delete draft.values[row.key]"/>
        <span v-else-if="channel==='color'">{{row.ref}}</span>
        <span v-else>{{row.from===(draft??current).id?'Local':registry.lookup('ui',row.from).name}}</span>
      </template>
    </AppearanceChannelTable>
  </section>
</template>

<style scoped lang="scss">
@use '../../../../../../../packages/tokens/scss/foundation/metrics/spacing.scss' as *;
.default-theme {display:grid;grid-template-columns:minmax(0,1fr);gap:$spacing-6;min-height:0;overflow:auto;align-content:start}
header,form,.actions {display:flex;align-items:center;flex-wrap:wrap;gap:$spacing-4}
h2 {margin:0 auto 0 0;overflow-wrap:anywhere}
form > :not(button) {flex:1 1 150px;min-width:0}
.sample {height:34px;border-radius:var(--shell-radius);border:1px solid var(--workspace-border)}
</style>
