<script setup lang="ts">
import {useWorkspaceTheme} from '../workspaceTheme';
import { computed, nextTick, ref, watch } from 'vue';
import { Button, Field, IconButton, Menu, SearchInput, Section, SegmentedControl, Select, Text } from '@alma-tokens/ds-vue';
import { useFontCatalog } from '../fontCatalog';
import { useThemeBuilderStore } from '../store';
import { typographyRoleLabel, typographyRoleOrder, typographyRowLabel, useTypographyWorkspace } from '../typographyWorkspace';
import { appearancePath } from '../tokenArchitecture';
import type { TypographyCalibration, TypographyRow } from '../domain';
import DependencyInspector from '../components/token-editor/DependencyInspector.vue';
import DocumentationTabs from '../documentation/DocumentationTabs.vue';
import { typographyDocumentation } from '../documentation/tokenDocumentation';

defineProps<{ workspace?: boolean }>();
const workspaceTheme = useWorkspaceTheme();
const store = useThemeBuilderStore();
const editor = useTypographyWorkspace();
const fonts = useFontCatalog();
void fonts.load();
const content = ref<HTMLElement>();
const query = ref('');
const selectedRole = ref('display');
const previewPath = ref('');
const inspected = ref('');
const editorSection = ref('setup');

const groups = computed(() => {
  const allRows = store.generated.typography;
  const available = [...new Set(allRows.map(row => row.role))];
  const order = [...typographyRoleOrder.filter(role => available.includes(role)), ...available.filter(role => !typographyRoleOrder.includes(role))];
  const search = query.value.trim().toLowerCase();
  return order.map(role => ({
    id: role,
    label: typographyRoleLabel(role),
    rows: allRows.filter(row => row.role === role && (!search || [typographyRowLabel(row), row.id, row.fontFamily].some(value => value.toLowerCase().includes(search)))),
  })).filter(group => group.rows.length);
});
const activeRole = computed(() => groups.value.some(group => group.id === selectedRole.value) ? selectedRole.value : groups.value[0]?.id ?? '');
const activeRows = computed(() => groups.value.find(group => group.id === activeRole.value)?.rows ?? []);
const documentation = computed(() => typographyDocumentation(activeRole.value, typographyRoleLabel(activeRole.value), store.generated.typography.filter(row => row.role === activeRole.value).map(row => row.id)));
const lightDark = computed(() => {
  const modes = store.appearanceOptions.filter(option => option.value === 'light' || option.value === 'dark');
  const selected = store.appearanceOptions.find(option => option.value === store.previewAppearance);
  return selected && !modes.some(option => option.value === selected.value) ? [...modes, selected] : modes;
});
const extraAppearances = computed(() => store.appearanceOptions.filter(option => option.value !== 'light' && option.value !== 'dark'));
function selectAppearance(value: string) {
  if (store.appearanceOptions.some(option => option.value === value)) void workspaceTheme.selectAppearance(value);
}

function previewStyle(row: TypographyRow) {
  const fallback = row.role === 'code' ? 'ui-monospace, SFMono-Regular, Consolas, monospace' : 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  const bundledFamily = row.fontFamily === "Geist" || row.fontFamily === "Geist Mono"
    ? `${JSON.stringify(row.fontFamily + " Variable")}, ` : "";
  return {
    fontFamily: `${bundledFamily}${JSON.stringify(row.fontFamily)}, ${fallback}`,
    fontSize: `${row.fontSize}px`,
    lineHeight: `${row.lineHeight}px`,
    fontWeight: row.fontWeight,
    letterSpacing: `${row.letterSpacing}px`,
  };
}
const surfaceStyle = computed(() => {
  if (store.previewMode === 'light') return {};
  const find = (path: string) => store.generated.canonicalTheme.find(token => appearancePath(token) === path)?.[`${store.previewMode}Hex`];
  return {
    background: find('theme/default/archetypes/page/background') ?? 'var(--workspace-panel)',
    color: find('theme/default/archetypes/text/primary/foreground') ?? 'var(--workspace-text)',
  };
});
const modified = (row: TypographyRow, key: keyof TypographyCalibration) => store.config.typography.calibration?.[row.id]?.[key] !== undefined;

