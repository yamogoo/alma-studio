<script setup lang="ts">
import { computed, ref } from 'vue';
import { Button, CopyIcon, IconButton, Layout, ScrollView, Tabs, Text, dsPrefix } from '@alma-tokens/ds-vue';

// Consumer bindings for this example. Values are read from the live runtime.
const bindings = [
  { name: 'Canvas', token: 'color-canvas-bg', usage: 'Workspace background' },
  { name: 'Page', token: 'color-page-bg', usage: 'Editor content' },
  { name: 'Sidebar', token: 'color-sidebar-default-bg', usage: 'Navigation and explorer' },
  { name: 'Panel', token: 'color-panel-bg', usage: 'Output and local tools' },
  { name: 'Surface', token: 'color-surface-accent-subtle-low-selected-bg', usage: 'Selected file' },
  { name: 'Text', token: 'color-text-primary-fg', usage: 'Foreground' },
  { name: 'Separator', token: 'color-separator-default-border', usage: 'Pane boundaries' },
] as const;
const recipes = [
  { name: 'Tree', usage: 'Explorer', facets: 'Item · Indicator · Icon · Stack · Surface' },
  { name: 'SplitView', usage: 'Editor / output', facets: 'Primary · Secondary · Resizable' },
  { name: 'Button', usage: 'Actions and activity rail', facets: 'Control · Surface · Label' },
  { name: 'Input', usage: 'Search and terminal', facets: 'Control · Field · Surface · Text' },
  { name: 'Menu', usage: 'Workspace commands', facets: 'Panel · Item · Icon · Surface' },
  { name: 'Select', usage: 'Density selection', facets: 'Control · Popover · Item · Text' },
  { name: 'SegmentedControl', usage: 'Appearance settings', facets: 'Control · Item · Separator · Surface' },
];
const emit = defineEmits<{ close: [] }>();
const selected = ref('archetypes');
const items = [{value:'archetypes',label:'Archetypes'}, {value:'recipes',label:'Recipes'}];
const copied = ref('');
const active = ref<(typeof bindings)[number]>(bindings[0]);
const variable = computed(() => `--${dsPrefix}-${active.value.token}`);
async function copy() {
  try { await navigator.clipboard.writeText(variable.value); copied.value='Copied'; }
  catch { copied.value='Clipboard unavailable'; }
}
</script>

<template>
  <aside class="bindings-panel" aria-label="Alma bindings" data-archetype="sidebar">
    <div class="bindings-heading">
      <Text as="h2" variant="label-lg">Bindings</Text>
      <IconButton size="sm" intent="neutral" name="close" label="Hide bindings" @click="emit('close')" />
    </div>
    <Tabs v-model="selected" :items="items" label="Binding categories" list-only panel-id="bindings-content" class="bindings-tabs" />
    <ScrollView id="bindings-content" label="Token and recipe bindings" class="bindings-content">
      <div class="bindings-inner">
      <template v-if="selected==='archetypes'">
        <div class="bindings-list">
          <Button v-for="binding in bindings" :key="binding.token" size="md" intent="neutral" :treatment="active.token===binding.token?'subtle':'transparent'" :pressed="active.token===binding.token" class="binding-row" @click="active=binding;copied=''">
            <template #leading-slot><span aria-hidden="true" class="binding-swatch" :style="{background:`var(--${dsPrefix}-${binding.token})`}" /></template>
            <span class="binding-name"><Text variant="label-md">{{ binding.name }}</Text><Text variant="caption-md" color="secondary">{{ binding.usage }}</Text></span>
          </Button>
        </div>
        <div class="binding-detail">
          <Text variant="label-sm" color="secondary">{{ active.name }} token</Text>
          <Text variant="code-sm" class="binding-path">{{ variable }}</Text>
          <Button size="sm" intent="neutral" treatment="transparent" @click="copy"><template #leading-slot><CopyIcon aria-hidden="true" /></template>{{ copied || 'Copy variable' }}</Button>
        </div>
      </template>
      <div v-else class="recipes-list">
        <div v-for="recipe in recipes" :key="recipe.name" class="recipe-entry">
          <Text variant="label-md">{{ recipe.name }}</Text>
          <Text variant="caption-md" color="secondary">{{ recipe.usage }}</Text>
          <Text variant="code-sm" color="secondary" class="recipe-facets">{{ recipe.facets }}</Text>
        </div>
      </div>
      </div>
    </ScrollView>
  </aside>
