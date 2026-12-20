<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import {
  ArrowBackIcon, ArrowForward, Badge, Bubble, Button, CodeIcon, Collapsible, Command, ComponentIcon, Dialog, Field,
  FolderIcon, Icon, IconButton, InfoIcon, Layout, Menu, Message, LayoutIcon, MenuGridIcon, PlusIcon, ProfileIcon,
  SearchIcon, SearchInput, SegmentedControl, Select, SettingsIcon, Textarea,
  Sidebar, Text, type MenuItem,
} from '@alma-tokens/ds-vue';
import { Resizable } from '@alma-tokens/ds-vue';
import FileTree from './FileTree.vue';
import EditorArea from './EditorArea.vue';
import TerminalPanel, { type ConsoleLine } from './TerminalPanel.vue';
import BindingsPanel from './BindingsPanel.vue';
import { exampleFiles as ignoreExampleFiles, packageExampleFiles, fileName } from './workspaceFiles';

const packageExample = new URLSearchParams(location.search).get('example') === 'package';
const exampleFiles = packageExample ? packageExampleFiles : ignoreExampleFiles;

type SideView = 'explorer' | 'search' | 'changes' | 'run';
const theme = ref('dark');
const density = ref('compact');
const themeOptions = [{value:'light',label:'Light'}, {value:'dark',label:'Dark'}];
const densityOptions = [{value:'default',label:'Default'}, {value:'compact',label:'Compact'}, {value:'comfortable',label:'Comfortable'}];
watch([theme,density],([appearance,spacing])=>{
  document.documentElement.dataset.theme=appearance;
  document.documentElement.dataset.density=spacing;
}, {immediate:true});

const sideView = ref<SideView>('explorer');
const chatVisible = ref(true);
const settingsMenuOpen = ref(false);
const settingsAnchor = ref<HTMLElement>();
const workspaceExpanded = ref(true);
const outlineExpanded = ref(false);
const timelineExpanded = ref(false);
const sidebarVisible = ref(true);
const inspectorVisible = ref(false);
const terminalVisible = ref(true);
const settingsOpen = ref(false);
const commandOpen = ref(false);
const terminalTab = ref('terminal');
const splitSize = ref([71,29]);
const query = ref('');
const paths = exampleFiles.map(file=>file.path);
const active = ref(packageExample ? 'alma-tokens/package.json' : 'alma/icons/.gitignore');
const openPaths = ref<string[]>([active.value]);
const saved = ref(Object.fromEntries(exampleFiles.map(file=>[file.path,file.content])));
const drafts = ref({...saved.value});
const editing = ref(false);
const file = computed(()=>exampleFiles.find(candidate=>candidate.path===active.value));
const openFiles = computed(()=>openPaths.value.flatMap(path=>exampleFiles.filter(file=>file.path===path)));
const modified = computed(()=>exampleFiles.filter(item=>drafts.value[item.path]!==item.content).map(item=>item.path));
const unsaved = computed(()=>!!file.value&&drafts.value[active.value]!==saved.value[active.value]);
const draft = computed({get:()=>drafts.value[active.value]??'',set:(value:string)=>{if(file.value)drafts.value[active.value]=value;}});
const filteredFiles = computed(()=>exampleFiles.filter(item=>item.path.toLowerCase().includes(query.value.trim().toLowerCase())));
const searchResults = computed(()=>{
  const needle=query.value.trim().toLowerCase();
  return needle?exampleFiles.filter(item=>item.path.toLowerCase().includes(needle)||drafts.value[item.path]?.toLowerCase().includes(needle)):exampleFiles;
});
const changedFiles = computed(()=>exampleFiles.filter(item=>modified.value.includes(item.path)));
const sideTitle = computed(()=>({explorer:'Explorer',search:'Search files',changes:'Changes',run:'Run and check'}[sideView.value]));

