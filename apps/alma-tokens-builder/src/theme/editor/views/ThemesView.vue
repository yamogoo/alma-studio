<template><Section as="div" layout="content" class="tb-view themes-matrix-editor">
 <div v-if="tab!=='ui'&&tab!=='scopes'&&tab!=='appearance'&&tab!=='contracts'" class="theme-global-options">
  <WcagStrictControl/>
  <ThemeModeSelect v-if="tab==='extensions'||tab==='modules'"/>
  <SegmentedControl v-else v-model="activeMode" :items="[{value:'light',label:'Light'},{value:'dark',label:'Dark'}]" label="Active theme mode"/>
 </div>
 <Tabs v-if="!workspace" v-model="tab" :items="tabs" label="Editor sections" list-only/>
 <aside v-if="activeFailure" class="matrix-active-relationship"><b>Selected relationship · {{activeFailure.mode}} · {{activeFailure.status}}</b><code>{{activeFailure.foreground}} → {{activeFailure.background}}</code><span>{{activeFailure.ratio===null?'Not evaluated':activeFailure.ratio.toFixed(2)+':1'}} / {{activeFailure.minimum}}:1 required · {{activeFailure.kind}}</span><small v-if="activeFailure.reason">{{activeFailure.reason}}</small><Button size="sm" intent="action" treatment="transparent" @click="selectedFailure=undefined">Dismiss</Button></aside>

 <DefaultThemeEditor v-if="tab==='ui'" :key="uiId+duplicate" :id="uiId" :duplicate="duplicate"
   @select="navigate('ui/'+$event)" @apply="navigate('scopes/'+$event)"/>
 <ThemeScopes v-if="tab==='scopes'" ref="scopeEditor"/>
 <MaterialEditor v-if="tab==='materials'"/>
 <KeepAlive :max="12"><ThemeMappingMatrix v-if="tab==='appearance'" :key="'appearance:'+namespace" ref="matrix" @semantic="reveal" v-model:query="query" :namespace="namespace" v-model:view="view" v-model:active-mode="activeMode" @selection="selectedPath=$event"/></KeepAlive>
 <div v-if="tab==='contracts'" class="theme-component-selector"><Field label="Component"><EnumTokenCell v-model="component" :options="componentOptions" label="Appearance component"/></Field></div>
 <KeepAlive :max="12"><ThemeMappingMatrix v-if="tab==='contracts'" :key="'contracts:'+namespace+':'+component" ref="componentMatrix" v-model:query="query" :namespace="namespace" v-model:view="view" v-model:active-mode="activeMode" :component-id="component" @selection="selectedPath=$event"/></KeepAlive>
 <KeepAlive><ComposedMappings @selection="selectedPath=$event" v-if="tab==='composed'" :key="namespace" :namespace="namespace" :owner-filter="query.match(/\/composed\/([^/]+)/)?.[1]"/></KeepAlive>
 <KeepAlive><OpacityMatrix v-if="tab==='opacity'" v-model:query="query"/></KeepAlive>
    <template v-if="tab==='relationships'">
      <Tabs v-model="relationshipDomain" :items="relationshipDomains" label="Editor sections" list-only/>
      <section><AccordionSection :title="'Declared contrast relationships'" size="sm" spacing="none" :content-padding="false"><section v-for="pair in store.config.themes.contrast?.pairs??[]" :key="pair.id" class="matrix-relationship-edit"><Field label="Foreground"><TokenReferenceField v-model="pair.foreground" :options="contrastTokens"/></Field><Field label="Background"><TokenReferenceField v-model="pair.background" :options="contrastTokens"/></Field><Field label="Underlay"><TokenReferenceField v-model="pair.backdrop" :options="contrastTokens" clearable @clear="delete pair.backdrop"/></Field><Field label="Requirement"><Select v-model="pair.kind" :items="contrastKinds"/></Field><LabeledCheckbox v-model="pair.inactive" label="Inactive — exempt"/><Button size="sm" intent="action" treatment="transparent" @click="removeContrastPair(pair.id)">Remove relationship</Button></section><Button size="sm" intent="action" treatment="transparent" @click="addContrastPair">Add relationship</Button></AccordionSection></section>
      <template v-if="relationshipDomain==='content'">
        <Text as="div" variant="body-sm" disabled>Color palettes → overlapping Surface Model roles or the neutral content base → Card. Surface Model is the Content color reference only where semantic roles overlap.</Text>
        <section class="tb-extension-card"><SectionHeader title="Card" subtitle="Accent/Info overlap Surface Model; Neutral resolves directly from its palette" size="md"/><div class="tb-extension-values"><Field label="Neutral base · Light"><TokenReferenceField compact v-model="contentRelationships.card.contentNeutralBase.light" :options="neutralOptions"/></Field><Field label="Neutral base · Dark"><TokenReferenceField compact v-model="contentRelationships.card.contentNeutralBase.dark" mode="dark" :options="neutralOptions"/></Field><Field label="Solid tone offset"><Select :model-value="String(contentRelationships.card.solidToneOffset??0)" @update:model-value="contentRelationships.card.solidToneOffset=offsetValue($event)" :items="cardOffsetOptions"/></Field><Field label="Border tone offset"><Select :model-value="String(contentRelationships.card.borderToneOffset??0)" @update:model-value="contentRelationships.card.borderToneOffset=offsetValue($event)" :items="cardOffsetOptions"/></Field></div></section>
        <section class="tb-extension-card"><SectionHeader title="Popover Polarity" subtitle="Default relates to Panel · inverse keeps its opposite neutral anchor" size="md"/><div class="tb-extension-values"><Text variant="label-md">Default</Text><Field label="Panel contrast"><Select :model-value="String(contentRelationships.popover.panelToneOffset??0)" @update:model-value="contentRelationships.popover.panelToneOffset=offsetValue($event)" :items="popoverOffsetOptions"/></Field><Text>Light resolves lighter; Dark resolves darker.</Text></div><div class="tb-extension-values"><Text variant="label-md">Inverse</Text><Field label="Light anchor"><TokenReferenceField compact v-model="contentRelationships.popover.surfaceAnchors.inverse.light" :options="neutralOptions"/></Field><Field label="Dark anchor"><TokenReferenceField compact v-model="contentRelationships.popover.surfaceAnchors.inverse.dark" mode="dark" :options="neutralOptions"/></Field></div><Text as="div" variant="body-sm" disabled>Polarity default is not interaction state default. Size and polarity are independent axes.</Text></section>
      </template>
      <template v-else>
        <Text as="div" variant="body-sm" disabled>System contains cross-cutting semantics. These are existing contracts, not a new namespace.</Text>
        <section class="tb-extension-card"><SectionHeader title="System" subtitle="Text · Separator · Scrollbar · Highlight · Caret · Accessibility · Elevation color" size="md"/></section>
      </template>
    </template>
 <CodeColorMatrix v-model="moduleSection" v-if="tab==='modules'"/>
 <ThemeExtensions @reveal="reveal" @states="openStates" v-if="tab==='extensions'" v-model="extensionTab" @apply="navigate('scopes/'+$event)"/>

 <details v-if="tab!=='ui'&&tab!=='scopes'&&tab!=='appearance'&&tab!=='materials'" open class="theme-workspace-settings"><summary>Theme options</summary>
 <div class="theme-workspace-toolbar">
  <Field v-if="themeOptions.length>1&&(tab==='composed'||tab==='contracts')" label="Theme"><EnumTokenCell v-model="namespace" :options="themeOptions" label="Theme selector"/></Field>
  <details class="theme-editor-advanced"><summary>Options<span v-if="contrastFailureCount" class="theme-issue-count" :title="contrastFailureCount+' contrast issues'">{{contrastFailureCount}}</span></summary><div class="theme-options-content"><small>Strict AA and AAA adjust generated foregrounds and, when needed, local background tones. Review remaining issues in Validation / Errors.</small><ContrastDiagnostics :namespace="namespace" :active-mode="activeMode" @navigate="navigateFailure"/></div></details>
 </div>
 </details>

 </Section></template>