</template>

<style scoped lang="scss">
@use "@alma-tokens/tokens/scss/prefix" as *;
.bindings-panel { display: flex; flex-direction: column; min-width: 0; min-height: 0; background: var(--#{$prefix}-color-sidebar-default-bg); border: var(--#{$prefix}-sizing-archetype-separator-default-borderwidth) solid var(--#{$prefix}-color-sidebar-default-border); border-radius: var(--#{$prefix}-sizing-archetype-sidebar-md-radius); overflow: hidden; }
.bindings-heading { display:flex; align-items:center; justify-content:space-between; gap:var(--#{$prefix}-sizing-archetype-inline-sm-gap); padding-inline: var(--#{$prefix}-sizing-archetype-sidebar-md-paddinginline); padding-block: var(--#{$prefix}-sizing-archetype-panel-sm-paddingblock); }
.bindings-heading h2 { margin: 0; }
.bindings-tabs { --#{$prefix}-color-tab-inactive-fg:var(--#{$prefix}-color-text-secondary-fg); flex: none; padding-inline: var(--#{$prefix}-sizing-archetype-sidebar-md-paddinginline); border-bottom: var(--#{$prefix}-sizing-archetype-separator-default-borderwidth) solid var(--#{$prefix}-color-separator-default-border); }
.bindings-content { flex: 1; min-height: 0; }
.bindings-inner { padding: var(--#{$prefix}-sizing-archetype-panel-md-paddingblock) var(--#{$prefix}-sizing-archetype-sidebar-md-paddinginline); }
.bindings-list { display: grid; gap: var(--#{$prefix}-sizing-archetype-stack-sm-gap); }
.binding-row { justify-content: flex-start; min-width: 0; height: auto; min-height: var(--#{$prefix}-sizing-archetype-listitem-lg-height); text-align: start; padding-block: var(--#{$prefix}-sizing-archetype-panel-sm-paddingblock); }
.binding-name { display: grid; min-width: 0; justify-items: start; text-align: start; }
.binding-name > * { white-space: normal; }
.binding-swatch { inline-size: var(--#{$prefix}-sizing-archetype-icon-md-size); block-size: var(--#{$prefix}-sizing-archetype-icon-md-size); border: var(--#{$prefix}-sizing-archetype-separator-default-borderwidth) solid var(--#{$prefix}-color-separator-default-border); border-radius: var(--#{$prefix}-sizing-archetype-listitem-sm-radius); }
.binding-detail { display: grid; justify-items: start; gap: var(--#{$prefix}-sizing-archetype-stack-md-gap); padding: var(--#{$prefix}-sizing-archetype-panel-md-paddingblock) var(--#{$prefix}-sizing-archetype-panel-md-paddinginlinestart); margin-block-start: var(--#{$prefix}-sizing-archetype-stack-md-gap); border-radius: var(--#{$prefix}-sizing-archetype-panel-md-radius); background: var(--#{$prefix}-color-panel-bg); }
.binding-path, .recipe-facets { overflow-wrap: anywhere; }
.recipes-list { display: grid; gap: var(--#{$prefix}-sizing-archetype-stack-md-gap); }
.recipe-entry { display: grid; gap: var(--#{$prefix}-sizing-archetype-stack-sm-gap); padding-block-end: var(--#{$prefix}-sizing-archetype-panel-md-paddingblock); border-bottom: var(--#{$prefix}-sizing-archetype-separator-default-borderwidth) solid var(--#{$prefix}-color-separator-default-border); }
</style>