function showGuide(){chatVisible.value=true;}
function selectSide(view:SideView) {
  if(view===sideView.value&&sidebarVisible.value){sidebarVisible.value=false;return;}
  sideView.value=view;sidebarVisible.value=true;query.value='';
}
function openFile(path:string){
  if(!paths.includes(path))return;
  if(!openPaths.value.includes(path))openPaths.value.push(path);
  active.value=path;
}
function closeFile(){
  const index=openPaths.value.indexOf(active.value);
  if(index===-1)return;
  openPaths.value.splice(index,1);
  active.value=openPaths.value[Math.min(index,openPaths.value.length-1)]??'';
}
function closeEditors(onlySaved: boolean) {
  openPaths.value = onlySaved ? openPaths.value.filter(path => drafts.value[path] !== saved.value[path]) : [];
  if (!openPaths.value.includes(active.value)) active.value = openPaths.value.at(-1) ?? '';
}
function save(){if(file.value){saved.value[active.value]=draft.value;status.value=`Saved ${fileName(active.value)}`;}}
function resetFile(){if(file.value){draft.value=file.value.content;save();}}
function switchTheme(){theme.value=theme.value==='dark'?'light':'dark';}

const status=ref('Ready');
const lines=ref<ConsoleLine[]>([]);
const output=ref('');
const checksRun=ref(false);
function runChecks(){
  checksRun.value=true;terminalVisible.value=true;terminalTab.value='output';
  output.value='Alma workbench · demo checks\n\n✓ Workspace files loaded\n✓ Appearance tokens bound\n✓ Consumer recipes connected\n✓ No pending demo problems\n\nReady.';
  lines.value.push({kind:'command',text:'❯ pnpm check'},{kind:'success',text:'  ✓ Demo checks completed'});
  status.value='Demo checks passed';
}
function executeCommand(command:string){
  if(command==='clear'){lines.value=[];return;}
  lines.value.push({kind:'command',text:`❯ ${command}`});
  if(command==='help')lines.value.push({kind:'info',text:'  help · ls · pwd · clear · pnpm dev · pnpm check · cat <file>'});
  else if(command==='ls')for(const path of paths)lines.value.push({kind:'info',text:`  ${path}`});
  else if(command==='pwd')lines.value.push({kind:'info',text:'  /examples/alma-workbench'});
  else if(command==='pnpm check'||command==='pnpm test'||command==='pnpm build'){runChecks();terminalTab.value='terminal';}
  else if(command==='pnpm dev')lines.value.push({kind:'success',text:'  ✓ Demo workspace is running'});
  else if(command.startsWith('cat ')){
    const path=command.slice(4).trim();
    const content=drafts.value[path];lines.value.push({kind:content===undefined?'error':'info',text:content??`  File not found: ${path}`});
  }else lines.value.push({kind:'error',text:`  Unknown demo command: ${command}`});
}

const guideDraft=ref('');
const guideMessages=ref<{author:string;body:string;local:boolean}[]>([]);
function sendGuide(){
  const value=guideDraft.value.trim();if(!value)return;
  guideMessages.value.push({author:'You',body:value,local:false});
  const needle=value.toLowerCase();
  const response=needle.includes('recipe')||needle.includes('tree')?'The Tree recipe owns item, icon and stack geometry. File selection uses the Surface state contract. The editor and output form a two-pane SplitView.':needle.includes('color')||needle.includes('theme')||needle.includes('token')?'Switch Light or Dark to see appearance bindings update together. The Bindings panel exposes the current semantic CSS variables.':`The local workspace contains ${paths.length} example files. Open a file, edit it, or run the demo checks using the toolbar.`;
  guideMessages.value.push({author:'Alma guide',body:response,local:true});guideDraft.value='';
}

