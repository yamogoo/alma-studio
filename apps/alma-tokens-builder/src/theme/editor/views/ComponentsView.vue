<template><Section as="div" layout="content" class="tb-view component-editor">
 <Tabs v-if="!workspace" v-model="tab" :items="tabs" label="Editor sections" list-only/>
 <TextInput v-if="tab!=='geometry'&&tab!=='platform'" v-model="search" aria-label="Search components or recipes" placeholder="Search components or recipes"/>
 <section v-if="tab==='geometry'" class="geometry-editor token-editor-layout has-archetype-navigation" :class="{'is-tree-layout':layout==='tree'}">
   <div class="token-editor-toolbar">
    <div class="token-editor-search"><SearchInput size="sm" v-model="search" shortcut="⌘K" aria-label="Search geometry tokens"/></div>
    <div class="token-editor-switches">
     <SegmentedControl :model-value="layout" :items="layoutOptions" label="Geometry editor layout" size="md" @update:model-value="setLayout"/>
     <SegmentedControl v-model="densitySelection" :items="densityOptions" label="Geometry density (plus compares densities)" size="md"/>
     <details class="geometry-filter"><summary aria-label="Filter geometry tokens" title="Filter geometry tokens">⋯</summary><div><EnumTokenCell :model-value="filter" :options="filterOptions" label="Filter tokens" @update:model-value="filter=$event as TokenFilter"/></div></details>
    </div>
   </div>
  <TokenGroupNavigation class="token-editor-navigation" v-if="layout==='tree'" v-model="treeGroup" :nodes="collectionTree" collection="Geometry"/>
  <nav v-else class="token-editor-archetypes token-editor-navigation" aria-label="Geometry archetypes">
   <h2>Archetypes</h2>
   <Button v-for="item in ownerOptions" :key="item.value" class="token-editor-archetype" size="sm" intent="action" treatment="transparent" :aria-current="selectedOwner===item.value?'page':undefined" @click="selectOwner(item.value)">{{item.label}}</Button>
  </nav>
  <div ref="body" class="token-editor-content">
   <DocumentationTabs v-model="editorSection" :documentation="layout==='table' ? geometryDocs : undefined" label="Geometry editor sections">
   <div v-if="layout==='table'&&search&&matchingOwners.length&&!matchingOwners.includes(selectedOwner)" class="matrix-search-results"><span>Also found in</span><Button size="sm" intent="action" treatment="transparent" v-for="owner in matchingOwners" :key="owner" @click="selectedOwner=owner">{{humanize(owner)}}</Button></div>
   <Text as="div" variant="body-sm" v-for="issue in shapeWarnings" :key="issue.id" color="warning">{{issue.message}}</Text>
   <ComponentGeometryMatrix :scroll-target="body??null" :owner="selectedOwner" :filter="filter" :query="search" :layout="layout" :tree-group="treeGroup" :compare="compareDensities" :selected="previewPath" @selection="previewPath=$event??''"/>
   </DocumentationTabs>
  </div>
 </section>
 <template v-else-if="tab==='contracts'">
  <div class="matrix-tools"><Field label="Component"><EnumTokenCell v-model="selectedConcrete" :options="concreteOptions" label="Component contract"/></Field></div>
  <div v-if="search" class="matrix-search-results"><Button size="sm" intent="action" treatment="transparent" v-for="component in matchingConcrete" :key="component.id" type="button" @click="selectedConcrete=component.id">{{component.recipe}}</Button></div>
  <DocumentationTabs v-if="concrete" v-model="editorSection" :documentation="concreteRecipe ? recipeDocumentation(concreteRecipe) : undefined" label="Component contract sections">
   <BooleanTokenCell :model-value="store.config.components.enabled.includes(concrete.id)" :label="`Enable ${concrete.recipe} aliases`" @update:model-value="setComponentEnabled(concrete.id,$event)"/>
   <Field label="Materialization"><EnumTokenCell :model-value="store.config.components.materialization?.[concrete.id]??concrete.materialization" :options="materializationOptions" label="Materialization policy" @update:model-value="setMaterialization(concrete.id,$event)"/></Field>
   <p class="matrix-context">{{concrete.category}} · Geometry: {{concrete.geometryArchetypes.join(', ')}} · Appearance: {{concrete.appearanceOwners.join(', ') || 'Inherited foreground'}}</p>
   <ReferenceTree v-for="node in contractRoots" :key="node.id" :node="node" :searching="!!search"/>
   <p v-if="!contractRoots.length" class="matrix-empty">No materialized aliases in this selection. Archetypes and consumer recipes remain available.</p>
  </DocumentationTabs>
 </template>
 <template v-else-if="tab==='recipes'">
  <DocumentationTabs v-model="editorSection" :documentation="recipe ? recipeDocumentation(recipe) : undefined" label="Recipe editor sections">
   <EnumTokenCell v-model="selectedRecipe" :options="recipeOptions" label="Consumer recipe"/>
   <RecipeOverrides v-if="recipe" :recipe="recipe"/>
   <MaterialEditor v-if="recipe && isMaterialOwner(recipe.id)" :owner="recipe.id"/>
   <p v-if="!recipe"  class="matrix-empty">No registered recipe matches.</p>
  </DocumentationTabs>
 </template>
 <template v-else-if="tab==='platform'"><Field label="Platform mode"><SegmentedControl v-model="axes.selection.platform" :items="platformOptions" label="Options"/></Field><Field label="Minimum interaction target"><DimensionTokenCell v-model="activePlatform.minTargetSize" aria-label="Minimum interaction target"/></Field></template>

 </Section></template>