function roleElement(role: string) {
  return Array.from(content.value?.querySelectorAll<HTMLElement>('[data-typography-role]') ?? []).find(item => item.dataset.typographyRole === role);
}
async function changeSection(value: string) {
  const role = activeRole.value;
  editorSection.value = value;
  await nextTick();
  if (value === 'api') content.value?.scrollTo({ top: 0 });
  else roleElement(role)?.scrollIntoView({ block: 'start', behavior: 'instant' });
}
async function navigate(role: string) {
  editorSection.value = 'setup';
  if (!groups.value.some(group => group.id === role)) query.value = '';
  selectedRole.value = role;
  await nextTick();
  roleElement(role)?.scrollIntoView({ block: 'start', behavior: 'instant' });
}
function syncRole() {
  if (!content.value || editorSection.value !== 'setup') return;
  const top = content.value.getBoundingClientRect().top;
  const scrollPadding = parseFloat(getComputedStyle(content.value).scrollPaddingBlockStart) || 0;
  const sections = Array.from(content.value.querySelectorAll<HTMLElement>('[data-typography-role]'));
  const current = sections.findLast(section => section.getBoundingClientRect().top <= top + scrollPadding + 1) ?? sections[0];
  if (current?.dataset.typographyRole) selectedRole.value = current.dataset.typographyRole;
}
function activateRow(row: TypographyRow) {
  selectedRole.value = row.role;
  previewPath.value = row.id;
}
async function reveal(id: string) {
  const row = store.generated.typography.find(item => item.id === id);
  if (!row) return;
  editorSection.value = 'setup';
  query.value = '';
  activateRow(row);
  await nextTick();
  const element = Array.from(content.value?.querySelectorAll<HTMLElement>('[data-workspace-token]') ?? []).find(item => item.dataset.workspaceToken === id);
  element?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
}
watch(query, () => { editorSection.value = 'setup'; content.value?.scrollTo({top: 0}); });
defineExpose({
  preview: computed(() => ({
    path: activeRows.value.some(row => row.id === previewPath.value) ? previewPath.value : activeRows.value[0]?.id,
    paths: activeRows.value.map(row => row.id),
    label: activeRole.value,
    text: editor.specimenText,
  })),
  navigation: computed(() => [...new Set(store.generated.typography.map(row => row.role))].map(id => ({ id, label: typographyRoleLabel(id) }))),
  selection: activeRole,
  navigate,
  reveal,
});
</script>

