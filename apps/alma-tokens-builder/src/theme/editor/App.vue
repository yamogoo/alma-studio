<template>
  <AppShell class="tb workspace-app" :class="{'is-preview-focused':previewFocused}">
    <template #header><WorkspaceHeader @home="selectStep('platform')">
      <WorkspaceSearchButton @search="searchOpen=true"/>
      <IconButton size="sm" intent="action" treatment="transparent" label="Undo" :disabled="!store.history.length" @click="store.undo"><UndoIcon/></IconButton>
      <IconButton size="sm" intent="action" treatment="transparent" label="Redo" :disabled="!store.future.length" @click="store.redo"><RedoIcon/></IconButton>
      <IconButton size="sm" intent="action" treatment="transparent" label="Open settings" @click="settingsOpen=true"><SettingsIcon/></IconButton>
    </WorkspaceHeader></template>
    <WorkspaceSidebar :inert="previewFocused||undefined" :items="sidebarItems" :active="store.step" :selection="editor?.selection" :contexts="contextItems" :collapsed="compactNavigation" @search="searchOpen=true" @select="selectStep" @context="selectSidebarContext" @update:collapsed="sidebarCollapsed=$event"/>
    <EditorPage :inert="previewFocused||undefined" ref="page" :title="activeStep.label" :context="store.step==='themes'?`Alma / ${themeBranch==='extensions'?'extends':'default'}`:undefined" @home="selectStep('platform')">
      <template #toolbar><EditorToolbar :label="activeStep.label+' workspace controls'">
        <Select v-if="store.step==='themes'&&compactNavigation" class="workspace-theme-section-select" :model-value="themeBranch" :items="themeBranches.map(item=>({value:item.id,label:`Alma / ${item.label}`}))" label="Theme section" @update:model-value="selectContext($event)"/>
        <Select v-if="store.step==='themes'&&themeBranch==='appearance'" :model-value="editor?.selection??'appearance'" :items="defaultThemeEditors" label="Default token editor" @update:model-value="selectContext($event)"/>
        <Button v-if="!previewOpen" size="sm" intent="action" treatment="transparent" @click="previewOpen=true">{{store.step==='typography'?'Setup':store.step==='components'?'Code':'Preview'}}</Button>
        <IconButton class="workspace-nav-arrow" size="sm" intent="action" treatment="transparent" label="Previous page" :disabled="historyIndex===0" @click="navigateHistory(-1)"><img :src="backIcon" alt="" class="workspace-navigation-asset"/></IconButton>
        <IconButton class="workspace-nav-arrow" size="sm" intent="action" treatment="transparent" label="Next page" :disabled="historyIndex>=navigationHistory.length-1" @click="navigateHistory(1)"><img :src="forwardIcon" alt="" class="workspace-navigation-asset"/></IconButton>
      </EditorToolbar></template>
      <template #navigation><nav v-if="store.step!=='themes'&&store.step!=='typography'&&contextItems.length>1" class="editor-navigation" :aria-label="activeStep.label+' sections'"><Tabs :model-value="editor?.selection??''" :items="contextItems.map(item=>({value:item.id,label:item.label}))" :label="activeStep.label+' sections'" @update:model-value="selectContext(String($event))" list-only/></nav></template>
      <KeepAlive><component :is="activeView" ref="editor" v-bind="store.step==='components'?{workspace:true,catalogVisible:compactNavigation}:{workspace:true}"/></KeepAlive>
    </EditorPage>
    <ResizablePreviewPanel v-if="previewOpen" v-model:width="previewWidth" v-model:focused="previewFocused" :max-width="720" :label="previewTitle" :appearance="store.step==='themes'&&!!appearancePreviewOwner(editor?.preview)" :setup="store.step==='typography'" @close="previewOpen=false" v-slot="{pane}"><ContextualPreview :section="store.step" :selection="editor?.preview" :context="contextLabel" :pane="pane"/></ResizablePreviewPanel>
    <template #status><StatusBar :message="store.validating?'Checking token relationships…':store.message"><Button intent="action" treatment="transparent" size="sm" @click="diagnosticsOpen=true">Diagnostics · {{diagnostics.length}}</Button></StatusBar></template>
    <template #overlays>
      <WorkspaceDialog v-if="searchOpen" title="Go to token or editor" @close="searchOpen=false"><WorkspaceCommandPalette v-model="searchQuery" :entries="commandEntries" :total="commandEntries.length" @activate="activateCommand"/></WorkspaceDialog>
      <WorkspaceDialog v-if="diagnosticsOpen" title="Diagnostics" @close="diagnosticsOpen=false"><DiagnosticsCenter :items="diagnostics" :contrast="store.contrast" :can-navigate="item=>!!item.path" @navigate="openDiagnostic"/></WorkspaceDialog>
      <SettingsMenu v-model="settingsOpen" v-model:preview-open="previewOpen"/>
    </template>
  </AppShell>
