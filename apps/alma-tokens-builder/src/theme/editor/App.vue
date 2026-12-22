<template>
  <AppShell class="tb workspace-app" :class="{'is-preview-focused':previewFocused}">
    <template #header><WorkspaceHeader @home="selectStep('platform')">
      <WorkspaceSearchButton @search="searchOpen=true"/>
      <IconButton size="sm" intent="action" treatment="transparent" label="Undo" :disabled="!store.history.length" @click="store.undo"><UndoIcon/></IconButton>
      <IconButton size="sm" intent="action" treatment="transparent" label="Redo" :disabled="!store.future.length" @click="store.redo"><RedoIcon/></IconButton>
      <IconButton size="sm" intent="action" treatment="transparent" label="Open settings" @click="store.openSettings()"><SettingsIcon/></IconButton>
    </WorkspaceHeader></template>
    <WorkspaceSidebar :inert="previewFocused||undefined" :items="sidebarItems" :active="store.step" :selection="editor?.selection" :contexts="contextItems" :collapsed="compactNavigation" @search="searchOpen=true" @select="selectStep" @context="selectSidebarContext" @update:collapsed="setNavigationCollapsed"/>
    <EditorPage :inert="previewFocused||undefined" ref="page" :hide-header="store.step==='preview'" :title="activeStep.label" :trail="themeTrail" :context="store.step==='validation'?'Errors':undefined" @home="selectStep('platform')">
      <template #toolbar><EditorToolbar :label="activeStep.label+' workspace controls'">
        <Select v-if="store.step==='themes'&&themeBranch==='appearance'&&!editor?.selection?.startsWith('ui/')" :model-value="editor?.selection??'appearance'" :items="defaultThemeEditors" label="Default token editor" @update:model-value="selectContext($event)"/>
        <IconButton v-if="compactNavigation&&store.step==='themes'&&themeBranch==='appearance'" size="sm" intent="neutral"
          treatment="transparent" label="Duplicate current theme" @click="selectContext('duplicate/'+activeUiTheme)"><CopyIcon/></IconButton>
        <template v-if="store.step==='validation'">
          <ValidationAutoFix/>
          <Button intent="action" treatment="transparent" size="sm" @click="diagnosticsOpen=true">Diagnostics · {{diagnostics.length}}</Button>
        </template>
        <Button v-if="hasPreview&&!panelOpen" size="sm" intent="action" treatment="transparent" @click="panelOpen=true">{{store.step==='typography'?'Setup':'Preview'}}</Button>
        <IconButton class="workspace-nav-arrow" size="sm" intent="action" treatment="transparent" label="Previous page" :disabled="historyIndex===0" @click="navigateHistory(-1)"><span v-if="store.step==='themes'" class="workspace-navigation-asset theme-back" aria-hidden="true"/><img v-else :src="backIcon" alt="" class="workspace-navigation-asset"/></IconButton>
        <IconButton class="workspace-nav-arrow" size="sm" intent="action" treatment="transparent" label="Next page" :disabled="historyIndex>=navigationHistory.length-1" @click="navigateHistory(1)"><span v-if="store.step==='themes'" class="workspace-navigation-asset theme-forward" aria-hidden="true"/><img v-else :src="forwardIcon" alt="" class="workspace-navigation-asset"/></IconButton>
      </EditorToolbar></template>
      <template #navigation><nav v-if="store.step!=='themes'&&store.step!=='typography'&&store.step!=='colors'&&store.step!=='icons'&&contextItems.length>1" class="editor-navigation" :aria-label="activeStep.label+' sections'"><Tabs :model-value="editor?.selection??''" :items="contextItems.map(item=>({value:item.id,label:item.label}))" :label="activeStep.label+' sections'" @update:model-value="selectContext(String($event))" list-only/></nav></template>
      <KeepAlive>
        <component :is="activeView" ref="editor" v-bind="store.step==='validation' ? {onInspect:inspectContrast}
          : store.step==='preview' ? {onNavigated:recordNavigation,showParameters:kitDetail&&!panelOpen,onOpenParameters:()=>panelOpen=true}
          : {workspace:true}"/>
      </KeepAlive>
    </EditorPage>
    <ResizablePreviewPanel v-if="panelOpen&&hasPreview" v-model:width="previewWidth" v-model:focused="previewFocused" :max-width="720" :label="previewTitle" :appearance="store.step==='colors'||(store.step==='themes'&&!!appearancePreviewOwner(editor?.preview))" :setup="store.step==='typography'" @close="panelOpen=false" v-slot="{pane}"><ContextualPreview :section="store.step" :selection="editor?.preview" :context="contextLabel" :pane="pane" @select-color="editor?.reveal?.($event)"/></ResizablePreviewPanel>
    <template #overlays>
      <WorkspaceDialog v-if="searchOpen" title="Go to token or editor" @close="searchOpen=false"><WorkspaceCommandPalette v-model="searchQuery" :entries="commandEntries" :total="commandEntries.length" @activate="activateCommand"/></WorkspaceDialog>
      <WorkspaceDialog v-if="diagnosticsOpen" title="Diagnostics" @close="diagnosticsOpen=false"><DiagnosticsCenter :items="diagnostics" :contrast="store.contrast" :can-navigate="item=>!!item.path" @navigate="openDiagnostic"/></WorkspaceDialog>
      <SettingsMenu v-model:follow-preview="followPreview" :model-value="!!store.settingsSection" @update:model-value="store.settingsSection=undefined" @export="selectStep('export')" v-model:preview-open="previewOpen"/>
    </template>
  </AppShell>
