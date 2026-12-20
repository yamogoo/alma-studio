<script setup lang="ts">
import { computed, ref } from 'vue';
import { Breadcrumb, Button, Code, CodeIcon, IconButton, Kbd, Layout, Menu, MenuStackedIcon, Tab, Tabs, Text, Textarea, type MenuItem } from '@alma-tokens/ds-vue';
import { fileName, type ExampleFile } from './workspaceFiles';

const props = defineProps<{ files: readonly ExampleFile[]; file?: ExampleFile; modified: readonly string[]; unsaved: boolean; initialMenuOpen?: boolean }>();
const active = defineModel<string>('active', { required: true });
const draft = defineModel<string>('draft', { required: true });
const editing = defineModel<boolean>('editing', { required: true });
const emit = defineEmits<{ close: []; save: []; find: []; showGuide: []; closeEditors: [onlySaved: boolean]; configure: [] }>();
const menuOpen = ref(!!props.initialMenuOpen && matchMedia('(min-width: 840px)').matches);
const lockGroup = ref(false);
const menuItems = computed<MenuItem[]>(() => [
  {value:'opened',label:'Show Opened Editors'},
  {value:'all',label:'Close All',metaLabel:'⌘K W',dividerBefore:true,disabled:lockGroup.value},
  {value:'saved',label:'Close Saved',metaLabel:'⌘K U',disabled:lockGroup.value},
  {value:'preview',label:editing.value?'Enable Preview Editors':'Enable Editor Input',dividerBefore:true},
  {value:'lock',label:lockGroup.value?'Unlock Group':'Lock Group',dividerBefore:true},
  {value:'configure',label:'Configure Editors',dividerBefore:true},
]);
const showOpened = ref(false);
function editorAction(item:MenuItem){
  if(item.value==='opened')showOpened.value=!showOpened.value;
  else if(item.value==='all'||item.value==='saved')emit('closeEditors',item.value==='saved');
  else if(item.value==='preview')editing.value=!editing.value;
  else if(item.value==='lock')lockGroup.value=!lockGroup.value;
  else if(item.value==='configure')emit('configure');
}
const items = computed(() => props.files.map(file => ({value: file.path, label: fileName(file.path)})));
const breadcrumbs = computed(() => (props.file?.path.split('/').slice(1) ?? []).map(label=>({label})));
</script>

<template>
  <section class="editor-area" data-archetype="page" aria-label="Editor">
    <div v-if="files.length" class="editor-tabs-bar">
      <Tabs v-if="files.length" v-model="active" :items="items" label="Open files" size="md" list-only panel-id="editor-panel" class="editor-tabs">
        <template #tabs>
          <Tab v-for="file in files" :key="file.path" :value="file.path" panel-id="editor-panel">
            <template #leading-slot><CodeIcon aria-hidden="true" /></template>
            {{ fileName(file.path) }}<span v-if="modified.includes(file.path)"> ·</span>
          </Tab>
        </template>
      </Tabs>

      <Layout orientation="horizontal" align-items="center" gap="xs" class="editor-actions">
        <Button v-if="file" size="sm" intent="neutral" treatment="transparent" @click="editing=!editing">{{ editing ? 'Preview' : 'Edit' }}</Button>
        <Button v-if="file && editing" size="sm" intent="accent" treatment="subtle" :disabled="!unsaved" @click="emit('save')">Save</Button>
        <IconButton v-if="file" size="sm" intent="neutral" name="close" label="Close active file" :disabled="lockGroup" @click="emit('close')" />
        <Menu v-model:open="menuOpen" :items="menuItems" size="sm" label="Editor actions" menu-width="var(--workbench-editor-menu-width)" @select="editorAction"><template #trigger><IconButton intent="neutral" label="Editor actions" size="sm"><MenuStackedIcon /></IconButton></template></Menu>
      </Layout>
    </div>
    <div v-if="showOpened" class="opened-editors"><Button v-for="opened in files" :key="opened.path" intent="neutral" size="sm" treatment="transparent" @click="active=opened.path; showOpened=false">{{ fileName(opened.path) }}</Button></div>
    <template v-if="file">
      <div class="editor-breadcrumb">
        <Breadcrumb :items="breadcrumbs" label="File path" />

      </div>
      <div id="editor-panel" role="tabpanel" :aria-label="fileName(file.path)" class="editor-content">
        <Textarea v-if="editing" v-model="draft" :aria-label="'Edit '+fileName(file.path)" spellcheck="false" class="editor-input" treatment="subtle" />
        <Code v-else :code="draft" :language="file.language" class="editor-code" />
      </div>
    </template>
    <div v-else class="editor-empty">
      <div class="welcome-content">
        <CodeIcon class="editor-empty-icon" />
        <div class="welcome-commands">
          <Button intent="neutral" treatment="transparent" size="md" @click="emit('showGuide')"><span>Open chat</span><Kbd>⌘ I</Kbd></Button>
          <Button intent="neutral" treatment="transparent" size="md" @click="emit('find')"><span>Show all commands</span><Kbd>⇧ ⌘ P</Kbd></Button>
          <Button intent="neutral" treatment="transparent" size="md" @click="emit('find')"><span>Go to file</span><Kbd>⌘ P</Kbd></Button>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped lang="scss">
