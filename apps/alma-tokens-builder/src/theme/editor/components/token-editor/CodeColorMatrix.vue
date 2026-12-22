<script setup lang="ts">
import { computed, watch } from 'vue';
import { Button, DeleteIcon, IconButton, LabeledCheckbox, Text } from '@alma-tokens/ds-vue';
import { ALMA_MODULES_ROOT, activeCodeRoles, almaCodeRoleSchema, canonicalScaleReference, resolveColorSteps, type AlmaCodeRoleDefinition, type ThemeMode } from '../../domain';
import { useThemeBuilderStore } from '../../store';
import { useTokenAuthoring } from '../../useTokenAuthoring';
import TokenReferenceField from './TokenReferenceField.vue';

const store=useThemeBuilderStore();
const catalog=useTokenAuthoring();
const modes=['light','dark'] as const;
const options=computed(()=>[...new Set([...store.generated.colorRoles,...store.generated.colors].map(token=>token.name))].map(value=>({value,label:value})));
const steps=computed(()=>resolveColorSteps(store.config.colors));
const codeConfig=computed(()=>store.config.themes.modules.code);
const section=defineModel<string>({required:true});
const roles=computed(()=>activeCodeRoles(codeConfig.value).filter(role=>
 section.value==='code'||role.id.startsWith('code/'+section.value+'/')));
const removed=computed(()=>almaCodeRoleSchema.filter(role=>codeConfig.value.removed?.includes(role.id)));
const sections=computed(()=>{
 const items=[{id:'code',label:'Code Colors'}];
 if(codeConfig.value.enabled){
  items.push({id:'surface',label:'Surface'},{id:'syntax',label:'Syntax'});
  if(removed.value.length)items.push({id:'removed',label:`Removed tokens (${removed.value.length})`});
 }
 return items;
});
watch(sections,items=>{
 if(!items.some(item=>item.id===section.value))section.value='code';
});
function setEnabled(enabled:boolean){
 store.editTokens(()=>{codeConfig.value.enabled=enabled});
}
function setIncluded(id:string,included:boolean){
 store.editTokens(()=>{
  const ids=new Set(codeConfig.value.removed);
  if(included)ids.delete(id);
  else ids.add(id);
  if(ids.size)codeConfig.value.removed=[...ids];
  else delete codeConfig.value.removed;
 });
}
const rolePath=(role:AlmaCodeRoleDefinition)=>`${ALMA_MODULES_ROOT}/${role.id}`;
const override=(role:AlmaCodeRoleDefinition,mode:ThemeMode)=>codeConfig.value.overrides?.[role.id]?.[mode];
function write(role:AlmaCodeRoleDefinition,mode:ThemeMode,reference:string){
 if(!options.value.some(option=>option.value===reference)||catalog.problem(rolePath(role),reference,mode))return;
 store.editTokens(()=>{
  const overrides=codeConfig.value.overrides??={};
  (overrides[role.id]??={})[mode]=reference;
 });
}
function reset(role:AlmaCodeRoleDefinition,mode:ThemeMode){
 store.editTokens(()=>{
  const overrides=codeConfig.value.overrides;
  if(!overrides?.[role.id])return;
  delete overrides[role.id][mode];
  if(!Object.keys(overrides[role.id]).length)delete overrides[role.id];
 });
}
</script>

<template>
 <section class="token-editor-layout has-archetype-navigation">
  <nav class="token-editor-archetypes token-editor-navigation" aria-label="Theme modules">
   <h2>Modules</h2>
   <Button v-for="item in sections" :key="item.id" class="token-editor-archetype" :class="{'module-section':item.id!=='code'}"
    size="sm" intent="action" treatment="transparent" :aria-current="section===item.id?'page':undefined"
    @click="section=item.id">{{item.label}}</Button>
  </nav>
  <div :key="section" class="token-editor-content">
   <section class="code-color-matrix" aria-label="Code Colors">
    <header>
     <div>
      <Text as="h3" variant="title-sm">Code Colors</Text>
      <Text variant="caption-sm" color="secondary">theme.modules.code{{section==='surface'||section==='syntax'?'.'+section:''}}</Text>
     </div>
     <LabeledCheckbox size="sm" label="Enable Code Colors" :model-value="codeConfig.enabled" @update:model-value="setEnabled"/>
    </header>
    <Text v-if="!codeConfig.enabled" variant="body-sm" color="secondary">Enable Code Colors to edit and export these tokens.</Text>
    <div v-else-if="section==='removed'" class="removed">
      <div v-for="role in removed" :key="role.id">
       <span>{{role.label.replace(/^Code \/ /,'')}}</span>
       <Button size="sm" treatment="transparent" :aria-label="'Restore '+role.label" @click="setIncluded(role.id,true)">Restore</Button>
      </div>
    </div>
    <Text v-else-if="!roles.length" variant="body-sm" color="secondary">No tokens in this section. Open Removed tokens to restore them.</Text>
    <div v-else class="matrix-scroll">
      <table class="token-matrix">
       <thead><tr><th scope="col">Role</th><th scope="col">Light</th><th scope="col">Dark</th><th scope="col" aria-label="Actions"/></tr></thead>
       <tbody>
        <tr v-for="role in roles" :key="role.id" :data-workspace-token="rolePath(role)">
         <th scope="row">{{role.label.replace(/^Code \/ /,'')}}</th>
         <td v-for="mode in modes" :key="mode">
          <TokenReferenceField compact :model-value="override(role,mode)??canonicalScaleReference(role[mode],steps)" :options="options" :target="rolePath(role)" :mode="mode" :label="`${role.label} ${mode}`" :status="override(role,mode)?'overridden':'reference'" :resettable="!!override(role,mode)" @update:model-value="write(role,mode,$event)" @reset="reset(role,mode)"/>
         </td>
         <td><IconButton size="sm" intent="neutral" treatment="transparent" :label="'Remove '+role.label" @click="setIncluded(role.id,false)"><DeleteIcon/></IconButton></td>
        </tr>
       </tbody>
      </table>
    </div>
   </section>
  </div>
 </section>
</template>

<style scoped lang="scss">
@use "../../../../../../../packages/tokens/scss/foundation/metrics/spacing.scss" as *;
@use './tokenEditorLayout' as layout;
@include layout.styles;
.code-color-matrix {display:grid;gap:$spacing-5;grid-template-columns:minmax(0,1fr);}
header,.removed div {display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:$spacing-4;}
header h3 {margin:0;}
.removed {font:var(--shell-font);}
.removed div {border-bottom:1px solid var(--workspace-border);padding-block:$spacing-3;}
@container editor (min-width:571px) {
 .token-editor-archetypes .module-section {padding-inline-start:$spacing-6;white-space:normal;}
}
.token-matrix {min-width:490px;}
.token-matrix th:first-child {width:32%;}
.token-matrix thead th:last-child {width:52px;}
.token-matrix tbody :is(th,td) {vertical-align:middle;}
</style>
