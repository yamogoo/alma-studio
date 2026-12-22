<script setup lang="ts">
import {computed,ref} from 'vue';
import {assignTheme,domains,domainIds,emptyScopes,type Domain,type Binding,type ThemeScopes} from '../../themeScopes';
import {scopeRegistry} from '../../scopeColors';
import {useThemeBuilderStore} from '../../store';
import {productCatalog} from '../../workbench/product/axes';
import {walkScopes} from '../../workbench/product/contracts/scopeContext';
import type {Instance} from '../../workbench/product/contracts/model';
const props=defineProps<{tree:Instance;itemId:string;path:string;draft?:ThemeScopes}>();
const emit=defineEmits<{open:[id:string];change:[domain:Domain,binding:Binding]}>();
const store=useThemeBuilderStore();
const scopes=computed(()=>props.draft??store.config.themes.default?.scopes??emptyScopes());
const registry=computed(()=>scopeRegistry(store.config,[...store.generated.colors,...store.generated.colorRoles],scopes.value));
const entries=computed(()=>scopes.value.instances[props.itemId]??{});
const effective=computed(()=>walkScopes(props.tree.roots,registry.value,entries.value).get(props.path));
const row=computed(()=>entries.value[props.path]??{});
const showSyntax=ref(false);
function hasSyntax(nodes:Instance['roots'],inside=false):boolean {
 return nodes.some(node=>{
  const selected=inside||node.path===props.path;
  return (selected&&productCatalog[node.component]?.themeDomains?.includes('syntax'))||
   Object.values(node.slots).some(children=>hasSyntax(children,selected));
 });
}
const visible=computed(()=>domainIds.filter(domain=>domain==='ui'||showSyntax.value||row.value.syntax||
 hasSyntax(props.tree.roots)));
const read=(event:Event)=>(event.target as HTMLSelectElement).value;
function set(domain:Domain,mode:Binding['mode'],themeId?:string){
 const binding:Binding=mode==='local'?{mode,themeId:themeId??effective.value![domain].id}:{mode};
 if(props.draft){emit('change',domain,binding);return}
 store.editTokens(()=>{
  const scopes=(store.config.themes.default??={}).scopes??=emptyScopes();
  assignTheme(scopes,props.itemId,props.path,domain,binding);
 });
}
</script>
<template>
 <section v-if="effective" class="scope-rows" aria-label="Theme scopes">
  <strong>Theme scopes</strong>
  <div v-for="domain in visible" :key="domain">
   <label>{{domains[domain].label}}
    <select :aria-label="domain+' mode'" :value="row[domain]?.mode??'inherit'" @change="set(domain,read($event) as Binding['mode'])">
     <option value="inherit">Inherit</option><option value="root">Root</option><option value="local">Local</option>
    </select>
   </label>
   <select v-if="row[domain]?.mode==='local'" :aria-label="domain+' theme'" :value="effective[domain].id" @change="set(domain,'local',read($event))">
    <option v-for="theme in registry.definitions.filter(t=>t.domain===domain)" :value="theme.id" :key="theme.id">{{theme.name}}</option>
   </select>
   <span v-if="draft">{{registry.lookup(domain,effective[domain].id).name}}</span>
   <button v-else @click="$emit('open',effective[domain].id)">{{registry.lookup(domain,effective[domain].id).name}} ↗</button>
   <button v-if="row[domain]" @click="set(domain,'inherit')">Reset to inherited</button>
   <details><summary>From {{effective[domain].source===path?'this container':effective[domain].source}}</summary>
    {{[...effective[domain].trace,path].join(' → ')}}
   </details>
  </div>
  <button v-if="visible.length<domainIds.length" @click="showSyntax=true">+ Add domain</button>
 </section>
</template>
<style scoped>
.scope-rows{display:grid;gap:10px;padding-block:12px}
.scope-rows div{display:flex;flex-wrap:wrap;align-items:center;gap:6px}
details{width:100%;overflow-wrap:anywhere;color:var(--workspace-muted);font-size:11px}
select,button{font:inherit;color:inherit;background:var(--shell-fill);border:0;border-radius:6px;padding:5px;cursor:pointer}
</style>