@use "@alma-tokens/tokens/scss/typography";
@use "@alma-tokens/tokens/scss/prefix" as *;

.editor-area { border:var(--#{$prefix}-sizing-archetype-separator-default-borderwidth) solid var(--#{$prefix}-color-panel-border); border-radius:var(--#{$prefix}-sizing-archetype-panel-md-radius); overflow:hidden; display: flex; flex-direction: column; min-inline-size: 0; min-block-size: 0; block-size: 100%; background: var(--#{$prefix}-color-page-bg); }
.editor-tabs-bar { display:flex; align-items:center; justify-content:space-between; gap:var(--#{$prefix}-sizing-archetype-inline-sm-gap); flex: none; min-width: 0; padding-inline: var(--#{$prefix}-sizing-archetype-panel-sm-paddinginlinestart); background:var(--#{$prefix}-color-panel-bg); border-bottom: var(--#{$prefix}-sizing-archetype-separator-default-borderwidth) solid var(--#{$prefix}-color-separator-default-border); }
.editor-tabs { --#{$prefix}-sizing-tab-paddingblock:var(--#{$prefix}-sizing-spacing-5); --#{$prefix}-sizing-tab-paddinginline:var(--#{$prefix}-sizing-spacing-7); --#{$prefix}-color-tab-inactive-fg: var(--#{$prefix}-color-text-secondary-fg); flex: 1; min-width: 0; }
.editor-actions { flex: none; }
.editor-tabs :deep(.#{$prefix}-tab[data-selected]) { background:var(--#{$prefix}-color-page-bg); border-radius:var(--#{$prefix}-sizing-archetype-control-sm-radius) var(--#{$prefix}-sizing-archetype-control-sm-radius) 0 0; }
.editor-breadcrumb { display:flex; align-items:center; justify-content:space-between; gap:var(--#{$prefix}-sizing-archetype-inline-sm-gap); flex: none; min-width: 0; padding: var(--#{$prefix}-sizing-spacing-2) var(--#{$prefix}-sizing-spacing-8); }
.editor-content { flex: 1; min-block-size: 0; min-inline-size: 0; display: flex; flex-direction: column; overflow: hidden; }
.editor-code[data-size] { --#{$prefix}-color-text-accent-fg: var(--#{$prefix}-color-surface-accent-subtle-low-default-fg); flex: 1; min-block-size: 0; border: 0; border-radius: 0; background: var(--#{$prefix}-color-page-bg); padding:0 var(--#{$prefix}-sizing-spacing-9); }
.editor-input {
  flex: 1; min-inline-size: 0; min-block-size: 0; inline-size: 100%; resize: none;
  background: var(--#{$prefix}-color-page-bg);
  color: var(--#{$prefix}-color-text-primary-fg);
  @include typography.code;
  padding: var(--#{$prefix}-sizing-archetype-panel-md-paddingblock) var(--#{$prefix}-sizing-archetype-panel-md-paddinginlinestart);
  border: 0; border-radius: 0;
}
.editor-empty { display: grid; place-items: center; flex: 1; padding: var(--#{$prefix}-sizing-spacing-9); }
.welcome-content { display:grid; justify-items:center; gap:var(--#{$prefix}-sizing-spacing-9); }
.editor-empty-icon { inline-size: calc(4 * var(--#{$prefix}-sizing-size-8)); block-size: calc(4 * var(--#{$prefix}-sizing-size-8)); color: var(--#{$prefix}-color-text-secondary-fg); opacity: var(--#{$prefix}-opacity-alpha-12); }
.welcome-commands { display:grid; gap:var(--#{$prefix}-sizing-archetype-stack-sm-gap); inline-size:min(100%,calc(5 * var(--#{$prefix}-sizing-size-8))); }
.welcome-commands :deep(.#{$prefix}-button) { justify-content:space-between; }
.welcome-commands :deep(.#{$prefix}-button__label) { flex:1; justify-content:space-between; }
.welcome-commands :deep(kbd) { white-space:nowrap; }
</style>
