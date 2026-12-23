<template><section class="theme-mapping-matrix token-editor-layout" :class="{'has-archetype-navigation':!componentId||editorStyle==='tree','is-tree-layout':editorStyle==='tree'}" @focusin="focusToken" @click="focusToken">
 <div class="appearance-toolbar token-editor-toolbar">
  <div class="appearance-search token-editor-search">
   <SearchInput size="sm" v-model="query" shortcut="⌘K" :aria-label="appearanceEditor?'Search appearance colors':'Search tokens'"/>
  </div>
  <div class="appearance-switches token-editor-switches">
   <WcagStrictControl/>
   <SegmentedControl :model-value="editorStyle" :items="layoutOptions" size="md" label="Appearance editor layout" @update:model-value="setLayout"/>
   <ThemeModeSelect :view="view" :allow-compare="editorStyle==='tree'||!!componentId" @update:view="emit('update:view',$event)"/>
  </div>
 </div>
 <TokenGroupNavigation class="token-editor-navigation" v-if="editorStyle==='tree'" v-model="treeGroup" :nodes="collectionTree" :collection="componentId?humanize(componentId):'Theme'"/>
 <nav v-else-if="!componentId" ref="navigation" class="appearance-archetypes token-editor-archetypes token-editor-navigation" aria-label="Appearance archetypes">
  <template v-if="namespace==='default'">
   <h2><Text variant="subhead-sm" color="primary">Meta</Text></h2>
   <Button v-for="item in metaOptions" :key="item.value" class="appearance-archetype token-editor-archetype" size="sm" intent="action" treatment="transparent" :aria-current="owner===item.value?'page':undefined" @click="selectOwner(item.value)">{{item.label}}</Button>
  </template>
  <h2><Text variant="subhead-sm" color="primary">Archetypes</Text></h2>
  <template v-for="group in groups" :key="group.id">
   <h3 class="archetype-group">
    <button type="button" :aria-label="group.label" :aria-expanded="expanded(group.id)" @click="toggleGroup(group.id)">
     <Text variant="subhead-sm" color="tertiary">{{group.label}}</Text>
     <Icon name="arrow-down" :size="10" aria-hidden="true"/>
    </button>
   </h3>
   <template v-if="expanded(group.id)">
    <Button v-for="item in group.items" :key="item.value" class="appearance-archetype token-editor-archetype" size="sm" intent="action" treatment="transparent" :aria-current="owner===item.value?'page':undefined" @click="selectOwner(item.value)">{{item.label}}</Button>
   </template>
  </template>
  <Button v-for="item in ungrouped" :key="item.value" class="appearance-archetype token-editor-archetype" size="sm" intent="action" treatment="transparent" :aria-current="owner===item.value?'page':undefined" @click="selectOwner(item.value)">{{item.label}}</Button>
 </nav>
 <div ref="body" class="appearance-editor-content token-editor-content">
 <MetaColorLibrary @created="created" v-if="owner==='meta/color'&&editorStyle==='editor'" :query="query" @reveal="reveal"/>
 <MetaEffectLibrary @created="created" v-else-if="owner==='meta/effects'&&editorStyle==='editor'" :query="query"/>
 <GradientLibrary @created="created" v-else-if="(owner==='meta/gradient'||owner==='archetypes/gradientSurface')&&editorStyle==='editor'"
   :key="owner" v-model="gradientId" :brand="owner==='meta/gradient'" :query="query"
   @preview="emit('selection',ownerPath+'/'+$event)" @states="showGradientStates"/>
 <template v-else>
 <Tabs v-if="ownerDocs" v-model="editorSection" :items="editorSections" label="Appearance editor sections" size="md" list-only :panel-id="sectionPanelId" :ids="sectionTabIds" class="appearance-section-tabs"/>
 <div :id="ownerDocs?sectionPanelId:undefined" :role="ownerDocs?'tabpanel':undefined" :aria-labelledby="ownerDocs?sectionTabIds.trigger(editorSection):undefined" class="appearance-section-panel">
 <ApiDocumentation v-if="ownerDocs&&editorSection==='api'" :key="owner" :documentation="ownerDocs"/>
 <KeepAlive :max="6"><SurfaceStateMatrix ref="stateMatrix" v-if="appearanceEditor&&editorSection!=='api'" :key="owner" :owner-path="`theme/${namespace}/${owner}`" :mode="activeMode" :query="query" :filter="filter" :reference-options="fieldOptions" :settings-only="editorSection==='global'" @selection="activate"/></KeepAlive>
 <template v-if="!appearanceEditor&&editorSection==='setup'">
 <BackgroundLayerSettings v-if="view==='focus'&&(componentId==='button'||componentId==='input')" :component="componentId"/>
 <TokenAxisSlice v-if="editorStyle!=='tree'&&(componentId||owner!=='all')" v-model="slice" :paths="ownerTokens.map(path)" :exclude="[]" label="Component appearance"/>
 <div v-if="selectedPaths.size" class="token-bulk-toolbar"><b>{{selectedPaths.size}} selected · {{activeMode}}</b><ReferenceTokenCell model-value="" :candidates="bulkCandidates" label="Reassign selected references" @update:model-value="bulkWrite"/><Button size="sm" intent="action" treatment="transparent" :disabled="!selectedResettable" @click="bulkReset">Reset selected mode</Button><Button size="sm" intent="action" treatment="transparent" @click="selectedPaths.clear()">Clear selection</Button></div>
 <div v-if="editorStyle==='tree'&&treeGroup" class="variable-group-actions"><span :title="treeGroup">{{treeGroup.split('/').join(' / ')}}</span><div><Button v-if="baseBranches.has(treeGroup)&&namespace==='default'" size="sm" intent="action" treatment="transparent" @click="baseSelection=treeGroup">Base</Button><AxisReferenceAction :target-path="treeGroup"/></div></div>
 <section v-if="baseSelection&&namespace==='default'" class="matrix-base-mapping"><div class="matrix-tools"><code>{{baseSelection}}</code><Button size="sm" intent="action" treatment="transparent" @click="baseSelection=''">Close base</Button></div><InteractiveBaseControl :path="baseSelection" :options="fieldOptions" :modes="view==='compare'?['light','dark']:[activeMode]"/><small>{{baseCounts.inherited}} descendant mappings inherit · {{baseCounts.overridden}} overridden in {{activeMode}}. Child overrides are retained.</small></section>

 <div class="token-comparison-head" :class="{'is-focus':view==='focus'}"><span>{{editorStyle==='tree'?'Name':'Canonical role'}}</span><span>{{view==='compare'?'Light':activeMode}}</span><span v-if="view==='compare'">Dark</span><span>{{editorStyle==='tree'?'':'Status / actions'}}</span></div>
 <TokenTreeTable :scroll-target="body??null" :measurement-key="view" :estimated-leaf-size="editorStyle==='tree'?74:88" :nodes="nodes" :selected="selected" :searching="!!query||filter!=='all'" :grouped="editorStyle==='tree'" @activate="activate">
  <template #actions="{node}"><Button v-if="baseBranches.has(node.id)&&namespace==='default'" size="sm" intent="action" treatment="transparent" @click="baseSelection=node.id">Base</Button><AxisReferenceAction :target-path="node.id"/></template>
  <template #leaf="{node}"><TokenRow v-if="node.token" :key="node.id" :compact="editorStyle==='tree'" :path="node.id" :name="node.label" type="color" :comparison="view==='compare'" :resolved="catalog.resolved(node.id,activeMode)" selectable :selected="selectedPaths.has(node.id)" @select="select(node.id,$event)" @inspect="inspector={path:node.id,mode:activeMode}">
   <AppearanceColorField :model-value="node.token[view==='compare'?'light':activeMode]" :options="fieldOptions" :path="node.id" :mode="view==='compare'?'light':activeMode" :status="status(node.token,view==='compare'?'light':activeMode)" :resettable="colorOverridden(node.id,view==='compare'?'light':activeMode)" :label="`${view==='compare'?'light':activeMode} reference for ${node.id}`" @update:model-value="write(node.token,view==='compare'?'light':activeMode,$event)" @reset="resetColor(node.id,view==='compare'?'light':activeMode)">
    <small v-for="pair in contrastFor(node.id,view==='compare'?'light':activeMode).filter(pair=>pair.status==='fail'||pair.status==='unchecked')" :key="pair.id" class="matrix-contrast-status">{{pair.status}} · {{pair.ratio===null?'—':pair.ratio.toFixed(2)+':1'}} / {{pair.minimum}}:1</small>
    <small v-if="node.token[`${view==='compare'?'light':activeMode}A11yAdjusted`]">Strict A11y adjusted · generated policy</small>
   </AppearanceColorField>
   <template v-if="view==='compare'" #dark>
    <AppearanceColorField :model-value="node.token.dark" :options="fieldOptions" :path="node.id" mode="dark" :status="status(node.token,'dark')" :resettable="colorOverridden(node.id,'dark')" :label="`dark reference for ${node.id}`" @update:model-value="write(node.token,'dark',$event)" @reset="resetColor(node.id,'dark')">
     <small v-for="pair in contrastFor(node.id,'dark').filter(pair=>pair.status==='fail'||pair.status==='unchecked')" :key="pair.id" class="matrix-contrast-status">{{pair.status}} · {{pair.ratio===null?'—':pair.ratio.toFixed(2)+':1'}} / {{pair.minimum}}:1</small>
     <small v-if="node.token.darkA11yAdjusted">Strict A11y adjusted · generated policy</small>
    </AppearanceColorField>
   </template>
   </TokenRow></template>
 </TokenTreeTable>
 <p v-if="!(editorStyle==='tree'?tokens:ownerTokens).length" class="matrix-empty">{{componentId?'No materialized appearance aliases. Enable this contract in Geometry, or edit its declared source model.':'No color mappings for this archetype.'}}</p>
 </template>
 <details v-if="componentId&&editorSection==='setup'" class="appearance-editor-tools">
  <summary>Editor options</summary>
  <div class="appearance-editor-options">
   <Select :model-value="filter" :items="filterOptions" @update:model-value="filter=$event as TokenFilter" aria-label="Filter tokens"/>
  </div>
 </details>
 <DependencyInspector v-if="inspector" :path="inspector.path" :mode="inspector.mode" @close="inspector=undefined" @navigate="reveal($event,inspector?.mode??activeMode)"/>
 </div>
 </template>
 </div>
 </section></template>
