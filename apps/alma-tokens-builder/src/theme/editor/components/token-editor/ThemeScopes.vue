<script setup lang="ts">
import {computed,ref,watch} from 'vue';
import {Code,Button,TextInput,SearchInput,dsPrefix} from '@alma-tokens/ds-vue';
import {useThemeBuilderStore} from '../../store';
import {useScopeColors} from '../../useScopeColors';
import {assignTheme,domains,domainIds,type Domain} from '../../themeScopes';
import {useThemeDefinitions} from '../../useThemeDefinitions';
import {scopeRegistry} from '../../scopeColors';
import {sectionItems,projectSheets} from '../../workbench/product/brand';
import {copy,mergeLayer,emptyProduct} from '../../workbench/product/contracts/model';
import {nextCell} from '../../workbench/product/grid';
import {productCatalog,newSection,starterBrand,upgradeBrand} from '../../workbench/product/axes';
import {resolve} from '../../workbench/product/contracts/resolve';
import type {Node} from '../../workbench/product/contracts/model';
import {walkScopes} from '../../workbench/product/contracts/scopeContext';
import {scopeExample,exampleItem,exampleCode} from '../../workbench/product/contracts/scopeExample';
import {readTokenFile} from '../../importSafety';
import {saveFile,sourceDocument,exportComposition,importScopeAssignments,importPattern} from '../../workbench/product/contracts/scopeDelivery';
import {durationTokens} from '../../workbench/motion/rules';
import ScopedComposition from '../../workbench/product/ScopedComposition.vue';
import ThemeScopeRows from './ThemeScopeRows.vue';
import TokenReferenceField from './TokenReferenceField.vue';

const store=useThemeBuilderStore();
const {registry,scopes,edit,error,busy,colors,data}=useScopeColors(true);
const {domain,current,definitions,editable,parents,uses,options,source,filteredRoles,warnings,
 draft,replacement,deleting,search,open,create,save,remove,startEdit}=useThemeDefinitions({registry,scopes,edit,error,colors});
