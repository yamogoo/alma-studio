<script setup lang="ts">
import { computed } from 'vue';
import { Text } from '@alma-tokens/ds-vue';
import { ALMA_EXTENDED_ROOT, almaCodeRoleSchema, canonicalScaleReference, resolveColorSteps, type AlmaCodeRoleDefinition, type ThemeMode } from '../../domain';
import { useThemeBuilderStore } from '../../store';
import { useTokenAuthoring } from '../../useTokenAuthoring';
import TokenReferenceField from './TokenReferenceField.vue';

const store=useThemeBuilderStore();
const catalog=useTokenAuthoring();
const modes=['light','dark'] as const;
const options=computed(()=>[...new Set([...store.generated.colorRoles,...store.generated.colors].map(token=>token.name))].map(value=>({value,label:value})));
const steps=computed(()=>resolveColorSteps(store.config.colors));
const codeConfig=computed(()=>store.config.themes.extended.code);
const rolePath=(role:AlmaCodeRoleDefinition)=>`${ALMA_EXTENDED_ROOT}/${role.id}`;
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
 <section class="code-color-matrix" aria-label="Code Colors">
  <Text as="h3" variant="title-sm">Code Colors</Text>
  <div class="matrix-scroll">
   <table class="token-matrix">
    <thead><tr><th scope="col">Role</th><th scope="col">Light</th><th scope="col">Dark</th></tr></thead>
    <tbody>
     <tr v-for="role in almaCodeRoleSchema" :key="role.id" :data-workspace-token="rolePath(role)">
      <th scope="row">{{role.label.replace(/^Code \/ /,'')}}</th>
      <td v-for="mode in modes" :key="mode">
       <TokenReferenceField compact :model-value="override(role,mode)??canonicalScaleReference(role[mode],steps)" :options="options" :target="rolePath(role)" :mode="mode" :label="`${role.label} ${mode}`" :status="override(role,mode)?'overridden':'reference'" :resettable="!!override(role,mode)" @update:model-value="write(role,mode,$event)" @reset="reset(role,mode)"/>
      </td>
     </tr>
    </tbody>
   </table>
  </div>
 </section>
</template>

<style scoped lang="scss">
@use "../../../../../../../packages/tokens/scss/foundation/metrics/spacing.scss" as *;
.code-color-matrix {display:grid;gap:$spacing-5;min-width:0;}
.code-color-matrix :deep(.token-matrix) {width:100%;}
.code-color-matrix :deep(.token-matrix th:first-child) {width:35%;}
</style>
