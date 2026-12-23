<script setup lang="ts">
import { computed, provide, onMounted, onBeforeUnmount, shallowRef } from 'vue';
import MaterialExample from '@alma-tokens/ds-vue/material-example';
import { AlmaThemeProvider, Text, buttonIntents } from '@alma-tokens/ds-vue';
import { catalogGroups } from './entries';
import CatalogExample from './CatalogExample.vue';
import CompositionSample from './CompositionSample.vue';
import WorkspaceComposition from './WorkspaceComposition.vue';
import StateMatrices from '../product/StateMatrices.vue';
import ProductCanvas from '../product/ProductCanvas.vue';
import CompositionPreview from '../product/CompositionPreview.vue';
import BrandDocumentation from '../product/BrandDocumentation.vue';
import { sizingDefaults } from '../product/contentSizing';
import { sendAction, type CanvasSettings } from './canvasContract';

const settings = shallowRef<CanvasSettings>({ group: window.parent === window ? 'all' : '', query: '', compositions: [] });
provide(sizingDefaults, computed(() => settings.value.product?.defaults));
const query = computed(() => settings.value.query.trim().toLowerCase());
const matches = (value: string) => value.toLowerCase().replace(/\s+/g, '').includes(query.value.replace(/\s+/g, ''));
const groups = computed(() => catalogGroups
  .filter(({ group }) => settings.value.group === 'all' || settings.value.group === group)
  .map(({ group, entries }) => ({
    group,
    entries: entries.filter(entry =>
      matches(`${entry.label} ${group} ${entry.aliases}`) || (entry.id === 'button' && buttonIntents.some(matches)),
    ),
  }))
  .filter(({ entries }) => entries.length));
const showCompositions = computed(() => ['all', 'compositions'].includes(settings.value.group));
const compositions = computed(() => showCompositions.value ? settings.value.compositions.filter(recipe => matches(recipe.owner)) : []);
const showWorkspace = computed(() => showCompositions.value && matches('workspace composition'));
const large = new Set(['button', 'dataTable', 'calendar', 'colorPicker', 'beam', 'loginForm', 'registrationForm', 'questionnaire', 'command', 'layout', 'resizable', 'sidebar']);

function receive(event: MessageEvent) {
  if (event.source !== window.parent || event.origin !== window.location.origin || event.data?.type !== 'alma:canvas-settings') return;
  settings.value = event.data.settings;
}

function syncSettings(event: Event) {
  settings.value = (event as CustomEvent<CanvasSettings>).detail;
}

onMounted(() => {
  window.addEventListener('alma:canvas-settings', syncSettings);
  window.addEventListener('message', receive);
  window.parent.postMessage({ type: 'alma:canvas-ready' }, window.location.origin);
});
onBeforeUnmount(() => {
  window.removeEventListener('alma:canvas-settings', syncSettings);
  window.removeEventListener('message', receive);
});
</script>