<script setup lang="ts">
import {Button,Icon,Select,SearchInput,SegmentedControl,Tabs,Text} from '@alma-tokens/ds-vue';
import {ownerOf, useArchetypeNavigation} from './useArchetypeNavigation';
import ApiDocumentation from '../../documentation/ApiDocumentation.vue';
import {ownerDocumentation} from '../../documentation/tokenDocumentation';
import {recipeDocumentation} from '../../documentation/recipeDocumentation';
import BackgroundLayerSettings from './BackgroundLayerSettings.vue';
import{computed,reactive,ref,watch,nextTick,useId,provide}from 'vue';import SurfaceStateMatrix from './SurfaceStateMatrix.vue';import AppearanceColorField from './AppearanceColorField.vue';import TokenRow from './TokenRow.vue';import ReferenceTokenCell from './ReferenceTokenCell.vue';import TokenTreeTable from './TokenTreeTable.vue';import TokenGroupNavigation from './TokenGroupNavigation.vue';import WcagStrictControl from './WcagStrictControl.vue';import TokenAxisSlice from './TokenAxisSlice.vue';import DependencyInspector from './DependencyInspector.vue';import InteractiveBaseControl from '../InteractiveBaseControl.vue';import AxisReferenceAction from '../AxisReferenceAction.vue';
import{semanticAxes}from '../../../semanticPath';

