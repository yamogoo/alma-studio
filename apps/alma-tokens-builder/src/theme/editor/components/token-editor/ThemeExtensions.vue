<script setup lang="ts">
import {computed,ref,watch} from 'vue';
import {Button,Code,LabeledCheckbox,PlusIcon,SearchInput,Select,Swatch,Text,TextInput,dsPrefix} from '@alma-tokens/ds-vue';
import {almaCodeRoleSchema} from '../../domain';
import {useThemeBuilderStore} from '../../store';
import {useScopeDefinitions} from '../../useScopeColors';
import {useThemeDefinitions} from '../../useThemeDefinitions';
import {domainIds,domains,themeHierarchy} from '../../themeScopes';
import {exampleCode} from '../../workbench/product/contracts/scopeExample';
import ExtendedRolesEditor from './ExtendedRolesEditor.vue';
import CodeColorMatrix from './CodeColorMatrix.vue';
import TokenReferenceField from './TokenReferenceField.vue';

const section=defineModel<string>({required:true});
defineEmits<{apply:[id:string]}>();
const store=useThemeBuilderStore();
const state=useScopeDefinitions();
const {registry,scopes,error,colors}=state;
const {domain,current,editable,parents,uses,options,source,filteredRoles,warnings,
 draft,replacement,deleting,search,open,create,save,remove,startEdit}=useThemeDefinitions(state);
const body=ref<HTMLElement>();
const sections=[{id:'roles',label:'Custom roles'},{id:'code',label:'Code Colors'}];
const groups=computed(()=>domainIds.map(id=>({
 id,label:domains[id].label+' themes',rows:themeHierarchy(registry.value,id,scopes.value),
})));
const roleNames=new Map<string,string>(almaCodeRoleSchema.map(role=>[role.id,role.label.replace(/^Code \/ /,'')]));
const palette=computed(()=>new Map(colors.value.map(token=>[token.name,token.hex])));
const syntaxStyle=computed(()=>Object.fromEntries(Object.entries(source.value).map(([key,value])=>
 ['--'+dsPrefix+'-color-extension-'+key.replaceAll('/','-'),palette.value.get(value.ref)])));
const choices=computed(()=>parents.value.map(theme=>({label:theme.name,value:theme.id})));
function selectTheme(id:string){
 open(id);
 section.value='themes';
}
watch([section,()=>current.value.id],()=>{if(body.value)body.value.scrollTop=0});
</script>

