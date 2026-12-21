<script setup lang="ts">
import { nextTick, ref } from 'vue';
import { Button, PlusIcon, Text } from '@alma-tokens/ds-vue';
import ExtendedRoleCard from './ExtendedRoleCard.vue';
import { normalizeExtendedRolePath, type ExtendedSemanticRole } from '../../domain';
import { useThemeBuilderStore } from '../../store';

const store=useThemeBuilderStore(),root=ref<HTMLElement>();
const roles=()=>store.config.themes.extended.roles;
function newRole(path:string,label:string):ExtendedSemanticRole {
 return {id:`role-${Date.now()}-${Math.random().toString(36).slice(2,7)}`,label,path,channels:['background'],interactive:false,statePattern:'alma-default',values:{background:{light:'neutral/100',dark:'neutral/900'}}};
}
function uniquePath(base:string){
 const used=new Set(roles().map(role=>normalizeExtendedRolePath(role.path)));
 let index=1;
 while(used.has(`${base}-${index}`))index++;
 return {path:`${base}-${index}`,index};
}
async function insertRole(role:ExtendedSemanticRole,parent?:ExtendedSemanticRole){
 store.editTokens(()=>{
  if(parent){const index=roles().findIndex(item=>item.id===parent.id);roles().splice(index+1,0,role);}
  else roles().unshift(role);
 });
 await nextTick();
 const card=root.value?.querySelector(`[data-extension-role-id="${CSS.escape(role.id)}"]`);
 const input=card?.querySelector('input');
 input?.focus();input?.select();
}
function addRole(){const {path,index}=uniquePath('custom-role');void insertRole(newRole(path,`Custom role ${index}`));}
function addNestedRole(parent:ExtendedSemanticRole){
 const {path,index}=uniquePath(`${normalizeExtendedRolePath(parent.path)}/tone`),role=newRole(path,`${parent.label} / Tone ${index}`);
 role.channels=[...parent.channels];role.interactive=parent.interactive;role.statePattern=parent.statePattern;
 role.values=Object.fromEntries(role.channels.map(channel=>[channel,{...(parent.values[channel]??{light:'neutral/500',dark:'neutral/500'})}]));
 void insertRole(role,parent);
}
function removeRole(id:string){store.editTokens(()=>{store.config.themes.extended.roles=roles().filter(role=>role.id!==id);});}
</script>

<template>
 <section ref="root" class="extended-roles-editor" aria-label="Custom roles">
  <div class="extended-roles-header"><Text as="h2" variant="title-md">Custom roles</Text><Button size="sm" intent="action" treatment="solid" @click="addRole"><template #leading-slot><PlusIcon/></template>Add role</Button></div>
  <ExtendedRoleCard v-for="role in store.config.themes.extended.roles" :key="role.id" :role="role" @nested="addNestedRole" @remove="removeRole"/>
  <Text v-if="!store.config.themes.extended.roles.length" color="secondary" as="p" variant="body-sm">No custom roles yet.</Text>
 </section>
</template>

<style scoped lang="scss">
@use '../../../../../../../packages/tokens/scss/foundation/metrics/spacing.scss' as *;
.extended-roles-editor { display:grid; gap:$spacing-6; min-width:0; }
.extended-roles-header { display:flex; align-items:center; justify-content:space-between; gap:$spacing-5; flex-wrap:wrap; }
.extended-roles-header h2 { margin:0; }
</style>