import ThemeModeSelect from './ThemeModeSelect.vue';
import GradientLibrary from './GradientLibrary.vue';
import {effectRoot} from '../../metaEffects';
import MetaEffectLibrary from './MetaEffectLibrary.vue';
import MetaColorLibrary from './MetaColorLibrary.vue';
import {isMetaColor} from '../../metaColors';
import{useThemeBuilderStore}from '../../store';import{useTokenAuthoring}from '../../useTokenAuthoring';import{appearancePath,APPEARANCE_COMPONENTS,APPEARANCE_OWNERS,RECIPES}from '../../tokenArchitecture';import{ALMA_EXTENDED_ROOT,ALMA_MODULES_ROOT,ALMA_SURFACE_MODEL_ROOT, type ResolvedAlias,type ThemeMode}from '../../domain';import{buildAxisTree}from '../../axisTree';import{interactiveBaseBranches,resolveBaseColor}from '../../interactiveInheritance';import{filterTokenItems,type TokenFilter}from '../../tokenAuthoring';import{appearanceColorIsOverridden,appearanceIsOverridden,writeAppearanceReference,resetAppearanceReference}from '../../tokenAuthoringMutations';import{matchesMatrixSlice}from '../../tokenMatrix';
const props=defineProps<{namespace:string;view:'compare'|'focus';activeMode:ThemeMode;componentId?:string}>(),emit=defineEmits<{semantic:[path:string];selection:[path:string];'update:view':[value:'compare'|'focus'];'update:activeMode':[value:ThemeMode]}>(),query=defineModel<string>('query',{default:''}),store=useThemeBuilderStore(),catalog=useTokenAuthoring(),filter=ref<TokenFilter>('all'),owner=ref(props.namespace==='default'&&!props.componentId?'models/surface':'all'),editorStyle=ref<'editor'|'tree'>('editor'),treeGroup=ref(''),body=ref<HTMLElement>(),slice=ref<Record<string,string>>({}),selected=ref(''),selectedPaths=reactive(new Set<string>()),baseSelection=ref(''),inspector=ref<{path:string;mode:ThemeMode}>();
const path=appearancePath,componentIds=new Set(APPEARANCE_COMPONENTS.map(component=>component.id)),humanize=(text:string)=>text.replace(/([a-z])([A-Z])/g,'$1 $2').replace(/^./,x=>x.toUpperCase());
const tokens=computed(()=>store.generated.canonicalTheme.filter(token=>{const parts=path(token).split('/');const concrete=['control','primitive','composed'].includes(parts[2])&&componentIds.has(parts[3]);return parts[2]!=='meta'&&parts[1]===props.namespace&&(props.componentId?concrete&&parts[3]===props.componentId:parts[2]!=='composed'&&!concrete)}));
const appearanceEditor=computed(()=>!props.componentId&&(owner.value.startsWith('archetypes/')||props.namespace==='default'&&owner.value==='models/surface')&&editorStyle.value==='editor'&&props.view==='focus');
const ownerTokens=computed(()=>tokens.value.filter(token=>owner.value==='all'||ownerOf(token)===owner.value));
const ownerDocs=computed(()=>{
 if(editorStyle.value!=='editor'||owner.value.startsWith('meta/'))return;
 if(props.componentId){const recipe=RECIPES.find(recipe=>recipe.id===APPEARANCE_COMPONENTS.find(component=>component.id===props.componentId)?.recipe);return recipe?recipeDocumentation(recipe):undefined;}
 if(owner.value!=='all')return ownerDocumentation(`theme/${props.namespace}/${owner.value}`,ownerTokens.value.map(path),'appearance');
});
const stateMatrix=ref<InstanceType<typeof SurfaceStateMatrix>>();
const editorSection=ref('setup');
const sectionPanelId=`${useId()}-appearance-panel`;
const sectionTabIds={trigger:(value:string)=>`${sectionPanelId}-${value}`};
const hasOwnerDocs=computed(()=>!!ownerDocs.value);
const editorSections=computed(()=>[
 {value:'setup',label:'Setup'},
 ...(appearanceEditor.value&&owner.value==='models/surface'?[{value:'global',label:'Global Settings'}]:[]),
 ...(hasOwnerDocs.value?[{value:'api',label:'API'}]:[]),
]);
function selectOwner(value:string){owner.value=value;query.value='';filter.value='all';slice.value={};selectedPaths.clear();void revealOwner(value);}
const layoutOptions=[{value:'editor',label:'Table'},{value:'tree',label:'Tree'}];
const collectionTree=computed(()=>buildAxisTree(tokens.value,path));
function setLayout(value:string){
 if(value!=='editor'&&value!=='tree'||editorStyle.value===value)return;
 editorSection.value='setup';
 selectedPaths.clear();baseSelection.value='';slice.value={};
 if(value==='tree'&&(owner.value.startsWith('meta/')||owner.value==='archetypes/gradientSurface'))selectOwner('models/surface');
 if(value==='tree')treeGroup.value=props.componentId||owner.value==='all'?'':`theme/${props.namespace}/${owner.value}`;
 else if(!props.componentId){
  const groupOwner=treeGroup.value.split('/').slice(2,4).join('/');
  if(ownerOptions.value.some(item=>item.value===groupOwner))owner.value=groupOwner;
  else if(owner.value==='all')owner.value=ownerOptions.value[0]?.value??'all';
 }
 if(value==='editor'&&!props.componentId)emit('update:view','focus');
 editorStyle.value=value;
 if(value==='editor'&&!props.componentId)void revealOwner(owner.value);
 body.value?.scrollTo({top:0});
}
watch(treeGroup,async value=>{
 if(editorStyle.value!=='tree')return;
 selectedPaths.clear();baseSelection.value='';slice.value={};
 emit('selection',query.value===selected.value&&selected.value.startsWith(value+'/')?selected.value:value||`theme/${props.namespace}`);
 await nextTick();body.value?.scrollTo({top:0});
});
const tokenMap=computed(()=>new Map(tokens.value.map(token=>[path(token),token])));
const metaOptions=[{value:'meta/color',label:'Colors'},{value:'meta/gradient',label:'Gradients'},{value:'meta/effects',label:'Effects'}];
const gradientId=ref('');
function showGradientStates(id:string){
 editorStyle.value='editor';
 emit('update:view','focus');
 gradientId.value=id;
 selectOwner('archetypes/gradientSurface');
}
function showArchetypes(){
 if(owner.value.startsWith('meta/'))selectOwner('models/surface');
 else void revealOwner(owner.value);
}
const ownerOptions=computed(()=>{
 const known=APPEARANCE_OWNERS;
 const actual=[...new Set(tokens.value.map(ownerOf))];
 const owners=props.namespace==='default'?[...new Set([...known,...actual])]:actual;
 return owners.map(value=>({value,label:value==='models/surface'?'Surface':humanize(value.split('/').at(-1)!)}));
});
const {navigation,groups,ungrouped,expanded,toggleGroup,revealOwner}=useArchetypeNavigation(ownerOptions,tokenMap,query);
const filterOptions=computed(()=>[{value:'all',label:'All'},{value:'modified',label:'Modified'},{value:'overridden',label:'Overridden'},...appearanceEditor.value?[]:[{value:'invalid',label:'Invalid'},{value:'referenced',label:'Referenced'}],{value:'contrast',label:'Contrast failures'}]);
const paletteOptions=computed(()=>[...new Set([...store.generated.colorRoles,...store.generated.colors].map(token=>token.name))].map(value=>({value,label:value})));
const fieldOptions=computed(()=>[
 ...paletteOptions.value,
 ...store.generated.canonicalTheme.filter(token=>isMetaColor(path(token))||
   ((props.componentId||props.namespace!=='default')&&path(token).startsWith('theme/default/')))
   .map(token=>({value:path(token),label:isMetaColor(path(token))?token.label:path(token)})),
]);
const baseBranches=computed(()=>interactiveBaseBranches(store.generated.theme,ALMA_SURFACE_MODEL_ROOT));
const contrastIndex=computed(()=>{const map=new Map<string,typeof store.contrast>();for(const result of store.contrast){const key=result.foreground+'|'+result.mode,list=map.get(key)??[];list.push(result);map.set(key,list)}return map});
const contrastFor=(id:string,mode:ThemeMode)=>contrastIndex.value.get(id+'|'+mode)??[],overridden=(id:string,mode:ThemeMode)=>appearanceIsOverridden(store.config,id,mode);
const colorOverridden=(id:string,mode:ThemeMode)=>props.componentId?overridden(id,mode):appearanceColorIsOverridden(store.config,id,mode);
function status(token:ResolvedAlias,mode:ThemeMode){return !token[`${mode}Hex`]?'invalid':colorOverridden(path(token),mode)?'overridden':token[mode].startsWith('theme/')||path(token).startsWith(ALMA_SURFACE_MODEL_ROOT+'/')?'inherited':'reference'}
const filteredTokens=computed(()=>tokens.value.filter(token=>(editorStyle.value==='tree'?(!treeGroup.value||path(token).startsWith(treeGroup.value+'/')):(owner.value==='all'||ownerOf(token)===owner.value)&&matchesMatrixSlice(path(token),slice.value))).filter(token=>filterTokenItems([{path:path(token),label:token.label,statuses:[overridden(path(token),'light')?'overridden':status(token,'light'),overridden(path(token),'dark')?'overridden':status(token,'dark')],modified:overridden(path(token),'light')||overridden(path(token),'dark')||!!resolveBaseColor(store.config.themes.surfaceBases,path(token),props.activeMode),referenced:true,contrastFailure:contrastFor(path(token),props.activeMode).some(pair=>pair.status==='fail')}],query.value,filter.value).length));
const nodes=computed(()=>editorStyle.value==='editor'&&(owner.value!=='all'||!!props.componentId)?filteredTokens.value.map(token=>({id:path(token),label:path(token).split('/').slice(4).filter(value=>!['intent','treatment','prominence','state'].includes(value)).map(humanize).join(' / '),token,children:[]})):buildAxisTree(filteredTokens.value,path,editorStyle.value==='tree'?key=>key:humanize));
const baseCounts=computed(()=>{const children=tokens.value.filter(token=>path(token).startsWith(baseSelection.value+'/'));return{overridden:children.filter(token=>overridden(path(token),props.activeMode)).length,inherited:children.filter(token=>!overridden(path(token),props.activeMode)).length}});
const selectedResettable=computed(()=>[...selectedPaths].some(path=>overridden(path,props.activeMode)));
function focusToken(event:Event){const path=(event.target as HTMLElement).closest<HTMLElement>('[data-workspace-token]')?.dataset.workspaceToken;if(path)activate(path)}
function activate(path:string){selected.value=path;emit('selection',path)}function select(path:string,value:boolean){if(value)selectedPaths.add(path);else selectedPaths.delete(path)}
function write(token:ResolvedAlias,mode:ThemeMode,reference:string){if(!fieldOptions.value.some(option=>option.value===reference)||catalog.problem(path(token),reference,mode))return;writeAppearanceReference(store.config,token,mode,reference)}
function reset(path:string,mode:ThemeMode){resetAppearanceReference(store.config,path,mode)}
function resetColor(path:string,mode:ThemeMode){resetAppearanceReference(store.config,path,mode,!!props.componentId)}
function bulkCandidates(){return catalog.candidates(fieldOptions.value,'color',props.activeMode).map(candidate=>{const problem=[...selectedPaths].map(path=>catalog.problem(path,candidate.path,props.activeMode)).find(Boolean);return {...candidate,compatible:candidate.compatible&&!problem,reason:problem??candidate.reason}})}
function bulkWrite(reference:string){if([...selectedPaths].some(path=>catalog.problem(path,reference,props.activeMode)))return;store.editTokens(()=>{for(const id of selectedPaths){const token=tokenMap.value.get(id);if(token)write(token,props.activeMode,reference)}})}
function bulkReset(){store.editTokens(()=>{for(const id of selectedPaths)if(overridden(id,props.activeMode))reset(id,props.activeMode)})}
async function created(path:string){
 if(path.startsWith(ALMA_EXTENDED_ROOT+'/')||path.startsWith(ALMA_MODULES_ROOT+'/')){emit('semantic',path);return;}
 if(path.startsWith('gradients/')&&owner.value==='archetypes/gradientSurface'){
  query.value='';gradientId.value=path.slice('gradients/'.length);
 }else await reveal(path);
 await nextTick();
 const target=path.startsWith('gradients/')?'.gradient-detail input':`[data-workspace-token="${CSS.escape(path)}"] input`;
 body.value?.querySelector<HTMLInputElement>(target)?.focus();
}
async function reveal(path:string,mode:ThemeMode=props.activeMode){
 if(!props.componentId&&editorStyle.value!=='tree')emit('update:view','focus');
 editorSection.value='setup';
 if(path.startsWith('gradients/')){
  editorStyle.value='editor';
  selectOwner('meta/gradient');
  const id=path.slice('gradients/'.length);
  if(id)gradientId.value=id;
  await nextTick();
  activate(ownerPath.value+'/'+gradientId.value);
  return;
 }
 if(isMetaColor(path)||path.startsWith(effectRoot)){
  editorStyle.value='editor';
  selectOwner(path.startsWith(effectRoot)?'meta/effects':'meta/color');
  await nextTick();
  const row=body.value?.querySelector<HTMLElement>(`[data-workspace-token="${CSS.escape(path)}"]`);
  row?.scrollIntoView({block:'center'});
  row?.querySelector<HTMLInputElement>('.color-label')?.focus();
  activate(path);
  return;
 }
 if(path.startsWith('theme/default/models/surface/')&&!path.includes('/state/')){setLayout('editor');selectOwner('models/surface');await nextTick();editorSection.value='setup';await nextTick();stateMatrix.value?.reveal(path);return}
 const token=tokenMap.value.get(path);
 if(editorStyle.value==='tree')treeGroup.value=path.split('/').slice(0,-1).join('/');
 else if(token&&!props.componentId){
  owner.value=ownerOf(token);
  void revealOwner(owner.value);
 }
 query.value=path;
 filter.value='all';
 slice.value={};
 if(inspector.value)inspector.value={path,mode};
 await nextTick();
 if(appearanceEditor.value){
  stateMatrix.value?.reveal(path);
  await nextTick();
  body.value?.querySelector(`[data-workspace-token="${CSS.escape(path)}"]`)?.scrollIntoView({block:'nearest'});
 }
 activate(path);
}
watch(editorSections,options=>{if(!options.some(option=>option.value===editorSection.value))editorSection.value='setup';});
watch(editorSection,()=>body.value?.scrollTo({top:0}));
watch(query,value=>{if(value)editorSection.value='setup';});
watch(()=>[props.namespace,props.componentId],()=>{editorSection.value='setup';query.value='';treeGroup.value='';owner.value=props.namespace==='default'&&!props.componentId?'models/surface':'all';slice.value={};selected.value='';selectedPaths.clear();baseSelection.value='';inspector.value=undefined});
watch(()=>props.view,value=>{if(value==='compare'&&owner.value==='models/surface'&&editorStyle.value==='editor'){const axes=semanticAxes(selected.value);slice.value={intent:axes.intent??'action',treatment:axes.treatment??'solid',prominence:axes.prominence??'low'};}});
const ownerPath=computed(()=>owner.value==='all'?`theme/${props.namespace}`:`theme/${props.namespace}/${owner.value}`);
watch(owner,()=>{editorSection.value='setup';body.value?.scrollTo({top:0});slice.value={};baseSelection.value='';selectedPaths.clear();emit('selection',ownerPath.value);});
async function showGlobalSettings(){
 setLayout('editor');
 selectOwner('models/surface');
 await nextTick();
 editorSection.value='global';
}
if(!props.componentId)provide('revealKeyColor',reveal);
defineExpose({reveal,showGradientStates,showGlobalSettings,showArchetypes,ownerPath});
</script>