const compare=ref(false);
defineExpose({open});
const brand=computed(()=>store.projectSettings.brand?.version===3?store.projectSettings.brand:undefined);
const items=computed(()=>[{id:exampleItem,name:'Article',definitionId:'article'},...brand.value?.sheets.flatMap(sheet=>sheet.sections.flatMap(sectionItems)).filter(i=>i.definitionId)??[]]);
// An imported pattern can share its title with both the example and other instances.
const compositionChoices=computed(()=>items.value.map(item=>({
 id:item.id,
 label:item.id===exampleItem ? item.name+' · Example' : items.value.some(other=>other.id!==item.id&&other.name===item.name)
  ? item.name+' · '+item.id.slice(0,8) : item.name,
})));
const itemId=ref(exampleItem),target=ref('');
const sample=scopeExample();
watch(items,list=>{
 if(!list.some(item=>item.id===itemId.value))itemId.value=exampleItem;
},{flush:'sync'});
const product=computed(()=>itemId.value===exampleItem?sample:brand.value?.product??sample);
const definitionId=computed(()=>items.value.find(i=>i.id===itemId.value)?.definitionId??'article');
const tree=computed(()=>resolve(product.value,{catalog:productCatalog,dimensions:{},variants:{}},definitionId.value));
const containers=computed(()=>{
 const definitions=mergeLayer(product.value).definitions;
 const rows:{path:string;label:string}[]=[];
 function visit(node:Node,parents:string[],owner=definitionId.value){
  const label=definitions[owner]?.parts.find(p=>p.id===node.id)?.name??node.id;
  const trail=[...parents,label];
  if(productCatalog[node.component]?.passesThemes)rows.push({path:node.path,label:trail.join(' / ')});
  for(const nodes of Object.values(node.slots))for(const child of nodes)visit(child,trail,definitions[node.component]?node.component:owner);
 }
 for(const node of tree.value.roots)visit(node,[]);
 return rows;
});
watch(containers,rows=>{if(!rows.some(r=>r.path===target.value))target.value=''});
watch(itemId,()=>target.value='');
const delivery=computed(()=>data.value&&({product:product.value,itemId:itemId.value,definitionId:definitionId.value,data:data.value,durations:durationTokens(store.generated.foundations)}));
const samples=computed(()=>{
 const compiled=data.value;
 if(!compiled)return [];
 const root=registry.value.root;
 const applied=walkScopes(tree.value.roots,registry.value,scopes.value.instances[itemId.value]??{}).get(target.value)??root;
 const draftStyles:Record<string,string>={};
 if(domain.value==='syntax'&&draft.value)for(const [role,value] of Object.entries(source.value)){
  const name='--'+dsPrefix+'-color-extension-'+role.replaceAll('/','-');
  draftStyles[name]=compiled.palette[value.ref];
 }
 return [root,applied].map((themes,index)=>{
  const previewDraft=index===1&&domain.value==='syntax'&&draft.value;
  const title=previewDraft?'Draft':index===0?'Root':target.value?'Selected Container':'Root';
  const name=previewDraft?previewDraft.name||'Untitled':registry.value.lookup('syntax',themes.syntax.id).name;
  return {title:title+' · '+name,syntax:previewDraft?previewDraft.id:themes.syntax.id,
   style:{...compiled.styles[themes.ui.id],...compiled.styles[themes.syntax.id],...(previewDraft?draftStyles:{})}};
 });
});
const read=(e:Event)=>(e.target as HTMLSelectElement).value;
function root(d:Domain,id:string){edit(s=>{s.rootThemes[d]=id})}
function apply(){
 if(!target.value)root(domain.value,current.value.id);
 else edit(s=>assignTheme(s,itemId.value,target.value,domain.value,{mode:'local',themeId:current.value.id}));
}
const fileInput=ref<HTMLInputElement>(),patternInput=ref<HTMLInputElement>();
async function addPattern(event:Event){
 const input=event.target as HTMLInputElement;
 const file=input.files?.[0];
 input.value='';
 if(!file)return;
 try {
  const raw=await readTokenFile(file);
  const stored=store.projectSettings.brand;
  const host=stored&&upgradeBrand(stored);
  const result=importPattern(raw,host?.product??emptyProduct(),scopes.value,{catalog:productCatalog,dimensions:{},variants:{}});
  scopeRegistry(store.config,colors.value,result.scopes);
  const sheets=copy(projectSheets(host,starterBrand()));
  const [first]=sheets;
  if(!first)throw Error('Create a Product DS sheet before importing a pattern.');
  const {itemId:id,name,definitionId,product}=result;
  const component=mergeLayer(product).definitions[definitionId].parts[0]?.component as import('../../workbench/catalog/entries').CatalogId;
  const section=newSection({component:productCatalog[component]?component:'inline',id,definitionId,name,annotation:'',axes:{}},nextCell(first.sections));
  first.sections.push({...section,title:name,description:'ProductDS'});
  store.editBrand({...host,version:3,sheets,product},undefined,undefined,undefined,result.scopes);
  itemId.value=id;
  error.value='';
 }catch(e){error.value=String(e)}
}
async function restore(event:Event){
 const input=event.target as HTMLInputElement;
 const file=input.files?.[0],target=delivery.value;
 input.value='';
 if(!file||!target)return;
 try{
  const raw=await readTokenFile(file);
  edit(s=>Object.assign(s,importScopeAssignments(raw,target,s)));
 }catch(e){error.value=String(e)}
}
async function download(format:string){
 try{
  if(!delivery.value||busy.value)return;
  if(format==='html')await exportComposition(delivery.value);
  else saveFile(format+'.json',JSON.stringify(sourceDocument(store.config,delivery.value,format==='pattern'),null,2));
 }catch(e){error.value=String(e)}
}
</script>

