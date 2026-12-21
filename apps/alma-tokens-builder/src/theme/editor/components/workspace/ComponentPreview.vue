<script setup lang="ts">
import { computed, ref, useId } from 'vue';
import { ArrowForward, Swatch, Tabs } from '@alma-tokens/ds-vue';
import api from 'virtual:alma-component-api';
import { semanticAxes, SEMANTIC_AXES } from '../../../semanticPath';
import { useThemeBuilderStore } from '../../store';
import { colorSwatchValue, formatTokenValue } from '../../tokenAuthoring';
import { useTokenAuthoring } from '../../useTokenAuthoring';
import { catalogEntries, intentLabel } from '../../workbench/catalog/entries';
import { catalogTokenPaths, linkedSurface } from '../../workbench/componentLinks';
import SurfaceStateMatrix from '../token-editor/SurfaceStateMatrix.vue';
import ComponentSourcePreview from './ComponentSourcePreview.vue';
import type { PreviewSelection } from './types';

const props = defineProps<{ selection?: PreviewSelection }>();
const store = useThemeBuilderStore();
const catalog = useTokenAuthoring();
const tab = ref('theme');
const tabs = [{ value: 'theme', label: 'Theme' }, { value: 'geometry', label: 'Geometry' }, { value: 'code', label: 'Code' }];
const panelId = useId() + '-component-preview';
const ids = { trigger: (value: string) => panelId + '-' + value };
const entry = computed(() => catalogEntries.find(row => row.id === props.selection?.entity));
const density = computed(() => props.selection?.density ?? store.config.axes!.selection.density);
const dependencies = computed(() => props.selection?.specimen?.dependencies ?? []);
const surface = computed(() => linkedSurface(dependencies.value));
const surfaceLabel = computed(() => {
  const { intent, treatment, prominence } = semanticAxes(surface.value ?? '');
  return [intent, treatment, prominence].filter(Boolean).join(' · ');
});
const paths = computed(() => catalogTokenPaths(store.generated));

function compactPath(path: string) {
  const parts = path.split('/');
  if (parts[0] !== 'component' && parts[0] !== 'theme') return path;
  return parts.slice(3).filter((part, i, tail) => i === tail.length - 1 || !SEMANTIC_AXES.some(axis => axis === part)).join(' / ');
}
const bindings = computed(() => {
  if (!entry.value) return [];
  if (!entry.value.tokenSpecimen) {
    return (api[entry.value.name].styleTokens ?? []).flatMap(name => {
      const path = paths.value.get(name);
      return path ? [{ path, label: compactPath(path) }] : [];
    });
  }
  // The renderer can replace a property, e.g. a full radius supersedes the size radius.
  const active = new Map<string, { path: string; label: string }>();
  for (const dep of dependencies.value) {
    if (dep.source !== 'token' || dep.slot === 'stage') continue;
    if (surface.value && dep.slot === 'root' && ['background', 'color', 'borderColor'].includes(dep.property)) continue;
    const label = (dep.slot === 'root' ? '' : intentLabel(dep.slot) + ' · ') + intentLabel(dep.property);
    active.set(dep.slot + '/' + dep.property, { path: dep.path, label });
  }
  return [...active.values()];
});
const rows = computed(() => {
  const theme = tab.value === 'theme';
  const mode = theme ? store.previewMode : density.value;
  return bindings.value.flatMap(({ path, label }) => {
    const token = catalog.index.value.get(path);
    if (!token || token.type !== (theme ? 'color' : 'dimension') || path.startsWith('effect/')) return [];
    const value = catalog.resolved(path, mode);
    const reference = token.references?.[mode] || token.references?.reference;
    const target = reference?.startsWith('component/default/archetypes/') ? reference : path;
    const detail = [compactPath(target), reference && compactPath(reference)]
      .filter((text, i, all) => text && text !== label && all.indexOf(text) === i).join(' · ');
    return [{ label, path, target, detail,
      value: formatTokenValue(value, theme ? '' : 'px'), swatch: colorSwatchValue(value) }];
  });
});
function navigate(path: string) {
  window.dispatchEvent(new CustomEvent('alma:token-navigate', { detail: { path } }));
}
</script>