<template>
  <Section as="div" layout="content" class="tb-view tb-typography">
    <div class="token-editor-layout typography-layout has-archetype-navigation">
      <div class="token-editor-toolbar typography-toolbar">
        <div class="token-editor-search">
          <SearchInput size="sm" v-model="query" shortcut="⌘K" aria-label="Search typography styles" />
        </div>
        <div class="typography-appearance">
          <SegmentedControl :model-value="store.previewAppearance" :items="lightDark" size="md" label="Typography appearance" @update:model-value="selectAppearance" />
          <Menu v-if="extraAppearances.length" :items="extraAppearances" label="Additional typography appearances" @select="selectAppearance(String($event.value))">
            <template #trigger><Button size="sm" intent="action" treatment="transparent" aria-label="Additional typography appearances">+</Button></template>
          </Menu>
        </div>
      </div>
      <nav class="token-editor-navigation token-editor-archetypes typography-styles" aria-label="Typography styles">
        <h2>Styles</h2>
        <Button v-for="group in groups" :key="group.id" class="token-editor-archetype" size="sm" intent="action" treatment="transparent" :aria-current="activeRole === group.id ? 'page' : undefined" @click="navigate(group.id)">{{ group.label }}</Button>
      </nav>
      <div ref="content" class="token-editor-content typography-content" @scroll.passive="syncRole">
        <DocumentationTabs :model-value="editorSection" @update:model-value="changeSection" :documentation="activeRole ? documentation : undefined" label="Typography editor sections" :scroll-on-change="false">
        <Text as="h2" variant="title-md" class="typography-title" :style="{ fontWeight: store.config.typography.weights.semiBold ?? 600 }">Typography</Text>
        <section v-for="group in groups" :key="group.id" :data-typography-role="group.id" :aria-label="group.label + ' styles'">
          <article v-for="row in group.rows" :key="row.id" :data-workspace-token="row.id" class="typography-style-editor" @focusin="activateRow(row)" @click="activateRow(row)">
            <div class="typography-specimen" :data-surface="store.previewMode" :style="{ ...surfaceStyle, ...previewStyle(row) }">{{ editor.specimenText || (row.role === 'subhead' ? typographyRowLabel(row).toUpperCase() : typographyRowLabel(row)) }}</div>
            <div class="typography-row-actions">
              <Button v-if="store.config.typography.calibration?.[row.id]" size="sm" intent="action" treatment="transparent" :aria-label="'Reset ' + typographyRowLabel(row)" @click="editor.resetCalibration(row.id)">Reset style</Button>
              <IconButton size="sm" intent="action" treatment="transparent" :label="'Inspect ' + typographyRowLabel(row)" @click="inspected = row.id">⋯</IconButton>
            </div>
            <div class="typography-style-controls typography-main-metrics">
              <Field label="Font">
                <Select :model-value="row.fontFamily" :items="fonts.options" searchable virtualized creatable search-placeholder="Search fonts" :aria-label="typographyRowLabel(row) + ' font family'" @update:model-value="editor.setCalibration(row.id, 'fontFamily', $event)" />
                <Button v-if="modified(row, 'fontFamily')" class="typography-reset" size="sm" intent="action" treatment="transparent" :aria-label="'Reset ' + typographyRowLabel(row) + ' font family'" @click="editor.resetCalibration(row.id, 'fontFamily')">Reset</Button>
              </Field>
              <Field label="Size">
                <Select :model-value="String(row.fontSize)" :items="editor.metricOptions(row, 'fontSize')" searchable creatable :aria-label="typographyRowLabel(row) + ' font size'" @update:model-value="editor.setCalibration(row.id, 'fontSize', $event)" />
                <Button v-if="modified(row, 'fontSize')" class="typography-reset" size="sm" intent="action" treatment="transparent" :aria-label="'Reset ' + typographyRowLabel(row) + ' font size'" @click="editor.resetCalibration(row.id, 'fontSize')">Reset</Button>
              </Field>
              <Field label="Line Height">
                <Select :model-value="String(row.lineHeight)" :items="editor.metricOptions(row, 'lineHeight')" searchable creatable :aria-label="typographyRowLabel(row) + ' line height'" @update:model-value="editor.setCalibration(row.id, 'lineHeight', $event)" />
                <Button v-if="modified(row, 'lineHeight')" class="typography-reset" size="sm" intent="action" treatment="transparent" :aria-label="'Reset ' + typographyRowLabel(row) + ' line height'" @click="editor.resetCalibration(row.id, 'lineHeight')">Reset</Button>
              </Field>
              <Field label="Weight">
                <Select :model-value="editor.weightOptions(row.fontWeight, row.weightAlias).selected" :items="editor.weightOptions(row.fontWeight, row.weightAlias).items" :aria-label="typographyRowLabel(row) + ' font weight'" @update:model-value="editor.setWeight(row.id, $event)" />
                <Button v-if="modified(row, 'fontWeight')" class="typography-reset" size="sm" intent="action" treatment="transparent" :aria-label="'Reset ' + typographyRowLabel(row) + ' font weight'" @click="editor.resetCalibration(row.id, 'fontWeight')">Reset</Button>
              </Field>
              <Field label="Letter spacing">
                <Select :model-value="String(row.letterSpacing)" :items="editor.metricOptions(row, 'letterSpacing')" searchable creatable :aria-label="typographyRowLabel(row) + ' letter spacing'" @update:model-value="editor.setCalibration(row.id, 'letterSpacing', $event)" />
                <Button v-if="modified(row, 'letterSpacing')" class="typography-reset" size="sm" intent="action" treatment="transparent" :aria-label="'Reset ' + typographyRowLabel(row) + ' letter spacing'" @click="editor.resetCalibration(row.id, 'letterSpacing')">Reset</Button>
              </Field>
            </div>
          </article>
        </section>
        <p v-if="!groups.length" class="matrix-empty">No styles match your search.</p>
        </DocumentationTabs>
      </div>
    </div>
    <DependencyInspector v-if="inspected" :path="inspected" mode="independent" @close="inspected = ''" />
  </Section>
</template>