</template>
<script setup lang="ts">
import {computed,nextTick,onMounted,onUnmounted,ref,watch} from 'vue';
import {Button,IconButton,Tabs,Select,SettingsIcon,UndoIcon,RedoIcon,PaletteIcon,TextIcon,VariableIcon,ComponentIcon,DownloadIcon,BookEmpty,ColorPaletteIcon,BringForwardIcon,useTheme} from '@alma-tokens/ds-vue';
import {useThemeBuilderStore} from './store';
import {ALMA_EXTENDED_ROOT,almaCodeRoleSchema,type StepId} from './domain';
import {useTokenAuthoring} from './use-token-authoring';
import {contractCssName} from './dtcg/css';
import type {WorkspaceEditor} from './components/workspace/types';
import {loadWorkspaceLayout,workspaceSearch,themeBranches,defaultThemeEditors,WORKSPACE_LAYOUT_STORAGE_KEY,type SearchDestination} from './workspace-navigation';
import {diagnosticInventory,type WorkspaceDiagnostic} from './workspace-diagnostics';
import PlatformView from './views/PlatformView.vue';
import FoundationsView from './views/FoundationsView.vue';
import TypographyView from './views/TypographyView.vue';
import ColorsView from './views/ColorsView.vue';
import ThemesView from './views/ThemesView.vue';
import GeometryView from './views/ComponentsView.vue';
import ComponentWorkbenchView from './views/ComponentWorkbenchView.vue';
import ExportView from './views/ExportView.vue';
import AppShell from './components/workspace/AppShell.vue';
import WorkspaceHeader from './components/workspace/WorkspaceHeader.vue';
import WorkspaceSearchButton from './components/workspace/WorkspaceSearchButton.vue';
import iconLibrary from '../../assets/navigation/iconLibrary.svg';
import backIcon from '../../assets/navigation/workspaceBack.svg';
import forwardIcon from '../../assets/navigation/workspaceForward.svg';
import {THEME_ARCHETYPES} from './token-architecture';
import {appearancePreviewOwner} from './workbench/appearance-palette';
import {catalogEntries} from './workbench/catalog/entries';
import {WORKBENCH_GLYPHS} from './workbench/icons';
import {EXPORT_FORMATS} from './export-workspace';
import WorkspaceSidebar from './components/workspace/WorkspaceSidebar.vue';
import EditorPage from './components/workspace/EditorPage.vue';
import EditorToolbar from './components/workspace/EditorToolbar.vue';
import ResizablePreviewPanel from './components/workspace/ResizablePreviewPanel.vue';
import ContextualPreview from './components/workspace/ContextualPreview.vue';
import StatusBar from './components/workspace/StatusBar.vue';
import WorkspaceDialog from './components/workspace/WorkspaceDialog.vue';
import WorkspaceCommandPalette from './components/workspace/WorkspaceCommandPalette.vue';
import DiagnosticsCenter from './components/workspace/DiagnosticsCenter.vue';
import SettingsMenu from './SettingsMenu.vue';
const store=useThemeBuilderStore(),layout=loadWorkspaceLayout(),sidebarCollapsed=ref(layout.collapsed),previewOpen=ref(layout.preview),previewWidth=ref(layout.width),previewFocused=ref(false),viewport=ref(window.innerWidth),editor=ref<WorkspaceEditor>(),page=ref<{content?:HTMLElement}>(),settingsOpen=ref(false),searchOpen=ref(false),diagnosticsOpen=ref(false),searchQuery=ref('');
const codeCatalog=useTokenAuthoring();
const codeColors=computed(()=>{
 if(!store.config.themes.extended.code.enabled)return [];
 return almaCodeRoleSchema.flatMap(role=>{
  const path=`${ALMA_EXTENDED_ROOT}/${role.id}`,value=codeCatalog.resolved(path,store.previewMode);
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
const {resolvedTheme,setThemeMode}=useTheme();
let restoringAppearance=true;
store.previewMode=resolvedTheme.value;
watch(resolvedTheme,mode=>{if(store.previewMode!==mode)store.previewMode=mode;});
watch(()=>store.previewMode,mode=>{if(!restoringAppearance&&resolvedTheme.value!==mode)setThemeMode(mode);});
const steps=[{id:'platform' as const,label:'Platform',icon:BookEmpty},{id:'foundations' as const,label:'Foundations',icon:ComponentIcon},{id:'typography' as const,label:'Typography',icon:TextIcon},{id:'colors' as const,label:'Colors',icon:PaletteIcon},{id:'themes' as const,label:'Themes',icon:ColorPaletteIcon},{id:'geometry' as const,label:'Geometry',icon:VariableIcon},{id:'components' as const,label:'Components',icon:ComponentIcon},{id:'export' as const,label:'Export',icon:DownloadIcon}];
const sidebarItems=computed(()=>steps.flatMap(step=>{
  const counts:Record<StepId,number>={platform:3,foundations:store.generated.foundations.length,typography:store.generated.typography.length,colors:store.config.colors.sources.length,themes:THEME_ARCHETYPES.length+1,geometry:store.generated.components.length,components:catalogEntries.length,export:EXPORT_FORMATS.length+2};
  const item={...step,count:counts[step.id]};
  return step.id==='components'?[{id:'icons',label:'Icons',icon:BringForwardIcon,asset:iconLibrary,count:WORKBENCH_GLYPHS.length},item]:[item];
}));
const views={platform:PlatformView,foundations:FoundationsView,typography:TypographyView,colors:ColorsView,themes:ThemesView,geometry:GeometryView,components:ComponentWorkbenchView,export:ExportView};
const activeView=computed(()=>views[store.step]),activeStep=computed(()=>steps.find(step=>step.id===store.step)!),compactNavigation=computed(()=>sidebarCollapsed.value||viewport.value<980),contextItems=computed(()=>editor.value?.navigation??[]),contextLabel=computed(()=>contextItems.value.find(item=>item.id===editor.value?.selection)?.label??'');
const themeBranch=computed(()=>editor.value?.selection==='extensions'?'extensions':'appearance');
const previewTitle=computed(()=>store.step==='components'?'Component source':store.step==='themes'&&editor.value?.preview?.entity==='extended-roles'?'Role preview':store.step==='themes'&&editor.value?.preview?.entity==='extensions'&&store.config.themes.extended.code.enabled?'Code preview':'Application preview');
const navigationHistory=ref<{section:StepId;context?:string}[]>([{section:store.step}]);
const historyIndex=ref(0);
function recordNavigation(){
  const entry={section:store.step,context:editor.value?.selection};
  const current=navigationHistory.value[historyIndex.value];
  if(current?.section===entry.section&&current.context===entry.context)return;
  navigationHistory.value=[...navigationHistory.value.slice(0,historyIndex.value+1),entry];
  historyIndex.value=navigationHistory.value.length-1;
}
async function navigateHistory(direction:number){
  const index=historyIndex.value+direction,entry=navigationHistory.value[index];
  if(!entry)return;
  historyIndex.value=index;await selectStep(entry.section,false);
  if(entry.context)await selectContext(entry.context,false);
}
async function selectSidebarContext(section:string,id:string){await selectStep(section,false);await selectContext(id);}
const searchResults=computed(()=>searchOpen.value&&searchQuery.value.trim()?workspaceSearch(store.generated,store.config,searchQuery.value):{items:[],total:0});
const commandEntries=computed(()=>[...steps.filter(step=>step.label.toLowerCase().includes(searchQuery.value.toLowerCase())).map(step=>({key:'section:'+step.id,label:step.label,detail:'Editor'})),...searchResults.value.items.map((item,i)=>({key:'token:'+i,label:item.label,detail:item.detail}))]);
const externalDiagnostics=ref<WorkspaceDiagnostic[]>([]),diagnostics=computed(()=>diagnosticInventory(store.issues,store.contrast,[],externalDiagnostics.value));
async function selectStep(id:string,record=true){if(!steps.some(step=>step.id===id))return;previewFocused.value=false;store.step=id as StepId;await nextTick();if(page.value?.content)page.value.content.scrollTop=0;if(record)recordNavigation();}
async function selectContext(id:string,record=true){await editor.value?.navigate?.(id);await nextTick();if(page.value?.content)page.value.content.scrollTop=0;if(record)recordNavigation();}
async function openDestination(entry:SearchDestination){searchOpen.value=false;diagnosticsOpen.value=false;await selectStep(entry.section,false);if(entry.contextId)await selectContext(entry.contextId,false);if(entry.id)await editor.value?.reveal?.(entry.id);await nextTick();recordNavigation();}
function activateCommand(key:string){if(key.startsWith('section:'))void selectStep(key.slice(8));else{const entry=searchResults.value.items[Number(key.slice(6))];if(entry)void openDestination(entry);}searchOpen.value=false;}
function openDiagnostic(item:WorkspaceDiagnostic){const entry=workspaceSearch(store.generated,store.config,item.path,200).items.find(entry=>entry.id===item.path);if(entry)void openDestination(entry);}
function tokenNavigation(event:Event){const detail=(event as CustomEvent<{path:string}>).detail;if(detail?.path){const entry=workspaceSearch(store.generated,store.config,detail.path,200).items.find(entry=>entry.id===detail.path);if(entry)void openDestination(entry);}}
function externalDiagnostic(event:Event){const detail=(event as CustomEvent<WorkspaceDiagnostic&{clear?:boolean}>).detail;if(!detail?.id)return;externalDiagnostics.value=externalDiagnostics.value.filter(item=>item.id!==detail.id);if(!detail.clear)externalDiagnostics.value.push(detail);}
function keys(event:KeyboardEvent){if(event.key==='Escape'){searchOpen.value=false;diagnosticsOpen.value=false;settingsOpen.value=false;previewFocused.value=false;}if((event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==='k'){event.preventDefault();searchOpen.value=!searchOpen.value;}if(!(event.target as HTMLElement)?.closest('input,textarea,select,[contenteditable="true"]')&&(event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==='z'){event.preventDefault();event.shiftKey?store.redo():store.undo();}}
function resize(){viewport.value=window.innerWidth;}
watch(previewOpen,open=>{if(!open)previewFocused.value=false;});
watch([sidebarCollapsed,previewOpen,previewWidth],()=>{try{localStorage.setItem(WORKSPACE_LAYOUT_STORAGE_KEY,JSON.stringify({collapsed:sidebarCollapsed.value,preview:previewOpen.value,width:previewWidth.value}));}catch{}});
watch(()=>store.step,value=>{try{localStorage.setItem('alma.workspace.section.v2',value);}catch{}});
onMounted(()=>{window.addEventListener('alma:diagnostic',externalDiagnostic);window.addEventListener('alma:token-navigate',tokenNavigation);window.addEventListener('keydown',keys);window.addEventListener('resize',resize);try{const saved=localStorage.getItem('alma.workspace.section.v2');if(steps.some(step=>step.id===saved))store.step=saved as StepId;else store.step='themes';}catch{}void nextTick(()=>{navigationHistory.value=[{section:store.step,context:editor.value?.selection}];historyIndex.value=0;});void store.restore().then(()=>{store.previewMode=resolvedTheme.value;restoringAppearance=false;});});
onUnmounted(()=>{window.removeEventListener('alma:diagnostic',externalDiagnostic);window.removeEventListener('alma:token-navigate',tokenNavigation);window.removeEventListener('keydown',keys);window.removeEventListener('resize',resize);});
</script>
