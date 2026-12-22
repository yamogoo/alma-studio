import {computed,ref} from 'vue';
import {useThemeBuilderStore} from './store';
import type {useScopeDefinitions} from './useScopeColors';
import {deleteTheme,domains,themeHierarchy,themeUses,type ThemeDefinition,type Domain} from './themeScopes';
import {syntaxWarnings} from './scopeColors';
import {copy} from './workbench/product/contracts/model';

export function useThemeDefinitions({scopes,registry,edit,error,colors}:ReturnType<typeof useScopeDefinitions>){
 const store=useThemeBuilderStore();
 const domain=ref<Domain>('syntax'),selected=ref('day'),draft=ref<ThemeDefinition>(),replacement=ref(''),deleting=ref(false);
 const search=ref('');
 const definitions=computed(()=>registry.value.definitions.filter(d=>d.domain===domain.value));
 const current=computed(()=>definitions.value.find(d=>d.id===selected.value)??definitions.value[0]);
 const editable=computed(()=>scopes.value.definitions.some(d=>d.id===current.value.id));
 const uses=computed(()=>themeUses(scopes.value,current.value.id));
 const hierarchy=computed(()=>themeHierarchy(registry.value,domain.value,scopes.value));
 const parents=computed(()=>{
  const exclude=deleting.value?current.value.id:draft.value?.id;
  return hierarchy.value.filter(({theme,ancestors})=>theme.id!==exclude&&!ancestors.some(d=>d.id===exclude)).map(row=>row.theme);
 });
 const options=computed(()=>store.generated.colorRoles.map(t=>({value:t.name,label:t.name})));
 const source=computed(()=>{
  const d=draft.value;
  if(!d)return registry.value.values(current.value);
  const base=definitions.value.find(theme=>theme.id===d.extends)??registry.value.lookup(d.domain,domains[d.domain].defaultId);
  const values={...registry.value.values(base)};
  for(const [key,ref] of Object.entries(d.values)) if(Object.hasOwn(values,key))values[key]={ref,from:d.id};
  return values;
 });
 const filteredRoles=computed(()=>Object.entries(source.value).filter(([key,v])=>
  (key+' '+v.ref).toLowerCase().includes(search.value.trim().toLowerCase())));
 const warnings=computed(()=>domain.value==='syntax'?syntaxWarnings(source.value,new Map(colors.value.map(t=>[t.name,t.hex])),store.contrastLevel==='AAA'?7:4.5):[]);
 function open(id:string) {
  const theme=registry.value.definitions.find(def=>def.id===id);
  if(!theme)return;
  search.value='';error.value='';domain.value=theme.domain;selected.value=id;draft.value=undefined;deleting.value=false;replacement.value='';
 }

 function startEdit(){
  draft.value=copy(scopes.value.definitions.find(d=>d.id===current.value.id)??current.value);
 }
 function create(kind:'blank'|'duplicate'|'child'='blank'){
  const duplicate=kind==='duplicate';
  search.value='';
  const def=current.value;
  draft.value={id:crypto.randomUUID(),name:duplicate?def.name+' copy':'',domain:domain.value,
   extends:kind==='child'?def.id:duplicate?(editable.value?def.extends:def.id):undefined,
   values:duplicate?Object.fromEntries(Object.entries(registry.value.values(def)).map(([key,row])=>[key,row.ref])):{}};
  deleting.value=false;
 }
 function save(){
  if(!draft.value?.name.trim())return;
  const def=copy(draft.value);
  def.name=def.name.trim();
  if(!def.extends)delete def.extends;
  if(edit(s=>{
   const index=s.definitions.findIndex(d=>d.id===def.id);
   if(index<0)s.definitions.push(def);
   else s.definitions[index]=def;
  }))open(def.id);
 }
 function remove(){
  const parent=current.value.extends??domains[domain.value].defaultId;
  if(edit(s=>deleteTheme(s,current.value.id,replacement.value)))open(parent);
 }
 return {domain,current,definitions,editable,parents,uses,options,source,filteredRoles,warnings,
  draft,replacement,deleting,search,open,create,save,remove,startEdit};
}