<style scoped lang="scss">
@use "../../../../../../packages/tokens/scss/prefix" as *;
@use "../../../../../../packages/tokens/scss/foundation/metrics/spacing.scss" as *;
@use "../components/token-editor/tokenEditorLayout" as editorLayout;
@use "../components/workspace/typographyControls" as controls;

@include editorLayout.styles;

.typography-layout {
  @include controls.compact-controls;
}
.typography-layout.has-archetype-navigation {
  grid-template-columns: minmax(0, 1fr) calc(2 * var(--#{$prefix}-sizing-size-9) + var(--#{$prefix}-sizing-size-7));
}
.typography-layout > .token-editor-toolbar { margin-bottom: 0; }
.typography-layout.has-archetype-navigation:not(.is-tree-layout) > .token-editor-content { padding: $spacing-7 $spacing-9 $spacing-9 $spacing-7; }
.typography-content { container-type: size; scroll-padding-block-start: $spacing-12; }
.typography-content [data-typography-role]:last-of-type { min-block-size: 100cqh; }
.typography-title { margin: 0; padding-block: $spacing-11 $spacing-4; }
.typography-styles { padding-inline-end: 0; }
.typography-appearance {
  display: flex;
  align-items: center;
  gap: $spacing-1;
  border-radius: var(--#{$prefix}-sizing-radius-full);
  padding: $spacing-1;
  background: var(--workspace-hover);
}
.typography-appearance :deep(.#{$prefix}-segmented-control) { background: transparent; padding: 0; height: var(--#{$prefix}-sizing-size-6); }
.typography-appearance :deep(.#{$prefix}-button) { min-width: var(--#{$prefix}-sizing-size-7); height: var(--#{$prefix}-sizing-size-6); min-height: var(--#{$prefix}-sizing-size-6); }
.typography-style-editor { position: relative; display: grid; gap: 0; padding: 0; border: 0; min-width: 0; }
.typography-specimen {
  display: flex;
  align-items: flex-start;
  min-block-size: $spacing-12 + $spacing-6 + $spacing-2;
  padding: $spacing-5 0 0;
  border: 0;
  border-radius: 0;
  overflow-wrap: anywhere;
  color: var(--workspace-text);
}
.typography-specimen[data-surface='dark'] { padding-inline: $spacing-4; border-radius: $spacing-4; }
.typography-row-actions {
  position: absolute;
  inset-block-start: $spacing-4;
  inset-inline-end: 0;
  display: flex;
  align-items: center;
  gap: $spacing-2;
  opacity: 0;
  background: var(--workspace-bg);
  border-radius: $spacing-4;
}
.typography-style-editor:hover .typography-row-actions, .typography-style-editor:focus-within .typography-row-actions { opacity: 1; }
.typography-main-metrics {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: $spacing-5;
  padding: $spacing-2 0 $spacing-5;
  overflow: visible;
}
.typography-main-metrics :deep(.#{$prefix}-field) { position: relative; display: grid; align-items: start; gap: $spacing-4; min-width: 0; }
.typography-reset {
  position: absolute;
  inset-block-start: 0;
  inset-inline-end: 0;
  min-height: var(--#{$prefix}-sizing-size-4);
  height: var(--#{$prefix}-sizing-size-4);
  padding: 0 $spacing-2;
  font-size: var(--#{$prefix}-typography-caption-sm-fontsize);
  opacity: 0;
}
.typography-main-metrics :deep(.#{$prefix}-field:hover) .typography-reset,
.typography-main-metrics :deep(.#{$prefix}-field:focus-within) .typography-reset { opacity: 1; }
@container editor (max-width: 840px) {
  .typography-layout.has-archetype-navigation:not(.is-tree-layout) > .token-editor-content { padding-inline: $spacing-4 $spacing-5; }
}
@container editor (max-width: 700px) {
  .typography-main-metrics { grid-template-columns: repeat(3, minmax(0, 1fr)); }
}
@container editor (max-width: 570px) {
  .typography-layout.has-archetype-navigation { grid-template-columns: minmax(0,1fr); grid-template-rows: auto auto minmax(0,1fr); grid-template-areas: 'toolbar' 'navigation' 'body'; }
  .typography-layout.has-archetype-navigation:not(.is-tree-layout) > .token-editor-content { padding-inline: 0; }
  .typography-main-metrics { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .typography-title { padding-block-start: $spacing-5; }
}
</style>