<script setup lang="ts">
import {useWorkspaceTheme} from '../workspaceTheme';
import {Section,AccordionSection,Button,Field,SegmentedControl,LabeledCheckbox,SectionHeader,Select,Tabs,Text} from '@alma-tokens/ds-vue';

import{computed,ref,nextTick,watch}from 'vue';
import ThemeMappingMatrix from '../components/token-editor/ThemeMappingMatrix.vue';import ContrastDiagnostics from '../components/token-editor/ContrastDiagnostics.vue';import OpacityMatrix from '../components/token-editor/OpacityMatrix.vue';import EnumTokenCell from '../components/token-editor/EnumTokenCell.vue';import WcagStrictControl from '../components/token-editor/WcagStrictControl.vue';import TokenReferenceField from '../components/token-editor/TokenReferenceField.vue';import ComposedMappings from '../components/ComposedMappings.vue';

import {effectRoot} from '../metaEffects';
import {isMetaColor} from '../metaColors';
import DefaultThemeEditor from '../components/token-editor/DefaultThemeEditor.vue';
import ThemeScopes from '../components/token-editor/ThemeScopes.vue';
const scopeEditor=ref<InstanceType<typeof ThemeScopes>>();
import MaterialEditor from '../components/token-editor/MaterialEditor.vue';
import ThemeModeSelect from '../components/token-editor/ThemeModeSelect.vue';
import CodeColorMatrix from '../components/token-editor/CodeColorMatrix.vue';
import ThemeExtensions from '../components/token-editor/ThemeExtensions.vue';
import {useThemeExport} from '../themeExport';
import{useThemeBuilderStore}from '../store';import{APPEARANCE_COMPONENTS}from '../tokenArchitecture';import{ALMA_MODULES_ROOT,ALMA_EXTENDED_ROOT,type ThemeMode}from '../domain';import type{ContrastResult,ContrastKind}from '../contrast';
import {defaultThemeEditors,themeBranches} from '../workspaceNavigation';
const workspaceTheme = useWorkspaceTheme();
defineProps<{workspace?:boolean}>();const store=useThemeBuilderStore(),namespace=ref('default'),tab=ref('appearance'),view=ref<'compare'|'focus'>('focus'),query=ref(''),component=ref('button'),selectedPath=ref(''),selectedFailure=ref<{id:string;mode:ThemeMode}>(),matrix=ref<InstanceType<typeof ThemeMappingMatrix>>(),componentMatrix=ref<InstanceType<typeof ThemeMappingMatrix>>();
const themeExport=useThemeExport();
const activeMode=computed({get:()=>store.previewMode,set:(value:ThemeMode)=>{void workspaceTheme.selectMode(value)}}),themeOptions=computed(()=>[{value:'default',label:`${themeExport.activeGroup.label} / default`},...store.config.products.map(product=>({value:product.slug,label:product.name}))]),componentOptions=APPEARANCE_COMPONENTS.map(component=>({value:component.id,label:component.recipe}));
const tabs=[...defaultThemeEditors,...themeBranches.slice(1).map(({id,label})=>({value:id,label}))];
const extensionTab=ref('roles'),moduleSection=ref('code');
const uiId=ref(''),duplicate=ref(false);
watch(()=>themeExport.uiThemes,items=>{
 if(tab.value==='ui'&&!items.some(item=>item.id===uiId.value))void navigate('ui/'+activeMode.value);
});
const contrastFailureCount=computed(()=>store.contrast.filter(pair=>pair.status==='fail'||pair.status==='unchecked').length);
const activeFailure=computed(()=>selectedFailure.value?store.contrast.find(result=>result.id===selectedFailure.value!.id&&result.mode===selectedFailure.value!.mode):undefined);
async function openStates(id:string){
 tab.value='appearance';namespace.value='default';query.value='';
 await nextTick();matrix.value?.showGradientStates(id);
}
async function reveal(path:string,mode:ThemeMode=activeMode.value){
 if(isMetaColor(path)||path.startsWith(effectRoot)||path.startsWith('gradients/')){
  tab.value='appearance';namespace.value='default';await nextTick();await matrix.value?.reveal(path,mode);
  document.querySelector<HTMLElement>(`[data-workspace-token="${CSS.escape(path)}"] button`)?.focus();
  return;
 }
 selectedPath.value=path;
 if(path.startsWith(ALMA_MODULES_ROOT+'/')||path.startsWith(ALMA_EXTENDED_ROOT+'/')){
  tab.value=path.startsWith(ALMA_MODULES_ROOT+'/')?'modules':'extensions';
  if(tab.value==='modules')moduleSection.value=path.split('/')[3]??'code';
  else extensionTab.value='roles';
  await workspaceTheme.selectMode(mode);query.value='';
  await nextTick();
  const target=document.querySelector(`[data-workspace-token="${CSS.escape(path)}"]`);
  target?.scrollIntoView({block:'center'});
  target?.closest('.extended-role-card')?.querySelector<HTMLInputElement>('input')?.focus();
  return;
 }
 const parts=path.split('/');
 if(path.startsWith('opacity/'))tab.value='opacity';
 else if(parts[2]==='composed'&&!APPEARANCE_COMPONENTS.some(component=>component.id===parts[3]))tab.value='composed';
 else if(['control','primitive','composed'].includes(parts[2])&&APPEARANCE_COMPONENTS.some(component=>component.id===parts[3])){tab.value='contracts';component.value=parts[3]}
 else tab.value='appearance';
 if(themeOptions.value.some(theme=>theme.value===parts[1]))namespace.value=parts[1];
 await workspaceTheme.selectMode(mode);query.value=path;
 await nextTick();
 await (tab.value==='contracts'?componentMatrix.value:matrix.value)?.reveal(path,mode);
}
async function navigateFailure(result:ContrastResult){await reveal(result.foreground,result.mode);selectedFailure.value={id:result.id,mode:result.mode}}
watch(namespace,()=>{selectedPath.value='';selectedFailure.value=undefined});
const options=computed(()=>[...new Set([...store.generated.colorRoles,...store.generated.colors].map(token=>token.name))].map(value=>({value,label:value}))),neutralOptions=computed(()=>options.value.filter(option=>option.value.startsWith('neutral/')));
function offsetValue(value:string){return value==='-1'?-1:value==='1'?1:value==='2'?2:0}
const relationshipDomain=ref('content'),relationshipDomains=[{value:'content',label:'Content'},{value:'system',label:'System'}],contentRelationships=computed(()=>store.config.relationships!.content),cardOffsetOptions=[-1,0,1].map(value=>({value:String(value),label:value>0?`+${value} tone`:`${value} tone`})),popoverOffsetOptions=[0,1,2].map(value=>({value:String(value),label:value===0?'Same as Panel':`${value} tones`}));
watch(()=>[contentRelationships.value.card.solidToneOffset,contentRelationships.value.card.borderToneOffset]as const,([solid,border])=>{store.config.platform.cardContrast=solid;store.config.platform.cardBorderContrast=border},{immediate:true});
const contrastTokens=computed(()=>store.generated.canonicalTheme.map(token=>({value:token.exportId??token.id,label:token.exportId??token.id}))),contrastKinds=computed<Array<{value:ContrastKind;label:string}>>(()=>[{value:'text',label:`Text · ${store.contrastLevel==='AAA'?7:4.5}:1`},{value:'largeText',label:`Large text · ${store.contrastLevel==='AAA'?4.5:3}:1`},{value:'nonText',label:'Required graphical indicator · 3:1'}]);
function addContrastPair(){store.config.themes.contrast??={pairs:[],backdrops:{}};store.config.themes.contrast.pairs.push({id:`contrast-${Date.now()}`,foreground:'',background:'',kind:'text'})}function removeContrastPair(id:string){if(store.config.themes.contrast)store.config.themes.contrast.pairs=store.config.themes.contrast.pairs.filter(pair=>pair.id!==id)}
async function navigate(id:string):Promise<void>{
 if(id.startsWith('ui/')||id.startsWith('duplicate/')){
  const [action,key]=id.split('/');
  const theme=themeExport.uiThemes.find(item=>item.id===key);
  if(!theme)return navigate('ui/'+activeMode.value);
  if(action==='ui'&&(key==='light'||key==='dark')){
   await workspaceTheme.selectMode(key);
   const returning=tab.value!=='appearance';
   tab.value='appearance';namespace.value='default';view.value='focus';
   if(returning){await nextTick();selectedPath.value=matrix.value?.ownerPath??'';}
   return;
  }
  uiId.value=key;duplicate.value=action==='duplicate';
  tab.value='ui';query.value='';selectedPath.value='';
  return;
 }
 if(id.startsWith('scopes/')){tab.value='scopes';await nextTick();scopeEditor.value?.open(id.slice(7));return}
 if(id.startsWith('alma-frost/')){store.previewAppearance=`alma-frost-${store.previewMode}`;id=id.slice('alma-frost/'.length);}
 else if(id.startsWith('alma/')){store.previewAppearance=store.previewMode;id=id.slice('alma/'.length);}
 if(id==='key-colors'||id==='brand-gradients'||id==='effects'){
  await reveal(id==='effects'?effectRoot:id==='key-colors'?'theme/default/meta/color/':'gradients/');
 }else if(id==='states'){
  tab.value='appearance';namespace.value='default';view.value='focus';query.value='';selectedPath.value='';
  await nextTick();
  await matrix.value?.showGlobalSettings();
 }else if(id==='code-colors'||id==='nested-themes'){
  if(id==='code-colors')return navigate('modules');
  tab.value='extensions';extensionTab.value='themes';query.value='';selectedPath.value='';
 }else if(tabs.some(tab=>tab.value===id)){
  tab.value=id;query.value='';selectedPath.value='';
  if(id==='extensions')extensionTab.value='roles';
  if(id==='modules')moduleSection.value='code';
  if(id==='appearance'){await nextTick();matrix.value?.showArchetypes();}
 }
}
const selection=computed(()=>{
 if(tab.value==='ui')return 'ui/'+uiId.value;
 if(tab.value!=='appearance')return tab.value;
 if(selectedPath.value.startsWith('theme/default/meta/color'))return 'key-colors';
 if(selectedPath.value.startsWith('theme/default/meta/effects'))return 'effects';
 if(selectedPath.value.startsWith('theme/default/meta/gradient'))return 'brand-gradients';
 return tab.value;
});
const preview=computed(()=>({
 extensionId:tab.value==='extensions'?extensionTab.value:undefined,
 path:selectedPath.value||(tab.value==='appearance'&&matrix.value?.ownerPath)||
  (tab.value==='modules'?ALMA_MODULES_ROOT:tab.value==='extensions'?ALMA_EXTENDED_ROOT:`theme/${namespace.value}`),
 entity:tab.value==='extensions'?(extensionTab.value==='themes'?'scopes':'extended-roles'):tab.value,
 label:tab.value,
}));
defineExpose({preview,navigation:themeBranches,selection,navigate,reveal});
</script>