<script setup lang="ts">
import {Text,Section,Button,Tabs,SegmentedControl,Field,TextInput,SearchInput} from '@alma-tokens/ds-vue';


import {computed,ref,watch,nextTick} from 'vue';
import RecipeOverrides from '../components/token-editor/RecipeOverrides.vue';
import MaterialEditor from '../components/token-editor/MaterialEditor.vue';
import {materialOwners, type MaterialOwner} from '@alma-tokens/tokens/materials';
import {materialRecipe} from '../componentRecipes';
const isMaterialOwner = (id:string): id is MaterialOwner => materialOwners.includes(id as MaterialOwner);
import DocumentationTabs from '../documentation/DocumentationTabs.vue';
import {ownerDocumentation} from '../documentation/tokenDocumentation';
import {recipeDocumentation} from '../documentation/recipeDocumentation';
import ComponentGeometryMatrix from '../components/token-editor/ComponentGeometryMatrix.vue';import TokenGroupNavigation from '../components/token-editor/TokenGroupNavigation.vue';import EnumTokenCell from '../components/token-editor/EnumTokenCell.vue';import BooleanTokenCell from '../components/token-editor/BooleanTokenCell.vue';import DimensionTokenCell from '../components/token-editor/DimensionTokenCell.vue';import ReferenceTree from '../components/ReferenceTree.vue';
import{useThemeBuilderStore}from '../store';import{CONCRETE_COMPONENTS,RECIPES,COMPONENT_ARCHETYPES}from '../tokenArchitecture';import{referenceLeaves}from '../axisRelink';import{buildAxisTree,filterAxisTree}from '../axisTree';import type{TokenFilter}from '../tokenAuthoring';
defineProps<{workspace?:boolean}>();const store=useThemeBuilderStore(),axes=computed(()=>store.config.axes!),previewPath=ref(''),tab=ref('geometry'),search=ref(''),filter=ref<TokenFilter>('all'),selectedOwner=ref('control'),selectedConcrete=ref('button'),selectedRecipe=ref(RECIPES[0]?.id??''),layout=ref<'table'|'tree'>('table'),treeGroup=ref(''),compareDensities=ref(false),body=ref<HTMLElement>();
const editorSection=ref('setup');
watch([tab,selectedOwner,selectedConcrete,selectedRecipe,layout,search],()=>{editorSection.value='setup';});
const tabs=[{value:'geometry',label:'Geometry'},{value:'contracts',label:'Contracts'},{value:'recipes',label:'Recipes'},{value:'platform',label:'Platform'}],densityOptions=[{value:'default',label:'Default'},{value:'compact',label:'Compact'},{value:'comfortable',label:'Comfortable'},{value:'compare',label:'+'}],platformOptions=[{value:'web',label:'Web'},{value:'desktop',label:'Desktop'},{value:'mobile',label:'Mobile'},{value:'hmi',label:'HMI'}];
const humanize=(value:string)=>value.replace(/([a-z])([A-Z])/g,'$1 $2').replace(/^./,part=>part.toUpperCase());
const archetypePrefix='component/default/archetypes/';
const surfaceRecipes = [...RECIPES, ...materialOwners.filter(id=>!RECIPES.some(r=>r.id===id)).map(materialRecipe)];
const concreteRecipe=computed(()=>RECIPES.find(recipe=>recipe.id===CONCRETE_COMPONENTS.find(component=>component.id===selectedConcrete.value)?.recipe));
const geometryDocs=computed(()=>ownerDocumentation(archetypePrefix+selectedOwner.value,store.generated.components.map(token=>token.id).filter(path=>path.startsWith(archetypePrefix+selectedOwner.value+'/')),'geometry'));
const geometryTokens=computed(()=>store.generated.components.filter(token=>token.id.startsWith(archetypePrefix)));
const availableOwners=computed(()=>new Set(geometryTokens.value.map(token=>token.id.split('/')[3])));
const ownerOptions=computed(()=>[...new Set([...COMPONENT_ARCHETYPES,...availableOwners.value])].filter(owner=>availableOwners.value.has(owner)).map(value=>({value,label:humanize(value)})));
const collectionTree=computed(()=>buildAxisTree(geometryTokens.value,token=>token.id));
const layoutOptions=[{value:'table',label:'Table'},{value:'tree',label:'Tree'}];
const filterOptions=[{value:'all',label:'All'},{value:'modified',label:'Modified'},{value:'overridden',label:'Overridden'},{value:'invalid',label:'Invalid'},{value:'referenced',label:'Referenced'}];
const densitySelection=computed({get:()=>compareDensities.value?'compare':axes.value.selection.density,set:(value:string)=>{
 if(value==='compare'){setLayout('tree');compareDensities.value=true;return;}
 if(value==='default'||value==='compact'||value==='comfortable'){compareDensities.value=false;axes.value.selection.density=value;}
}});
function selectOwner(owner:string){body.value?.scrollTo({top:0});selectedOwner.value=owner;previewPath.value='';search.value='';filter.value='all';}
function setLayout(value:string){
 if(value!=='table'&&value!=='tree'||layout.value===value)return;
 if(value==='tree')treeGroup.value=archetypePrefix+selectedOwner.value;
 else{
  compareDensities.value=false;
  const owner=treeGroup.value.split('/')[3];if(owner&&availableOwners.value.has(owner))selectedOwner.value=owner;
 }
 previewPath.value='';layout.value=value;body.value?.scrollTo({top:0});
}
watch(treeGroup,async value=>{
 if(layout.value!=='tree')return;
 if(!previewPath.value.startsWith(value+'/'))previewPath.value=value;
 await nextTick();body.value?.scrollTo({top:0});
});
const matchingOwners=computed(()=>ownerOptions.value.filter(owner=>`${owner.value} ${store.generated.components.filter(t=>t.id.startsWith(`component/default/archetypes/${owner.value}/`)).map(t=>t.id).join(' ')}`.toLowerCase().includes(search.value.toLowerCase())).map(owner=>owner.value));
const shapeWarnings=computed(()=>store.shapeWarnings);
const matchingConcrete=computed(()=>CONCRETE_COMPONENTS.filter(component=>`${component.id} ${component.recipe} ${component.geometryArchetypes} ${component.appearanceOwners}`.toLowerCase().includes(search.value.toLowerCase())));
const concreteOptions=computed(()=>CONCRETE_COMPONENTS.map(component=>({value:component.id,label:component.recipe}))),concrete=computed(()=>CONCRETE_COMPONENTS.find(component=>component.id===selectedConcrete.value)),recipeOptions=computed(()=>surfaceRecipes.filter(recipe=>!search.value||`${recipe.id} ${recipe.geometry} ${recipe.appearance}`.toLowerCase().includes(search.value.toLowerCase())).map(recipe=>({value:recipe.id,label:recipe.id}))),recipe=computed(()=>surfaceRecipes.find(recipe=>recipe.id===selectedRecipe.value)),activePlatform=computed(()=>axes.value.platform[axes.value.selection.platform]);
const materializationOptions=[{value:'none',label:'Direct archetype consumption'},{value:'slots',label:'Component slots'},{value:'contract',label:'Full public contract'}];
const contractRoots=computed(()=>{const leaves=referenceLeaves(store.config,store.generated.canonicalTheme,store.generated.components).filter(leaf=>leaf.writable!==false&&leaf.path.split('/')[3]===selectedConcrete.value);return filterAxisTree(buildAxisTree(leaves,leaf=>leaf.path,humanize).flatMap(root=>root.children.flatMap(child=>child.children)),search.value)});
function setComponentEnabled(id:string,enabled:boolean){const list=store.config.components.enabled;if(enabled&&!list.includes(id))list.push(id);else if(!enabled)store.config.components.enabled=list.filter(value=>value!==id)}
function setMaterialization(id:string,value:string){if(!['none','slots','contract'].includes(value))return;store.config.components.materialization??={};store.config.components.materialization[id]=value as 'slots'}
function navigate(id:string){const [section,entity]=id.split(':');if(!tabs.some(tab=>tab.value===section))return;tab.value=section;search.value='';previewPath.value='';if(entity&&section==='geometry'&&ownerOptions.value.some(owner=>owner.value===entity)){selectedOwner.value=entity;if(layout.value==='tree')treeGroup.value=archetypePrefix+entity;}if(entity&&section==='contracts'&&CONCRETE_COMPONENTS.some(component=>component.id===entity))selectedConcrete.value=entity}
const geometryPreview=computed(()=>{
 const fallback=layout.value==='tree'?(treeGroup.value||archetypePrefix.slice(0,-1)):archetypePrefix+selectedOwner.value;
 const path=previewPath.value.startsWith(archetypePrefix)&&(layout.value==='tree'||previewPath.value.startsWith(archetypePrefix+selectedOwner.value+'/'))?previewPath.value:fallback;
 return {path,owner:path.split('/')[3]??selectedOwner.value};
});
function reveal(id:string){
 const owner=id.match(/\/archetypes\/([^/]+)/)?.[1];
 if(owner&&id.startsWith(archetypePrefix)){
   navigate('geometry:'+owner);setLayout('tree');treeGroup.value=id.split('/').slice(0,-1).join('/');search.value=id;
 }else{navigate('contracts:'+id.split('/')[3]);search.value=id;}
 previewPath.value=id;
}
defineExpose({preview:computed(()=>({path:tab.value==='geometry'?geometryPreview.value.path:tab.value==='contracts'?`component/default/${concrete.value?.category}/${selectedConcrete.value}`:'',entity:tab.value==='contracts'?selectedConcrete.value:tab.value==='recipes'?selectedRecipe.value:geometryPreview.value.owner,label:tab.value==='contracts'?selectedConcrete.value:tab.value==='recipes'?selectedRecipe.value:geometryPreview.value.owner})),navigation:computed(()=>tabs.map(tab=>({id:tab.value,label:tab.label}))),selection:computed(()=>tab.value),navigate,reveal});
</script>

<style scoped lang="scss">
@use "./../components/token-editor/tokenEditorLayout" as editorLayout;
@include editorLayout.styles;
.geometry-filter { position: relative; color: var(--workspace-muted); font-size: 13px; }
.geometry-filter > summary { padding: 6px 10px; cursor: pointer; list-style: none; }
.geometry-filter[open] > div { position: absolute; top: 100%; right: 0; min-width: 170px; padding: 8px; z-index: 5; border: 1px solid var(--workspace-border); border-radius: 10px; background: var(--workspace-bg); }
</style>