</template>
<script setup lang="ts">
import {provide as provideScopeNavigation} from 'vue';
import {computed,nextTick,onMounted,onUnmounted,ref,watch} from 'vue';
import {useTheme,Button,CopyIcon,IconButton,Tabs,Select,SettingsIcon,UndoIcon,RedoIcon} from '@alma-tokens/ds-vue';
import {useThemeBuilderStore} from './store';
import {useThemeExport} from './themeExport';
import {ALMA_MODULES_ROOT,activeCodeRoles,type StepId} from './domain';
import {useTokenAuthoring} from './useTokenAuthoring';
import {contractCssName} from './dtcg/css';
import type {BreadcrumbMenu,WorkspaceEditor} from './components/workspace/types';
import {loadWorkspaceLayout,workspaceSearch,themeBranches,defaultThemeEditors,WORKSPACE_LAYOUT_STORAGE_KEY,type SearchDestination} from './workspaceNavigation';
import {diagnosticInventory,type WorkspaceDiagnostic} from './workspaceDiagnostics';
import PlatformView from './views/PlatformView.vue';
import FoundationsView from './views/FoundationsView.vue';
import TypographyView from './views/TypographyView.vue';
import ColorsView from './views/ColorsView.vue';
import ThemesView from './views/ThemesView.vue';
import ValidationView from './views/ValidationView.vue';
import ShieldCheckedIcon from 'alma-icons/vue/icons/ShieldCheckedOutline400';
import GeometryView from './views/ComponentsView.vue';
import SettingsView from './views/SettingsView.vue';
import ExportView from './views/ExportView.vue';
import PreviewView from './views/PreviewView.vue';
import AppShell from './components/workspace/AppShell.vue';
import WorkspaceHeader from './components/workspace/WorkspaceHeader.vue';
import WorkspaceSearchButton from './components/workspace/WorkspaceSearchButton.vue';
import BookEmptyIcon from 'alma-icons/vue/icons/BookEmptyOutline400';
import ComponentIcon from 'alma-icons/vue/icons/ComponentOutline400';
import TextIcon from 'alma-icons/vue/icons/TextOutline400';
import PaletteIcon from 'alma-icons/vue/icons/PaletteOutline400';
import ColorPaletteIcon from 'alma-icons/vue/icons/ColorPaletteOutline400';
import VariableIcon from 'alma-icons/vue/icons/VariableOutline400';
import IconLibrary from 'alma-icons/vue/icons/IconOutline400';
import LayoutIcon from 'alma-icons/vue/icons/LayoutOutline400';
import DownloadIcon from 'alma-icons/vue/icons/DownloadOutline400';
import backIcon from '../../assets/navigation/workspaceBack.svg';
import forwardIcon from '../../assets/navigation/workspaceForward.svg';
import {appearancePath,APPEARANCE_OWNERS} from './tokenArchitecture';
import {appearancePreviewOwner} from './workbench/appearancePalette';
import {catalogEntries} from './workbench/catalog/entries';
import {iconCount} from './icons/iconColumns';
import AssetsView from './views/AssetsView.vue';
import AssetsIcon from 'alma-icons/vue/icons/ImageThumbnailOutline400';
import IconsView from './views/IconsView.vue';
import {EXPORT_FORMAT_OPTIONS} from './exportWorkspace';
import WorkspaceSidebar from './components/workspace/WorkspaceSidebar.vue';
import EditorPage from './components/workspace/EditorPage.vue';
import EditorToolbar from './components/workspace/EditorToolbar.vue';
import ResizablePreviewPanel from './components/workspace/ResizablePreviewPanel.vue';
import ContextualPreview from './components/workspace/ContextualPreview.vue';
import ValidationAutoFix from './components/workspace/ValidationAutoFix.vue';
import WorkspaceDialog from './components/workspace/WorkspaceDialog.vue';
import WorkspaceCommandPalette from './components/workspace/WorkspaceCommandPalette.vue';
import DiagnosticsCenter from './components/workspace/DiagnosticsCenter.vue';
import SettingsMenu from './SettingsMenu.vue';
const store=useThemeBuilderStore(),layout=loadWorkspaceLayout(),sidebarCollapsed=ref(layout.collapsed),previewOpen=ref(layout.preview),previewWidth=ref(layout.width),previewFocused=ref(false),viewport=ref(window.innerWidth),editor=ref<WorkspaceEditor>(),page=ref<{content?:HTMLElement}>(),searchOpen=ref(false),diagnosticsOpen=ref(false),searchQuery=ref('');
// Follow the selected appearance in one direction only. A pinned shell
// preference must never change the document, its preview or the undo stack.
const {setThemeMode}=useTheme();
const followPreview=ref(true);
const followKey='alma.workspace.followPreview';
try { followPreview.value=localStorage.getItem(followKey)!=='false'; } catch { /* Session only. */ }
watch(followPreview,value=>{
  try { localStorage.setItem(followKey,String(value)); } catch { /* Session only. */ }
});
watch([followPreview,()=>store.previewMode],([follow,mode])=>{
  if(follow)setThemeMode(mode);
},{immediate:true});
const codeCatalog=useTokenAuthoring();
const codeColors=computed(()=>{
 return activeCodeRoles(store.config.themes.modules.code).flatMap(role=>{
  const path=`${ALMA_MODULES_ROOT}/${role.id}`,value=codeCatalog.resolved(path,store.previewMode);
  return typeof value==='string'?[[contractCssName(path,'color',store.config),value] as const]:[];
 });
});
// Apply the authored code palette at the same scope as the workspace theme, including dialogs.
watch(codeColors,(colors,_,onCleanup)=>{
 const style=document.documentElement.style;
 const previous=colors.map(([name])=>({name,value:style.getPropertyValue(name),priority:style.getPropertyPriority(name)}));
 for(const [name,value] of colors)style.setProperty(name,value);
 onCleanup(()=>{for(const {name,value,priority} of previous){if(value)style.setProperty(name,value,priority);else style.removeProperty(name);}});
},{immediate:true});
const steps=[{id:'preview' as const,label:'Editor',icon:LayoutIcon},{id:'icons' as const,label:'Icons',icon:IconLibrary},{id:'assets' as const,label:'Assets',icon:AssetsIcon},{id:'platform' as const,label:'Platform',icon:BookEmptyIcon},{id:'foundations' as const,label:'Foundations',icon:ComponentIcon},{id:'typography' as const,label:'Typography',icon:TextIcon},{id:'colors' as const,label:'Colors',icon:PaletteIcon},{id:'themes' as const,label:'Themes',icon:ColorPaletteIcon},{id:'validation' as const,label:'Validation',icon:ShieldCheckedIcon},{id:'geometry' as const,label:'Geometry',icon:VariableIcon},{id:'settings' as const,label:'Config',icon:VariableIcon},{id:'export' as const,label:'Export',icon:DownloadIcon}];
const sidebarItems=computed(()=>{
  const counts:Record<StepId,number|typeof store.validationCounts>={platform:3,foundations:store.generated.foundations.length,typography:store.generated.typography.length,colors:store.config.colors.sources.length,themes:APPEARANCE_OWNERS.length,validation:store.validationCounts,geometry:store.generated.components.length,icons:editor.value?.itemCount??iconCount,assets:Object.keys(store.config.assets??{}).length,preview:catalogEntries.length,settings:1,export:EXPORT_FORMAT_OPTIONS.length};
  return steps.map(step=>({...step,count:counts[step.id]}));
});
const views={platform:PlatformView,foundations:FoundationsView,typography:TypographyView,colors:ColorsView,themes:ThemesView,validation:ValidationView,geometry:GeometryView,icons:IconsView,assets:AssetsView,preview:PreviewView,settings:SettingsView,export:ExportView};
// Leave room for the canvas library without changing other workspaces' preferences.
const canvasNavigationCollapsed = ref(true);
function setNavigationCollapsed(value: boolean) {
  if (store.step === 'preview') canvasNavigationCollapsed.value = value;
  else sidebarCollapsed.value = value;
}
const activeView=computed(()=>views[store.step]),activeStep=computed(()=>steps.find(step=>step.id===store.step)!),compactNavigation=computed(()=>viewport.value<980||(store.step==='preview'?canvasNavigationCollapsed.value:sidebarCollapsed.value)),contextItems=computed(()=>editor.value?.navigation??[]),contextLabel=computed(()=>contextItems.value.find(item=>item.id===editor.value?.selection)?.label??'');
const themeExport=useThemeExport();
const themeBranch=computed(()=>themeBranches.find(item=>item.id===editor.value?.selection)?.id??'appearance');
const activeUiTheme=computed(()=>editor.value?.selection?.startsWith('ui/')?editor.value.selection.slice(3):store.previewMode);
const themeTrail=computed<BreadcrumbMenu[]|undefined>(()=>store.step==='themes'?[
  {
    label:'Theme',value:themeExport.activeGroup.id,
    items:themeExport.groups.map(({id,label})=>({value:id,label})),
    select(id){themeExport.selectGroup(id);recordNavigation();},
  },
  {
    label:'Theme section',value:themeBranch.value,
    items:themeBranches.map(({id,label})=>({value:id,label:label[0].toUpperCase()+label.slice(1)})),
    select(id){if(id!==themeBranch.value)void selectContext(id);},
  },
  ...(themeBranch.value==='appearance'?[{
    label:'UI theme',value:activeUiTheme.value,
    items:themeExport.uiThemes.map(({id,name})=>({value:id,label:name})),
    select(id:string){void selectContext('ui/'+id);},
  }]:[]),
]:undefined);
const kitDetail = computed(() => store.step === 'preview' && !!editor.value?.preview?.entity);
// Below the docked layout breakpoint, parameters cover the workbench. Open them on demand.
const compactParameters = ref(false);
const overlay = computed(() => (kitDetail.value && viewport.value < 1180) || (store.step==='themes' && viewport.value < 980));
const panelOpen = computed({
  get: () => overlay.value ? compactParameters.value : previewOpen.value,
  set: (open: boolean) => {
    if (overlay.value) compactParameters.value = open;
    else previewOpen.value = open;
  },
});
watch(overlay, () => { compactParameters.value = false; });
const hasPreview=computed(()=>kitDetail.value || store.step!=='settings'&&store.step!=='assets'&&!(store.step==='themes'&&['materials','scopes','ui'].includes(editor.value?.preview?.entity??''))&&store.step!=='validation'&&store.step!=='icons'&&store.step!=='preview');
const previewTitle=computed(()=>store.step==='colors'?'Color scales':kitDetail.value?'Component preview':store.step==='themes'&&editor.value?.preview?.entity==='extended-roles'?'Token preview':store.step==='themes'&&editor.value?.preview?.entity==='modules'&&store.config.themes.modules.code.enabled?'Code preview':'Application preview');
function navigationEntry(){
  return {section:store.step,context:editor.value?.selection,appearance:store.step==='themes'?store.previewAppearance:undefined,theme:store.step==='themes'?themeExport.activeGroup.id:undefined};
}
const navigationHistory=ref([navigationEntry()]);
const historyIndex=ref(0);
function recordNavigation(){
  const entry=navigationEntry();
  const current=navigationHistory.value[historyIndex.value];
  if(current?.section===entry.section&&current.context===entry.context&&current.theme===entry.theme&&current.appearance===entry.appearance)return;
  navigationHistory.value=[...navigationHistory.value.slice(0,historyIndex.value+1),entry];
  historyIndex.value=navigationHistory.value.length-1;
}
async function navigateHistory(direction:number){
  const index=historyIndex.value+direction,entry=navigationHistory.value[index];
  if(!entry)return;
  historyIndex.value=index;await selectStep(entry.section,false);
  if(entry.appearance&&store.config.axes?.appearance[entry.appearance])store.previewAppearance=entry.appearance;
  else if(entry.theme)themeExport.selectGroup(entry.theme);
  if(entry.context)await selectContext(entry.context,false);
}
provideScopeNavigation('openThemeScope',async(id:string)=>{await selectStep('themes',false);await selectContext('scopes/'+id)});
async function selectSidebarContext(section:string,id:string){await selectStep(section,false);await selectContext(id);}
const searchResults=computed(()=>searchOpen.value&&searchQuery.value.trim()?workspaceSearch(store.generated,store.config,searchQuery.value):{items:[],total:0});
import {sections} from './projectInteraction';
const commandEntries=computed(()=>[...sections.filter(label=>('settings project '+label).toLowerCase().includes(searchQuery.value.toLowerCase())).map(label=>({key:'project:'+label,label,detail:'Settings · '+(label==='Editor'?'Preferences':'Project')})),...steps.filter(step=>step.label.toLowerCase().includes(searchQuery.value.toLowerCase())).map(step=>({key:'section:'+step.id,label:step.label,detail:step.id==='preview'?'UI Kit · Product DS':'Editor'})),...searchResults.value.items.map((item,i)=>({key:'token:'+i,label:item.label,detail:item.detail}))]);
const externalDiagnostics=ref<WorkspaceDiagnostic[]>([]),diagnostics=computed(()=>diagnosticInventory(store.issues,store.contrast,[],externalDiagnostics.value));
async function selectStep(id:string,record=true){if(id==='projectSettings'){store.openSettings();return;}if(!steps.some(step=>step.id===id))return;previewFocused.value=false;store.step=id as StepId;await nextTick();if(page.value?.content)page.value.content.scrollTop=0;if(record)recordNavigation();}
async function selectContext(id:string,record=true){await editor.value?.navigate?.(id);await nextTick();if(page.value?.content)page.value.content.scrollTop=0;if(record)recordNavigation();}
async function inspectContrast(appearance:string,path:string){
 store.previewAppearance=appearance;
 await selectStep('themes',false);
 if(store.generated.canonicalTheme.some(token=>appearancePath(token)===path)){
  await editor.value?.reveal?.(path,store.previewMode);
 }else await selectContext('relationships',false);
 recordNavigation();
 page.value?.content?.focus({preventScroll:true});
}
async function openDestination(entry:SearchDestination){searchOpen.value=false;diagnosticsOpen.value=false;await selectStep(entry.section,false);if(entry.contextId)await selectContext(entry.contextId,false);if(entry.id)await editor.value?.reveal?.(entry.id);await nextTick();recordNavigation();}
function activateCommand(key:string){const section=sections.find(s=>'project:'+s===key);if(section){searchOpen.value=false;store.openSettings(section);return;}if(key.startsWith('section:'))void selectStep(key.slice(8));else{const entry=searchResults.value.items[Number(key.slice(6))];if(entry)void openDestination(entry);}searchOpen.value=false;}
function openDiagnostic(item:WorkspaceDiagnostic){const entry=workspaceSearch(store.generated,store.config,item.path,200).items.find(entry=>entry.id===item.path);if(entry)void openDestination(entry);}
function tokenNavigation(event:Event){const detail=(event as CustomEvent<{path:string}>).detail;if(detail?.path){const entry=workspaceSearch(store.generated,store.config,detail.path,200).items.find(entry=>entry.id===detail.path);if(entry)void openDestination(entry);}}
function externalDiagnostic(event:Event){const detail=(event as CustomEvent<WorkspaceDiagnostic&{clear?:boolean}>).detail;if(!detail?.id)return;externalDiagnostics.value=externalDiagnostics.value.filter(item=>item.id!==detail.id);if(!detail.clear)externalDiagnostics.value.push(detail);}
function keys(event:KeyboardEvent){if(store.settingsSection)return;if(event.key==='Escape'){searchOpen.value=false;diagnosticsOpen.value=false;previewFocused.value=false;}if((event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==='k'){event.preventDefault();searchOpen.value=!searchOpen.value;}if(!(event.target as HTMLElement)?.closest('input,textarea,select,[contenteditable="true"]')&&(event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==='z'){event.preventDefault();event.shiftKey?store.redo():store.undo();}}
function resize(){viewport.value=window.innerWidth;}
watch(panelOpen,open=>{if(!open)previewFocused.value=false;});
watch([sidebarCollapsed,previewOpen,previewWidth],()=>{try{localStorage.setItem(WORKSPACE_LAYOUT_STORAGE_KEY,JSON.stringify({collapsed:sidebarCollapsed.value,preview:previewOpen.value,width:previewWidth.value}));}catch{}});
watch(()=>store.step,value=>{try{localStorage.setItem('alma.workspace.section.v2',value);}catch{}});
onMounted(async () => {
  window.addEventListener('alma:diagnostic', externalDiagnostic);
  window.addEventListener('alma:token-navigate', tokenNavigation);
  window.addEventListener('keydown', keys);
  window.addEventListener('resize', resize);
  let saved: string | null = null;
  try { saved = localStorage.getItem('alma.workspace.section.v2'); } catch { /* Storage is optional. */ }
  store.step = saved === 'components' ? 'preview' : steps.find(step => step.id === saved)?.id ?? 'themes';

  await nextTick();
  if (saved === 'components') await selectContext('kit', false);
  navigationHistory.value = [navigationEntry()];
  historyIndex.value = 0;
});
onUnmounted(()=>{window.removeEventListener('alma:diagnostic',externalDiagnostic);window.removeEventListener('alma:token-navigate',tokenNavigation);window.removeEventListener('keydown',keys);window.removeEventListener('resize',resize);});
</script>

<style>
@media (prefers-reduced-motion: reduce) {
  [style*="--alma-gradient-idle-target"] { animation:none !important; transition:none !important; }
}
</style>
