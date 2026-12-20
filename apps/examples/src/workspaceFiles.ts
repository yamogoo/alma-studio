import workspacePackage from '../../../package.json?raw';

export interface ExampleFile {
  path: string;
  language: string;
  content: string;
}

// A small in-memory project for exploring the design system's consumer API.
export const exampleFiles: readonly ExampleFile[] = [
  { path: 'alma/.vscode/settings.json', language: 'json', content: '{\n  "editor.tabSize": 4\n}' },
  { path: 'alma/icons/client/README.md', language: 'markdown', content: '# Alma icon client' },
  { path: 'alma/icons/.gitignore', language: '', content: 'server' },
  { path: 'alma/node_modules/.pnpm/README.md', language: 'markdown', content: '# Demo dependencies' },
  { path: 'alma/node_modules/.modules.yaml', language: 'yaml', content: 'layoutVersion: 5' },
  { path: 'alma/node_modules/.pnpm-workspace-state-v1.json', language: 'json', content: '{ "workspace": "alma" }' },
  { path: 'alma/.gitignore', language: '', content: 'node_modules\ndist\n' },
  { path: 'alma/package.json', language: 'json', content: '{\n  "name": "alma",\n  "private": true\n}' },
  { path: 'alma/pnpm-lock.yaml', language: 'yaml', content: 'lockfileVersion: 9.0' },
  { path: 'alma/pnpm-workspace.yaml', language: 'yaml', content: 'packages:\n  - icons/client' },
  {
    path: 'alma/icons/client/src/Workbench.vue',
    language: 'html',
    content: `<script setup lang="ts">
import { ref } from 'vue'
import {
  Layout, Sidebar, Resizable, Tabs, Code, Text,
} from '@alma-tokens/ds-vue'

const active = ref('editor')
const panels = ref([72, 28])
const source = "export const ready = true"
const tabs = [{ value: 'editor', label: 'Editor' }]
</script>

<template>
  <Layout orientation="horizontal" height-mode="container">
    <Sidebar data-archetype="sidebar">
      <Text variant="label-lg">Explorer</Text>
      <!-- Tree recipe: item, icon, stack, Surface -->
      <slot name="files" />
    </Sidebar>

    <Resizable v-model:size="panels"
      label="Resize workspace" orientation="vertical">
      <template #first>
        <Tabs v-model="active" :items="tabs" label="Files">
          <template #editor>
            <Code :code="source" language="typescript" />
          </template>
        </Tabs>
      </template>
      <template #second>
        <slot name="terminal" />
      </template>
    </Resizable>
  </Layout>
</template>`,
  },
  {
    path: 'alma/icons/client/src/workbench.scss',
    language: 'scss',
    content: `@use '@alma-tokens/tokens/scss/prefix' as *;

// Appearance belongs to the semantic archetypes.
.workbench {
  background: var(--#{$prefix}-color-canvas-bg);
  color: var(--#{$prefix}-color-text-primary-fg);
  gap: var(--#{$prefix}-sizing-spacing-4);
}

.editor {
  background: var(--#{$prefix}-color-page-bg);
  border-radius: var(--#{$prefix}-sizing-archetype-panel-md-radius);
}

.activity {
  background: var(--#{$prefix}-color-sidebar-default-bg);
  padding: var(--#{$prefix}-sizing-archetype-sidebar-sm-paddinginline);
}

.tree-item {
  min-height: var(--#{$prefix}-sizing-archetype-listitem-sm-height);
  gap: var(--#{$prefix}-sizing-archetype-listitem-sm-gap);
  background: var(--#{$prefix}-color-surface-neutral-transparent-low-default-bg);
}

.tree-item[aria-selected='true'] {
  background: var(--#{$prefix}-color-surface-accent-subtle-low-selected-bg);
}
`,
  },
  {
    path: 'alma/icons/client/src/commands.ts',
    language: 'typescript',
    content: `export const commands = [
  { value: 'find', label: 'Find a file' },
  { value: 'theme', label: 'Switch appearance' },
  { value: 'terminal', label: 'Toggle terminal' },
  { value: 'inspect', label: 'Inspect token bindings' },
  { value: 'check', label: 'Run demo checks' },
] as const

export type Command = typeof commands[number]['value']

// Consumer code owns behavior. Alma owns the
// appearance, geometry and component contracts.
`,
  },
  {
    path: 'alma/icons/client/src/main.ts', language: 'typescript',
    content: `import { createApp } from 'vue'
import Workbench from './Workbench.vue'

createApp(Workbench).mount('#app')\n`,
  },
  {
    path: 'alma/icons/client/.alma/bindings.json', language: 'json',
    content: JSON.stringify({ canvas: 'canvas', explorer: 'sidebar', editor: 'page', output: 'panel', fileTree: { recipe: 'Tree', geometry: ['item', 'indicator', 'icon', 'stack'], appearance: ['surface', 'text', 'icon'] }, split: { recipe: 'SplitView', anatomy: ['primary', 'secondary'] } }, null, 2),
  },
  {
    path: 'alma/icons/client/package.json', language: 'json',
    content: JSON.stringify({ name: 'alma-workbench-demo', private: true, dependencies: { '@alma-tokens/ds-vue': 'workspace:*', '@alma-tokens/tokens': 'workspace:*', vue: '^3.5.34' } }, null, 2),
  },
  {
    path: 'alma/icons/client/README.md', language: 'markdown',
    content: `# Alma Workbench

An example editor interface composed with Alma's visual primitives.

- Canvas, Page, Sidebar, Panel and Surface define the appearance.
- Tree, SplitView, Button, Input, Menu and Select describe the consumer contracts.
- Open files, edit and save the in-memory project, or change appearance and density.

The terminal executes a small set of local demo commands.\n`,
  },
];

export const fileName = (path: string) => path.split('/').at(-1) ?? path;

// Second frame in AlmaTokens, with the root package manifest open.
export const packageExampleFiles: readonly ExampleFile[] = [
  ...['.codex','.github','.turbo','apps','generators','graphify-out','node_modules','packages','reports','scripts'].map(folder => ({
    path: `alma-tokens/${folder}/README.md`, language: 'markdown', content: `# ${folder}\nSample workspace folder.`
  })),
  {path:'alma-tokens/.gitignore',language:'',content:'node_modules\ndist\n'},
  {path:'alma-tokens/.npmrc',language:'',content:'auto-install-peers=true'},
  {path:'alma-tokens/.SHADCN-COVERAGE.md',language:'markdown',content:'# Component coverage'},
  {path:'alma-tokens/AGENTS.md',language:'markdown',content:'# Alma Tokens\nUse the semantic token and component contracts.'},
  {path:'alma-tokens/package.json',language:'json',content:workspacePackage.trimEnd()},
  {path:'alma-tokens/pnpm-lock.yaml',language:'yaml',content:'lockfileVersion: 9.0'},
  {path:'alma-tokens/pnpm-workspace.yaml',language:'yaml',content:'packages:\n  - apps/*\n  - packages/*\n  - generators/*'},
  {path:'alma-tokens/README.md',language:'markdown',content:'# Alma Tokens\nA design token system and Vue component library.'},
  {path:'alma-tokens/turbo.json',language:'json',content:'{ "tasks": { "build": { "dependsOn": ["^build"] } } }'},
];