const commands=computed<MenuItem[]>(()=>[
  {value:'example-ignore',label:'Example · Ignore file'},
  {value:'example-package',label:'Example · Package manifest'},
  ...exampleFiles.map(item=>({value:`file:${item.path}`,label:`Open ${item.path}`})),
  {value:'appearance',label:'Switch appearance'},
  {value:'terminal',label:'Toggle output panel',metaLabel:'Ctrl `'},
  {value:'bindings',label:'Toggle bindings panel'},
  {value:'save',label:'Save active file',metaLabel:'⌘S',disabled:!file.value},
  {value:'reset',label:'Reset active file',disabled:!file.value},
  {value:'check',label:'Run demo checks'},
  {value:'settings',label:'Appearance settings'},
]);
const menuItems: MenuItem[] = [
  {value:'palette',label:'Command Palette…',metaLabel:'⇧⌘P'},
  {value:'settings',label:'Profiles',dividerBefore:true},
  {value:'settings-dialog',label:'Settings',metaLabel:'⌘,'},
  {value:'bindings',label:'Extensions',metaLabel:'⇧⌘X'},
  {value:'shortcuts',label:'Keyboard Shortcuts',metaLabel:'⌘K ⌘S'},
  {value:packageExample?'file:alma-tokens/AGENTS.md':'file:alma/icons/client/src/commands.ts',label:'Snippets'},
  {value:'check',label:'Tasks'},
  {value:'appearance',label:'Themes'},
  {value:'density',label:'Layout Density'},
  {value:'export',label:'Export workspace settings…',dividerBefore:true},
];
function exportSettings(){
  const blob = new Blob([JSON.stringify({theme:theme.value,density:density.value},null,2)],{type:'application/json'});
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a'); link.href=url; link.download='alma-workspace-settings.json'; link.click(); URL.revokeObjectURL(url);
}
function choose(item:MenuItem){
  const command=String(item.value);
  if(command==='example-ignore'||command==='example-package'){
    const url=new URL(location.href);
    if(command==='example-package')url.searchParams.set('example','package');else url.searchParams.delete('example');
    location.assign(url.href);
  }else if(command.startsWith('file:'))openFile(command.slice(5));
  else if(command==='appearance')switchTheme();
  else if(command==='terminal')terminalVisible.value=!terminalVisible.value;
  else if(command==='bindings')inspectorVisible.value=!inspectorVisible.value;
  else if(command==='check')runChecks();
  else if(command==='save')save();
  else if(command==='reset')resetFile();
  else if(['settings','settings-dialog','density'].includes(command))settingsOpen.value=true;
  else if(command==='palette'||command==='shortcuts')commandOpen.value=true;
  else if(command==='export')exportSettings();
}
function keyboard(event:KeyboardEvent){
  if(!(event.metaKey||event.ctrlKey))return;
  const key=event.key.toLowerCase();
  if(key==='k'||key==='p'){event.preventDefault();commandOpen.value=true;}
  else if(key==='i'){event.preventDefault();showGuide();}
  else if(key==='s'&&file.value){event.preventDefault();save();}
  else if(key==='`'){event.preventDefault();terminalVisible.value=!terminalVisible.value;}
}
onMounted(async()=>{
  document.addEventListener('keydown',keyboard);
  await nextTick();
  settingsMenuOpen.value = !packageExample && matchMedia('(min-width: 840px)').matches;
});
onBeforeUnmount(()=>document.removeEventListener('keydown',keyboard));
</script>