<style scoped lang="scss">
@use "../../../../../../../packages/tokens/scss/prefix" as *;
@use "../../../../../../../packages/tokens/scss/foundation/metrics/spacing.scss" as *;

@use "./tokenEditorLayout" as layout;

@include layout.styles;

.appearance-archetypes {
  --#{$prefix}-typography-subhead-sm-letterspacing: 0.5px;
}
.archetype-group {
  margin: 0;
  flex: none;
  button {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: $spacing-4;
    width: 100%;
    min-height: var(--shell-height);
    padding: 0 $spacing-4;
    border: 0;
    border-radius: var(--shell-radius);
    background: transparent;
    color: var(--#{$prefix}-color-text-tertiary-fg);
    font: var(--shell-font);
    text-transform: uppercase;
    cursor: pointer;
    &:hover { background: var(--workspace-hover); }
    &[aria-expanded='false'] > :last-child { transform: rotate(-90deg); }
  }
}
@container editor (min-width: 571px) {
  .archetype-group ~ .archetype-group { margin-block-start: $spacing-3; }
  .appearance-archetypes .archetype-group ~ .token-editor-archetype { padding-inline-start: $spacing-6; }
}

.appearance-section-tabs {
  @include layout.section-tabs;
  position: sticky;
  top: calc(-1 * var(--token-editor-content-padding-top, 0px));
  z-index: 3;
  padding-block: $spacing-4;
  background: var(--workspace-bg);
}
.appearance-section-panel { min-width: 0; }


.appearance-editor-tools {
  margin-top: 24px; color: var(--workspace-muted); font-size: 12px;
  summary { cursor: pointer; width: fit-content; }
}
.appearance-editor-options { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; margin-top: 12px; }
.appearance-editor-options > .#{$prefix}-button { width: auto; }
</style>
