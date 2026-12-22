<script setup lang="ts">
import { nextTick, ref } from 'vue';
import { Text } from '@alma-tokens/ds-vue';
import {transferRoleOverrides} from '../../appearanceChannels';
import TokenCreator from './TokenCreator.vue';
import {groupContains,newRole,unlinkToken} from '../../themeTokens';
import ExtendedRoleCard from './ExtendedRoleCard.vue';
import { normalizeExtendedRolePath, type ExtensionGroup, type ExtendedSemanticRole } from '../../domain';
import { useThemeBuilderStore } from '../../store';

defineProps<{group?:ExtensionGroup}>();
defineEmits<{created:[path:string]}>();
const store=useThemeBuilderStore(),root=ref<HTMLElement>();
const roles=()=>store.config.themes.extended.roles;
function uniquePath(base:string){
 const used=new Set(roles().map(role=>normalizeExtendedRolePath(role.path)));
 let index=1;
 while(used.has(`${base}-${index}`))index++;
 return {path:`${base}-${index}`,index};
}
async function insertRole(role:ExtendedSemanticRole,parent:ExtendedSemanticRole){
 store.editTokens(()=>{
  transferRoleOverrides(store.config,parent,role,true);const index=roles().findIndex(item=>item.id===parent.id);roles().splice(index+1,0,role);
  for(const section of store.config.themes.extended.organization?.sections??[]){
   for(const group of section.groups)if(group.tokens.includes('semantic:'+parent.id))group.tokens.push('semantic:'+role.id);
  }
 });
 await nextTick();
 const card=root.value?.querySelector(`[data-extension-role-id="${CSS.escape(role.id)}"]`);
 const input=card?.querySelector('input');
 input?.focus();input?.select();
}
function addNestedRole(parent:ExtendedSemanticRole){
 const {path,index}=uniquePath(`${normalizeExtendedRolePath(parent.path)}/tone`),role=newRole(path,`${parent.label} / Tone ${index}`);
 role.channels=[...parent.channels];role.interactive=parent.interactive;role.statePattern=parent.statePattern;
 role.values=Object.fromEntries(role.channels.filter(channel=>channel!=='effect').map(channel=>[channel,{...(parent.values[channel]??{light:'neutral/500',dark:'neutral/500'})}]));
 if(parent.effect)role.effect=JSON.parse(JSON.stringify(parent.effect));
 void insertRole(role,parent);
}
function removeRole(id:string){store.editTokens(()=>{const role=roles().find(role=>role.id===id);if(role)transferRoleOverrides(store.config,role);unlinkToken(store.config,'semantic',id);store.config.themes.extended.roles=roles().filter(role=>role.id!==id);});}
</script>

<template>
 <section ref="root" class="extended-roles-editor" aria-label="Custom roles">
  <TokenCreator v-if="!group" title="Custom roles" initial="semantic" @created="$emit('created',$event)"/>
  <ExtendedRoleCard v-for="role in roles().filter(item=>groupContains(group,'semantic',item.id))" :key="role.id" :role="role" @nested="addNestedRole" @remove="removeRole"/>
  <Text v-if="!group&&!roles().length" color="secondary" as="p" variant="body-sm">No custom roles yet.</Text>
 </section>
</template>

<style scoped lang="scss">
@use '../../../../../../../packages/tokens/scss/foundation/metrics/spacing.scss' as *;
.extended-roles-editor { display:grid; gap:$spacing-6; min-width:0; }
</style>