<style scoped lang="scss">
@use "../../../../../../packages/tokens/scss/prefix" as *;

@use '../../../../../../packages/tokens/scss/foundation/metrics/spacing.scss' as *;

.theme-global-options{display:flex;flex-wrap:wrap;align-items:center;justify-content:flex-end;gap:$spacing-5;}
.theme-global-options>.#{$prefix}-segmented-control{width:auto;}
.theme-workspace-toolbar{display:flex;flex-wrap:wrap;align-items:center;gap:$spacing-5;min-width:0;}
.theme-workspace-toolbar>.#{$prefix}-segmented-control{width:auto;min-width:160px;}
.theme-workspace-toolbar>.#{$prefix}-select{width:150px;}
.theme-editor-advanced{font-size:11px;color:var(--workspace-muted);max-width:260px;}
.theme-editor-advanced>summary{cursor:pointer;padding-block:$spacing-4;display:flex;gap:$spacing-4;align-items:center;}
.theme-options-content{display:grid;gap:$spacing-5;padding-block:$spacing-5;}
.theme-issue-count{font-variant-numeric:tabular-nums;color:var(--workspace-muted);font-size:10px;}
.theme-editor-advanced>small{display:block;line-height:1.5;}
.theme-contrast-review{font-size:11px;color:var(--workspace-muted);}
.theme-contrast-review>summary{cursor:pointer;width:fit-content;}
.theme-workspace-toolbar{margin-block-end:0;}
</style>