<template>
 <section class="scope-editor" aria-label="Theme scopes">
  <div class="settings">
   <h2>Theme scopes</h2>
   <div class="line">
    <label>Domain<select aria-label="Domain" :value="domain" @change="open(domains[read($event) as Domain].defaultId)">
     <option v-for="d in domainIds" :key="d" :value="d">{{domains[d].label}}</option>
    </select></label>
    <label>Theme<select aria-label="Theme" :value="current.id" @change="open(read($event))">
     <option v-for="d in definitions" :key="d.id" :value="d.id">{{d.name}}</option>
    </select></label>
   </div>
   <div v-if="draft" class="line">
    <TextInput v-model="draft.name" size="sm" aria-label="Theme name" placeholder="Theme name"/>
    <label>Extends<select aria-label="Extends" v-model="draft.extends"><option :value="undefined">Domain default</option>
     <option v-for="d in parents" :key="d.id" :value="d.id">{{d.name}}</option>
    </select></label>
    <Button size="sm" :disabled="!draft.name.trim()" @click="save">Save theme</Button>
    <Button size="sm" treatment="transparent" @click="open(current.id)">Cancel</Button>
   </div>
   <div v-else class="line">
    <Button size="sm" @click="create()">Create theme</Button>
    <Button size="sm" treatment="subtle" @click="create('duplicate')">Duplicate</Button>
    <Button v-if="editable" size="sm" treatment="subtle" @click="startEdit">Edit</Button>
    <Button v-if="editable" size="sm" treatment="transparent" @click="deleting=true">Delete</Button>
   </div>
   <div v-if="deleting">
    <p v-for="use in uses" :key="use">{{use}}</p>
    <select v-if="uses.length" v-model="replacement" aria-label="Replacement theme"><option value="">Choose replacement</option>
     <option v-for="d in parents" :key="d.id" :value="d.id">{{d.name}}</option>
    </select>
    <Button size="sm" :disabled="!!uses.length&&!replacement" @click="remove">Delete theme</Button>
    <Button size="sm" treatment="transparent" @click="deleting=false">Cancel</Button>
   </div>
   <p v-if="error" role="alert">{{error}}</p>
   <h3>Root</h3>
   <div class="line">
    <label v-for="d in domainIds" :key="d">{{domains[d].label}}
     <select :aria-label="'Root '+d" :value="registry.root[d].id" @change="root(d,read($event))">
      <option v-for="def in registry.definitions.filter(t=>t.domain===d)" :key="def.id" :value="def.id">{{def.name}}</option>
     </select>
    </label>
   </div>
   <div class="line">
    <label>Composition<select aria-label="Composition" v-model="itemId"><option v-for="item in compositionChoices" :key="item.id" :value="item.id">{{item.label}}</option></select></label>
    <label class="target">Apply to<select aria-label="Apply to" v-model="target">
     <option value="">Root</option>
     <option v-for="row in containers" :key="row.path" :value="row.path">{{row.label}}{{scopes.instances[itemId]?.[row.path]?' · ◆':''}}</option>
    </select></label>
    <Button size="sm" :disabled="!!draft" @click="apply">Apply theme</Button>
   </div>
   <small v-if="!target">Select a Container under Apply to for a local assignment.</small>
   <ThemeScopeRows v-else :tree="tree" :path="target" :item-id="itemId" @open="open"/>
   <details v-if="warnings.length"><summary>Contrast · {{warnings.length}} checks below {{store.contrastLevel}}</summary><p v-for="w in warnings" :key="w">{{w}}</p></details>
   <details :open="!!draft"><summary>{{domains[domain].label}} colors</summary>
    <SearchInput v-model="search" aria-label="Search theme colors" placeholder="Search roles or references" size="sm"/>
    <div v-for="[key,row] in filteredRoles" :key="key" class="role">
     <span>{{key}}<small>{{row.from===draft?.id?'Local':registry.lookup(domain,row.from).name}}</small></span>
     <TokenReferenceField v-if="draft" compact :model-value="row.ref" :options="options" :label="String(key)" :resettable="row.from===draft.id"
       @update:model-value="draft.values[key]=$event" @reset="delete draft.values[key]"/>
     <code v-else>{{row.ref}}</code>
    </div>
   </details>
  </div>
  <div class="preview">
   <div class="line">
    <Button size="sm" :aria-pressed="compare" treatment="subtle" @click="compare=!compare">Compare Root / Selected Container</Button>
   </div>
   <div v-if="compare || draft?.domain==='syntax'" class="comparison" :style="data?.seeds">
    <Code v-for="(sample,i) in samples" :key="i" :data-alma-syntax="sample.syntax" :style="sample.style" :title="sample.title" language="typescript" :code="exampleCode"/>
   </div>
   <div class="line">
    <input ref="patternInput" type="file" accept=".json" hidden aria-label="Import pattern" @change="addPattern"/>
    <Button size="sm" treatment="subtle" :disabled="busy" @click="patternInput?.click()">Import pattern</Button>
    <input ref="fileInput" type="file" accept=".json" hidden aria-label="Import assignments" @change="restore"/>
    <Button size="sm" treatment="subtle" :disabled="busy||!delivery" @click="fileInput?.click()">Import assignments</Button>
    <Button v-for="format in ['html','composition','pattern']" :key="format" size="sm" treatment="subtle" :disabled="busy||!!error||!delivery" @click="download(format)">Export {{format}}</Button>
   </div>
   <ScopedComposition v-if="delivery" :delivery="delivery"/>
   <p v-if="busy" role="status">Resolving colors…</p>
  </div>
 </section>
</template>
<style scoped>
.scope-editor{display:grid;grid-template-columns:minmax(320px,420px) minmax(0,1fr);gap:28px;align-items:start;overflow:auto;min-height:0;padding-block:16px}
.comparison{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));gap:12px;min-width:0}
.preview{position:sticky;top:0;max-height:100%;overflow:auto;align-content:start}
.preview .scope-output {min-height:180px}
.settings,.preview,label{display:grid;gap:12px;min-width:0}
.line{display:flex;flex-wrap:wrap;align-items:end;gap:8px}
label{flex:1;gap:4px;font-size:12px}
.target{flex-basis:100%;order:1}
.line:has(.target) button{order:2}
select{padding:6px;background:var(--shell-fill);color:inherit;font:inherit;border:0;border-radius:6px;min-width:92px}
small{display:block;color:var(--workspace-muted)}
summary{cursor:pointer}
.role{display:grid;grid-template-columns:1fr 1fr;gap:8px;padding-block:8px;align-items:center;border-bottom:1px solid var(--workspace-border)}
@media(max-width:1000px){.scope-editor{grid-template-columns:1fr}.preview{position:static;max-height:none}}
</style>