<template>
 <section class="token-editor-layout has-archetype-navigation">
  <nav class="token-editor-archetypes token-editor-navigation" aria-label="Theme extensions">
   <h2>Extends</h2>
   <Button v-for="item in sections" :key="item.id" class="token-editor-archetype" size="sm" intent="action" treatment="transparent"
    :aria-current="section===item.id?'page':undefined" @click="section=item.id">{{item.label}}</Button>
   <template v-for="group in groups" :key="group.id">
    <h2>{{group.label}}</h2>
    <Button v-for="{theme,ancestors} in group.rows" :key="theme.id" size="sm" intent="action" treatment="transparent"
     class="token-editor-archetype" :aria-current="section==='themes'&&current.id===theme.id?'page':undefined"
     :title="[...ancestors,theme].map(t=>t.name).join(' / ')" :data-depth="ancestors.length"
     @click="selectTheme(theme.id)">
     <span class="theme-name" :style="{'--depth':ancestors.length}">{{theme.name}}</span>
    </Button>
   </template>
  </nav>
  <div class="token-editor-content" ref="body">
   <ExtendedRolesEditor v-if="section==='roles'"/>
   <section v-else-if="section==='code'" class="tb-extension-card">
    <LabeledCheckbox v-model="store.config.themes.extended.code.enabled" label="Code semantic colors"/>
    <CodeColorMatrix v-if="store.config.themes.extended.code.enabled"/>
   </section>
   <section v-else class="nested-theme" aria-label="Nested themes">
    <header>
     <Text as="h2" variant="title-md">{{draft ? draft.name || 'New theme' : current.name}}</Text>
     <template v-if="!draft&&!deleting">
      <Button size="sm" intent="action" treatment="transparent" @click="$emit('apply',current.id)">Open theme scopes</Button>
      <Button v-if="editable" size="sm" treatment="transparent" @click="deleting=true">Delete</Button>
      <Button v-if="editable" size="sm" treatment="subtle" @click="startEdit">Edit</Button>
      <Button size="sm" intent="action" treatment="solid" @click="create('child')"><template #leading-slot><PlusIcon/></template>Create child theme</Button>
     </template>
    </header>
    <form v-if="draft" @submit.prevent="save">
     <label>Theme name<TextInput v-model="draft.name" size="sm" aria-label="Theme name" placeholder="Theme name"/></label>
     <label>Extends<Select :model-value="draft.extends??domains[domain].defaultId" @update:model-value="draft.extends=$event" :items="choices" size="sm" aria-label="Extends"/></label>
     <Button size="sm" type="button" treatment="transparent" @click="open(current.id)">Cancel</Button>
     <Button size="sm" type="submit" :disabled="!draft.name.trim()">Save theme</Button>
    </form>
    <div v-else-if="deleting">
     <p v-for="use in uses" :key="use">{{use}}</p>
     <div class="actions">
      <label v-if="uses.length">Replace with<Select v-model="replacement" :items="choices" size="sm" aria-label="Replacement theme" placeholder="Choose replacement"/></label>
      <Button size="sm" treatment="transparent" @click="open(current.id)">Cancel</Button>
      <Button size="sm" intent="danger" :disabled="!!uses.length&&!replacement" @click="remove">Delete theme</Button>
     </div>
    </div>
    <small v-else-if="editable">Extends {{registry.lookup(domain,current.extends??domains[domain].defaultId).name}}</small>
    <p v-if="error" role="alert">{{error}}</p>
    <Code v-if="domain==='syntax'" :style="syntaxStyle" language="typescript" :code="exampleCode"/>
    <details v-if="warnings.length"><summary>Contrast · {{warnings.length}} checks below {{store.contrastLevel}}</summary><p v-for="w in warnings" :key="w">{{w}}</p></details>
    <SearchInput v-model="search" placeholder="Search roles or references" aria-label="Search theme colors" size="sm"/>
    <table class="token-matrix" aria-label="Theme colors">
     <thead><tr><th>Role</th><th>Color</th><th>Source</th></tr></thead>
     <tbody>
      <tr v-for="[key,row] in filteredRoles" :key="key" :data-role="key">
       <th scope="row" :title="key">{{roleNames.get(key)??key}}</th>
       <td>
        <TokenReferenceField v-if="draft" compact :model-value="row.ref" :options="options" :label="key" :resettable="row.from===draft.id"
         @update:model-value="draft.values[key]=$event" @reset="delete draft.values[key]"/>
        <span v-else class="value"><Swatch :hex="palette.get(row.ref)!" size="sm" :interactive="false"/>{{row.ref}}</span>
       </td>
       <td>{{row.from===(draft??current).id?'Local':registry.lookup(domain,row.from).name}}</td>
      </tr>
     </tbody>
    </table>
   </section>
  </div>
 </section>
</template>

<style scoped lang="scss">
@use './tokenEditorLayout' as layout;
@include layout.styles;
.theme-name { padding-inline-start:min(calc(var(--depth) * 12px),60px); overflow-wrap:anywhere; white-space:normal; }
.nested-theme {display:grid;gap:16px;grid-template-columns:minmax(0,1fr);font:var(--shell-font)}
header,form,.actions,.value {display:flex;align-items:center;gap:8px;flex-wrap:wrap}
header h2 {margin:0 auto 0 0;overflow-wrap:anywhere}
form,.actions {align-items:end}
label {display:grid;gap:4px;flex:1 1 164px;min-width:0}
small,summary,label,td:last-child {color:var(--workspace-muted);font:var(--shell-font)}
summary {cursor:pointer}
.token-matrix {width:100%;table-layout:fixed;overflow-wrap:anywhere}
.token-matrix th:first-child {width:35%}
.token-matrix td:last-child,.token-matrix th:last-child {width:22%}
</style>