<template>
  <div class="workbench-shell" data-archetype="canvas">
    <header class="workbench-header">
      <div class="command-center">
        <IconButton label="Previous open file" size="sm" intent="neutral" :disabled="openPaths.indexOf(active)<=0" @click="active=openPaths[openPaths.indexOf(active)-1]??active"><ArrowBackIcon /></IconButton>
        <IconButton label="Next open file" size="sm" intent="neutral" :disabled="openPaths.indexOf(active)<0||openPaths.indexOf(active)>=openPaths.length-1" @click="active=openPaths[openPaths.indexOf(active)+1]??active"><ArrowForward /></IconButton>
        <Button class="command-trigger" size="sm" intent="neutral" treatment="subtle" aria-label="Find a file or command" @click="commandOpen=true"><span class="command-label">Workspace</span></Button>
      </div>
      <div class="header-actions">
        <IconButton label="Toggle explorer" size="sm" intent="neutral" :pressed="sidebarVisible" @click="sidebarVisible=!sidebarVisible"><LayoutIcon /></IconButton>
        <IconButton label="Toggle terminal" size="sm" intent="neutral" :pressed="terminalVisible" name="console" @click="terminalVisible=!terminalVisible" />
        <IconButton label="Toggle chat" size="sm" intent="neutral" :pressed="chatVisible" @click="chatVisible=!chatVisible"><InfoIcon /></IconButton>
        <IconButton label="Switch appearance" size="sm" intent="neutral" :name="theme==='dark'?'sun':'moon'" @click="switchTheme" />
      </div>
    </header>

    <main class="workbench-grid" :class="{'has-sidebar':sidebarVisible,'has-chat':chatVisible,'has-bindings':inspectorVisible}" aria-label="IDE workspace">
      <nav class="activity-rail" aria-label="Workspace activity" data-archetype="sidebar">
        <div class="activity-group">
          <IconButton label="Explorer" title="Explorer" size="md" intent="neutral" :treatment="sideView==='explorer'&&sidebarVisible?'subtle':'transparent'" :pressed="sideView==='explorer'&&sidebarVisible" @click="selectSide('explorer')"><FolderIcon /></IconButton>
          <IconButton label="Search files" title="Search files" size="md" intent="neutral" :treatment="sideView==='search'&&sidebarVisible?'subtle':'transparent'" :pressed="sideView==='search'&&sidebarVisible" @click="selectSide('search')"><SearchIcon /></IconButton>
          <IconButton label="Changes" title="Changes" size="md" intent="neutral" :treatment="sideView==='changes'&&sidebarVisible?'subtle':'transparent'" :pressed="sideView==='changes'&&sidebarVisible" @click="selectSide('changes')"><CodeIcon /></IconButton>
          <IconButton label="Run and check" title="Run and check" size="md" intent="neutral" name="play" :treatment="sideView==='run'&&sidebarVisible?'subtle':'transparent'" :pressed="sideView==='run'&&sidebarVisible" @click="selectSide('run')" />
          <IconButton label="Extensions" title="Extensions" size="md" intent="neutral" :pressed="inspectorVisible" :treatment="inspectorVisible?'subtle':'transparent'" @click="inspectorVisible=!inspectorVisible"><MenuGridIcon /></IconButton>
          <IconButton label="Chat" title="Chat" size="md" intent="neutral" :pressed="chatVisible" @click="chatVisible=!chatVisible"><InfoIcon /></IconButton>
        </div>
        <div class="activity-group">
          <IconButton label="Appearance profile" size="md" intent="neutral" @click="settingsOpen=true"><ProfileIcon /></IconButton>
          <span ref="settingsAnchor" class="settings-anchor" aria-hidden="true" />
          <Menu v-model:open="settingsMenuOpen" :anchor-element="settingsAnchor" :items="menuItems" label="Manage workspace" align="start" size="sm" menu-width="var(--workbench-menu-width)" @select="choose">
            <template #trigger><IconButton label="Manage workspace" size="md" intent="neutral"><SettingsIcon /></IconButton></template>
          </Menu>
        </div>
      </nav>

      <Sidebar v-if="sidebarVisible" class="project-sidebar" :aria-label="sideTitle" data-archetype="sidebar">
        <div class="sidebar-content">
          <Layout orientation="horizontal" align-items="center" justify-content="space-between" gap="sm" class="sidebar-heading">
            <Text as="h2" variant="label-md">{{ sideTitle }}</Text>
            <div class="sidebar-actions"><IconButton label="Find files" size="sm" intent="neutral" @click="commandOpen=true"><SearchIcon /></IconButton><IconButton label="Collapse explorer" size="sm" intent="neutral" name="arrow-up" @click="workspaceExpanded=!workspaceExpanded"/><IconButton label="Hide sidebar" name="close" size="sm" intent="neutral" @click="sidebarVisible=false" /></div>
          </Layout>
          <template v-if="sideView==='explorer'">
            <Collapsible v-model:open="workspaceExpanded" label="Workspace" class="workspace-tree">
              <template #trigger><Button size="sm" intent="neutral" treatment="transparent" class="workspace-tree-trigger"><template #leading-slot><Icon :name="workspaceExpanded?'arrow-down':'arrow-right'" /></template>Workspace</Button></template>
              <FileTree :files="filteredFiles" :active="active" :modified="modified" :expand-all="!!query" @open="openFile" />
            </Collapsible>
          </template>
          <template v-else-if="sideView==='search'">
            <SearchInput v-model="query" size="sm" placeholder="Search file content" aria-label="Search file content" />
            <Text variant="caption-md" color="secondary">{{ searchResults.length }} matching files</Text>
            <FileTree v-if="searchResults.length" :files="searchResults" :active="active" :modified="modified" expand-all @open="openFile" />
            <Text v-else variant="body-sm" color="secondary">No matches.</Text>
          </template>
          <template v-else-if="sideView==='changes'">
            <Text variant="caption-md" color="secondary">{{ changedFiles.length }} modified files</Text>
            <FileTree v-if="changedFiles.length" :files="changedFiles" :active="active" :modified="modified" expand-all @open="openFile" />
            <Text v-else color="secondary" variant="body-sm">Working tree is clean. Edit a sample file to see changes here.</Text>
            <Button v-if="file&&modified.includes(file.path)" size="sm" intent="neutral" treatment="subtle" @click="resetFile">Reset active file</Button>
          </template>
          <template v-else-if="sideView==='run'">
            <Text variant="body-md" color="secondary">Run the local demonstration checks and inspect the output panel.</Text>
            <Button size="md" intent="accent" treatment="solid" @click="runChecks"><template #leading-slot><Icon name="play" /></template>Run checks</Button>
            <Badge v-if="checksRun" intent="success">Checks passed</Badge>
          </template>
        </div>
        <template #bottom>
          <div class="explorer-bottom" v-if="sideView==='explorer'">
            <Collapsible v-model:open="outlineExpanded" label="Outline"><template #trigger><Button size="sm" intent="neutral" treatment="transparent"><template #leading-slot><Icon :name="outlineExpanded?'arrow-down':'arrow-right'" /></template>Outline</Button></template><Text as="p" variant="body-sm" color="secondary">{{ file ? 'No symbols in '+fileName(file.path) : 'Open a file to see symbols.' }}</Text></Collapsible>
            <Collapsible v-model:open="timelineExpanded" label="Timeline"><template #trigger><Button size="sm" intent="neutral" treatment="transparent"><template #leading-slot><Icon :name="timelineExpanded?'arrow-down':'arrow-right'" /></template>Timeline</Button></template><Text as="p" variant="body-sm" color="secondary">{{ file ? 'Local workspace · '+fileName(file.path) : 'No file history.' }}</Text></Collapsible>
          </div>
        </template>
      </Sidebar>

      <section class="workspace-pane" data-recipe="SplitView" aria-label="Editor and output">
        <Resizable v-if="terminalVisible" v-model:size="splitSize" orientation="vertical" :first-min="35" :second-min="20" label="Resize output panel" class="workspace-split">
          <template #first><EditorArea v-model:active="active" v-model:draft="draft" v-model:editing="editing" :files="openFiles" :file="file" :modified="modified" :unsaved="unsaved" :initial-menu-open="packageExample" @close="closeFile" @close-editors="closeEditors" @configure="settingsOpen=true" @save="save" @find="commandOpen=true" @show-guide="showGuide" /></template>
          <template #second><TerminalPanel v-model:tab="terminalTab" :lines="lines" :checks-run="checksRun" :output="output" @command="executeCommand" @clear="lines=[]" @close="terminalVisible=false" @run="runChecks" /></template>
        </Resizable>
        <EditorArea v-else v-model:active="active" v-model:draft="draft" v-model:editing="editing" :files="openFiles" :file="file" :modified="modified" :unsaved="unsaved" :initial-menu-open="packageExample" @close="closeFile" @close-editors="closeEditors" @configure="settingsOpen=true" @save="save" @find="commandOpen=true" @show-guide="showGuide" />
      </section>
      <Sidebar v-if="chatVisible && !inspectorVisible" class="chat-sidebar" aria-label="Chat" data-archetype="sidebar">
        <div class="chat-header"><Text variant="body-sm" class="chat-tab">Chat</Text><div class="chat-actions"><IconButton label="New chat" size="sm" intent="neutral" @click="guideMessages=[]"><PlusIcon /></IconButton><IconButton label="Inspect bindings" size="sm" intent="neutral" @click="inspectorVisible=true"><ComponentIcon /></IconButton><IconButton label="Close chat" name="close" size="sm" intent="neutral" @click="chatVisible=false"/></div></div>
        <div class="chat-body" :class="{'has-messages':guideMessages.length}">
          <div v-if="!guideMessages.length" class="chat-welcome">
            <Text variant="label-md">Build with Agent</Text>
            <Text variant="body-sm" color="secondary">AI responses may be inaccurate</Text>
            <div><Button size="sm" intent="accent" treatment="transparent" @click="guideDraft='Generate agent instructions for the workspace'">Generate Agent Instructions</Button><Text variant="body-sm" color="secondary"> to onboard AI onto your codebase.</Text></div>
          </div>
          <Message v-for="(message,index) in guideMessages" :key="index" :author="message.author" :align="message.local?'start':'end'"><template #body><Bubble>{{ message.body }}</Bubble></template></Message>
        </div>
        <template #bottom>
          <form class="guide-composer" @submit.prevent="sendGuide">
            <Text variant="body-sm" color="secondary" class="composer-tip">Tip: Use <Button size="sm" intent="accent" treatment="transparent" @click="guideDraft='/create-agent '">/create-agent</Button> to scaffold a custom agent for your workflow.</Text>
            <div class="composer-input"><Button v-if="file" size="sm" intent="neutral" treatment="subtle" @click="openFile(file.path)"><template #leading-slot><CodeIcon aria-hidden="true" /></template>{{ fileName(file.path) }}</Button><Textarea v-model="guideDraft" aria-label="Ask assistant" placeholder="Describe what to build" size="md" treatment="subtle" /></div>
            <div class="composer-footer"><Text variant="caption-sm" color="secondary">Alma Agent</Text><IconButton type="submit" label="Send message" size="sm" intent="accent" treatment="transparent" name="arrow-up" :disabled="!guideDraft.trim()"/></div>
          </form>
        </template>
      </Sidebar>
      <BindingsPanel v-if="inspectorVisible" @close="inspectorVisible=false" />
    </main>

    <footer class="status-bar" data-archetype="panel">
      <Layout orientation="horizontal" align-items="center" gap="sm">
        <Text variant="caption-sm" color="secondary">◎ 0</Text><Text variant="caption-sm" color="secondary">△ 0</Text>
        <Text v-if="status!=='Ready'" variant="caption-sm" role="status">{{ status }}</Text>
        <Text v-if="unsaved" variant="caption-sm" color="accent">Unsaved</Text>
      </Layout>
      <Layout orientation="horizontal" align-items="center" gap="md" class="status-meta">
        <Text variant="caption-md" color="secondary">Ln 1, Col {{ packageExample ? 1 : Math.min(draft.length+1,(draft.split('\n')[0]?.length??0)+1) }}</Text>
        <Text variant="caption-md" color="secondary">Spaces: {{ packageExample ? 2 : 4 }}</Text><Text variant="caption-md" color="secondary">UTF-8</Text><Text variant="caption-md" color="secondary">LF</Text>
        <Text variant="caption-md" color="secondary">{{ file?.language || 'Ignore' }}</Text><Text variant="caption-md" color="secondary">Layout: U.S.</Text>
      </Layout>
    </footer>

    <Command v-model:open="commandOpen" title="Open file or command" :items="commands" @select="choose" />
    <Dialog v-model:open="settingsOpen" title="Appearance settings" description="Explore the same workspace across Alma appearances and densities.">
      <Layout gap="md">
        <Field label="Appearance"><SegmentedControl v-model="theme" :items="themeOptions" label="Workspace appearance" size="md" /></Field>
        <Field label="Density"><Select v-model="density" :items="densityOptions" label="Appearance density" radius-strategy="system" /></Field>
      </Layout>
    </Dialog>
  </div>
</template>