<template>
  <section class="component-preview" aria-label="Component parameters">
    <Tabs v-model="tab" :items="tabs" label="Component preview sections" list-only :panel-id="panelId" :ids="ids" class="component-tabs" />
    <div :id="panelId" :aria-labelledby="ids.trigger(tab)" role="tabpanel" class="component-pane">
      <ComponentSourcePreview v-if="tab === 'code'" :selection="selection" />
      <div v-else-if="entry" :key="entry.id + tab" class="parameters">
        <header>
          <strong>{{ entry.label }}</strong>
          <span>{{ tab === 'theme' ? store.previewAppearance : density + ' density' }}</span>
        </header>
        <template v-if="tab === 'theme' && surface">
          <button class="surface-link" type="button" :title="surface" @click="navigate(surface)">
            Surface · {{ surfaceLabel }} <ArrowForward aria-hidden="true" />
          </button>
          <small>Changes apply to all components using these theme settings.</small>
          <SurfaceStateMatrix :mode="store.previewMode" :linked-surface="surface"
            :active-state="selection?.specimen?.state" :show-base="false" />
        </template>
        <p v-if="!entry.tokenSpecimen && rows.length">Token references in the component styles</p>
        <button v-for="row in rows" :key="row.label + row.path" type="button" class="token-link"
          :data-linked-token="row.path" :title="row.target" @click="navigate(row.target)">
          <span>{{ row.label }}<small v-if="row.detail">{{ row.detail }}</small></span>
          <Swatch v-if="row.swatch" :hex="row.swatch.hex" :alpha="row.swatch.alpha" size="sm" :interactive="false" />
          <code>{{ row.value }}</code>
          <ArrowForward aria-hidden="true" />
        </button>
        <p v-if="!rows.length && !(tab === 'theme' && surface)">No linked {{ tab }} tokens for {{ entry.label }}.</p>
      </div>
    </div>
  </section>
</template>

<style scoped lang="scss">
@use '../token-editor/tokenEditorLayout' as layout;
.component-preview, .component-pane {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-width: 0;
  min-height: 0;
  background: var(--workspace-bg);
}
.component-tabs { @include layout.section-tabs; flex: none; margin: 12px; }
.parameters { overflow: auto; padding: 0 14px 16px; container: editor / inline-size; font-size: 13px; }
header, button { display: flex; align-items: center; gap: 8px; }
header { justify-content: space-between; padding-block: 6px 10px; }
header span, small, p { color: var(--workspace-muted); font-size: 12px; }
button {
  width: 100%; text-align: left; color: inherit; font: inherit;
  background: none; border: 0; padding: 10px 4px; cursor: pointer;
  &:hover { background: var(--workspace-hover); }
  &:focus-visible { outline-offset: -2px; }
  > :deep(svg) { width: 15px; height: 15px; flex: none; color: var(--workspace-muted); }
}
.surface-link { justify-content: space-between; }
@container editor (max-width: 540px) {
  .parameters :deep(.surface-state-pattern__tones) {
    display: grid;
    grid-auto-flow: column;
    grid-template-rows: auto repeat(6, minmax(28px, auto));
    grid-template-columns: 58px repeat(3, minmax(0, 1fr));
    align-items: center;
    gap: 6px;
    min-width: 300px;
    :is(thead, tbody, tr) { display: contents; }
    th:first-child { width: auto; }
    th { overflow-wrap: anywhere; }
    td { min-width: 0; }
  }
}
.token-link {
  border-top: 1px solid var(--workspace-border);
  > span:first-child { flex: 1; overflow-wrap: anywhere; }
  small { display: block; margin-top: 4px; }
  code { font-size: 12px; max-width: 45%; overflow-wrap: anywhere; }
}
</style>