<template>
  <MaterialExample v-if="settings.mode === 'materials'" :config="settings.surfaceMaterials" :mode="settings.colorMode" />
  <AlmaThemeProvider v-else :overrides="settings.surfaceMaterials" :mode="settings.colorMode" :data-theme="undefined" style="display:contents">
  <div v-if="settings.facetPreview" class="facet-preview" inert>
    <CompositionPreview item-id="facet-preview" v-bind="settings.facetPreview" />
  </div>
  <ProductCanvas :key="settings.product?.sheets[0].id" v-else-if="settings.mode === 'canvas' && settings.product" :scene="settings.product" @action="sendAction" />
  <StateMatrices v-else-if="settings.mode === 'matrices' && settings.product?.matrix" :scene="settings.product" @action="sendAction" />
  <BrandDocumentation v-else-if="settings.mode === 'docs' && settings.product" :scene="settings.product" @action="sendAction" />
  <main v-else class="system-canvas" data-preview-canvas>
    <section v-for="{ group, entries } in groups" :key="group" class="canvas-group" :aria-label="group">
      <Text as="h2" variant="title-md">{{ group }}</Text>
      <div class="canvas-grid">
        <article v-for="entry in entries" :key="entry.id" class="canvas-tile component-preview-tile" :class="{ 'canvas-wide-tile': large.has(entry.id) }" :data-component-id="entry.id">
          <header v-if="settings.mode === 'kit'" class="kit-tile-header">
            <h3><button type="button" :aria-label="'Open ' + entry.label" @click="sendAction({ kind: 'openKit', component: entry.id })">
              {{ entry.label }} <span aria-hidden="true">Open →</span>
            </button></h3>
            <button type="button" :aria-label="'Add ' + entry.label + ' to Product DS'" title="Add to Product DS"
              @click="sendAction({ kind: 'insertKit', component: entry.id })">+ Product DS</button>
          </header>
          <Text v-else as="h3" variant="label-md" color="secondary">{{ entry.label }}</Text>
          <div class="canvas-specimen"><CatalogExample :id="entry.id" /></div>
        </article>
      </div>
    </section>
    <section v-if="showWorkspace || compositions.length" class="canvas-group" aria-label="Compositions">
      <Text as="h2" variant="title-md">Compositions</Text>
      <div class="canvas-grid">
        <article v-if="showWorkspace" class="canvas-tile canvas-workspace" data-composition="workspace">
          <Text as="h3" variant="label-md" color="secondary">Workspace</Text>
          <WorkspaceComposition />
        </article>
        <article v-for="recipe in compositions" :key="recipe.owner" class="canvas-tile" :data-composition="recipe.owner">
          <Text as="h3" variant="label-md" color="secondary">{{ recipe.owner[0].toUpperCase() + recipe.owner.slice(1) }}</Text>
          <div class="canvas-specimen"><CompositionSample :recipe="recipe" /></div>
        </article>
      </div>
    </section>
    <Text v-if="!groups.length && !compositions.length && !showWorkspace" as="p" color="secondary">No matching examples</Text>
  </main>
  </AlmaThemeProvider>
</template>

<style lang="scss">
@use '../../../../../../../packages/tokens/scss/prefix' as *;

:root:has(.system-canvas) {
  background: var(--#{$prefix}-color-canvas-bg);
  color: var(--#{$prefix}-color-text-primary-fg);
}
body { margin: 0; }
.facet-preview {
  min-height: 100dvh; display: grid; grid-template-columns: minmax(0, 1fr); align-content: center;
  background: var(--#{$prefix}-color-canvas-bg); color: var(--#{$prefix}-color-text-primary-fg);
}
.facet-preview .composition-preview { padding: 12px; }
.system-canvas {
  display: grid;
  gap: var(--#{$prefix}-sizing-spacing-9);
  padding: var(--#{$prefix}-sizing-spacing-9);
  min-width: 0;
}
.canvas-group { display: grid; gap: var(--#{$prefix}-sizing-spacing-9); min-width: 0; }
.canvas-group h2, .canvas-tile > h3 { margin: 0; }
.kit-tile-header {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 6px;
  align-items: center;
  h3 { margin: 0; font-size: 14px; }
  h3 span { margin-inline-start: 6px; font-size: 12px; font-weight: 500; color: var(--#{$prefix}-color-text-secondary-fg); }
  button {
    cursor: pointer;
    background: transparent;
    border: 0;
    padding: 5px 0;
    color: inherit;
    font: inherit;
    &:hover { text-decoration: underline; }
  }
  > button { font-size: 12px; color: var(--#{$prefix}-color-text-secondary-fg); }
}
.canvas-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, calc(var(--#{$prefix}-sizing-size-9) * 5)), 1fr));
  gap: var(--#{$prefix}-sizing-spacing-9);
  align-items: stretch;
}
.canvas-tile {
  display: flex;
  flex-direction: column;
  gap: var(--#{$prefix}-sizing-spacing-9);
  padding: var(--#{$prefix}-sizing-spacing-9);
  min-width: 0;
  background: var(--#{$prefix}-color-page-bg);
  border: var(--#{$prefix}-sizing-strokewidth-2) solid var(--#{$prefix}-color-separator-default-border);
  border-radius: var(--#{$prefix}-sizing-radius-4);
}
.canvas-specimen {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: calc(var(--#{$prefix}-sizing-size-9) * 2);
  min-width: 0;
  flex: 1;
}
.canvas-specimen > .example-content { width: 100%; }
.canvas-workspace { grid-column: 1 / -1; }
@media (min-width: 720px) {
  .canvas-wide-tile { grid-column: span 2; }
}
</style>
