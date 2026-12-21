<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue';
import { openSearchPanel } from '@codemirror/search';
import { EditorView } from '@codemirror/view';
import { Button, CheckIcon, CrossIcon, FullScreenIcon, IconButton, SearchIcon } from '@alma-tokens/ds-vue';
import { useThemeBuilderStore } from '../store';
import { tokenCode, type Problem, type TokenEdit } from './tokenCode';
import { tokenEditorState } from './tokenCodeMirror';

const props = defineProps<{ open: boolean; failed: boolean }>();
const emit = defineEmits<{ close: []; dirty: [value: boolean]; preview: [edit: TokenEdit | undefined] }>();
const store = useThemeBuilderStore();
const project = computed(() => tokenCode(store.config));
const baseline = shallowRef(project.value);
const host = ref<HTMLDivElement>();
const panel = ref<HTMLElement>();
const height = ref(42);
const expanded = ref(false);
const dirty = ref(false);
const problems = shallowRef<Problem[]>([]);
const edit = shallowRef<TokenEdit>();
const count = ref(0);
const changed = computed(() => baseline.value.text !== project.value.text);
const preview = computed(() => changed.value ? undefined : edit.value);
const modifier = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl';
let view: EditorView;

watch(preview, patch => emit('preview', patch));
watch(dirty, value => emit('dirty', value));
watch([changed, dirty], ([stale, editing]) => {
  if (stale && !editing) reload();
});
watch(() => props.open, open => {
  if (open) nextTick(() => { view.requestMeasure(); view.focus(); });
});

function state(anchor = 0) {
  return tokenEditorState(baseline.value, (text, result) => {
    dirty.value = text !== baseline.value.text;
    problems.value = result.problems;
    count.value = result.count;
    edit.value = result.apply;
  }, apply, anchor);
}
onMounted(() => {
  view = new EditorView({ state: state(), parent: host.value });
  view.focus();
});
onBeforeUnmount(() => view.destroy());

function reload() {
  baseline.value = project.value;
  dirty.value = false;
  problems.value = [];
  edit.value = undefined;
  count.value = 0;
  const top = view.scrollDOM.scrollTop;
  view.setState(state(view.state.selection.main.head));
  view.scrollDOM.scrollTop = top;
}
function apply() {
  const patch = preview.value;
  if (!patch || props.failed) return;
  store.editTokens(() => patch(store.config));
  reload();
}
function jump(line: number) {
  const pos = view.state.doc.line(Math.min(line, view.state.doc.lines)).from;
  view.dispatch({ selection: { anchor: pos }, effects: EditorView.scrollIntoView(pos, { y: 'start', yMargin: 8 }) });
  view.focus();
}
function jumpGroup(event: Event) {
  const select = event.target as HTMLSelectElement;
  const label = select.value;
  const index = view.state.doc.toString().split('\n').indexOf('// ' + label);
  jump(index >= 0 ? index + 1 : baseline.value.groups.find(group => group.label === label)!.line);
  select.value = '';
}
function resize(value: number) {
  height.value = Math.max(25, Math.min(75, Math.round(value)));
}
function drag(event: PointerEvent) {
  if (!(event.currentTarget as HTMLElement).hasPointerCapture(event.pointerId)) return;
  const box = panel.value!.parentElement!.getBoundingClientRect();
  resize((box.bottom - event.clientY) / box.height * 100);
}
function keydown(event: KeyboardEvent) {
  // Keep code editing and search shortcuts out of the canvas and workspace.
  event.stopPropagation();
  if (!event.defaultPrevented && !event.isComposing && event.key === 'Escape') emit('close');
}
</script>

<template>
  <section ref="panel" class="token-code" aria-label="Token code editor" :class="{ expanded: expanded && open }"
    :style="{ height: expanded ? undefined : height + '%' }" @keydown="keydown">
    <div v-if="!expanded" class="resize" role="separator" aria-label="Resize token editor" tabindex="0"
      aria-orientation="horizontal" :aria-valuemin="25" :aria-valuemax="75" :aria-valuenow="height"
      @pointerdown.prevent="($event.currentTarget as HTMLElement).setPointerCapture($event.pointerId)" @pointermove="drag"
      @keydown.up.prevent="resize(height + 5)" @keydown.down.prevent="resize(height - 5)"
      @keydown.home.prevent="resize(25)" @keydown.end.prevent="resize(75)" />
    <header>
      <select aria-label="Jump to token group" @change="jumpGroup">
        <option value="" disabled selected>Jump to…</option>
        <option v-for="item in baseline.groups" :key="item.label">{{ item.label }}</option>
      </select>
      <IconButton size="sm" intent="action" treatment="transparent" label="Find tokens" @click="openSearchPanel(view)"><SearchIcon /></IconButton>
      <span v-if="count && !problems.length && !changed" class="changes">{{ count }} {{ count === 1 ? 'change' : 'changes' }} · Preview only</span>
      <Button class="revert" size="sm" intent="action" treatment="transparent" :disabled="!dirty" @click="reload">Revert</Button>
      <Button size="sm" intent="accent" :disabled="!preview || failed" :title="modifier + ' + Enter'" @click="apply">Apply</Button>
      <IconButton size="sm" intent="action" treatment="transparent" :label="expanded ? 'Restore split view' : 'Expand token editor'"
        :pressed="expanded" @click="expanded = !expanded"><FullScreenIcon /></IconButton>
      <IconButton size="sm" intent="action" treatment="transparent" label="Close token editor" @click="emit('close')"><CrossIcon /></IconButton>
    </header>
    <div ref="host" class="editor" />
    <footer role="status">
      <span v-if="changed" class="error">Project tokens changed. Revert to reload.</span>
      <button v-else-if="problems.length" class="error" @click="jump(problems[0].line)">
        Line {{ problems[0].line }} · {{ problems[0].message }}
      </button>
      <span v-else-if="failed" class="error">Token generation failed</span>
      <span v-else class="ok"><CheckIcon />No problems</span>
      <span class="hint"><kbd>Alt</kbd> <kbd>↑</kbd> <kbd>↓</kbd> adjusts · <kbd>Ctrl</kbd> <kbd>Space</kbd> suggests · <kbd>{{ modifier }}</kbd> <kbd>Enter</kbd> applies</span>
    </footer>
  </section>
</template>

<style scoped lang="scss">
@use "../../../../../../packages/tokens/scss/prefix" as *;
.token-code {
  position: relative;
  display: flex;
  flex: none;
  flex-direction: column;
  min-height: 156px;
  min-width: 0;
  container-type: inline-size;
  background: var(--workspace-bg);
  color: var(--workspace-text);
  --code-muted: color-mix(in srgb, var(--workspace-muted), var(--workspace-text) 20%);
  font-size: 12px;
  border-top: 1px solid var(--workspace-border);
  &.expanded { flex: 1; }
}
.resize {
  position: absolute;
  z-index: 3;
  inset: -5px 0 auto;
  height: 10px;
  cursor: row-resize;
  touch-action: none;
  &::after {
    content: '';
    display: block;
    margin: 3px auto;
    width: 40px;
    height: 4px;
    border-radius: 2px;
    background: var(--workspace-border);
  }
  &:hover::after, &:focus-visible::after { background: var(--workspace-muted); }
}
header, footer, .ok { display: flex; align-items: center; gap: 4px; }
header { padding: 6px 12px; border-bottom: 1px solid var(--workspace-border); }
select {
  width: 170px;
  min-width: 0;
  border: 0;
  border-radius: 6px;
  background: var(--workspace-control);
  color: inherit;
  font-size: 13px;
  padding: 6px;
}
.revert { margin-left: auto; }
footer {
  justify-content: space-between;
  padding: 5px 12px;
  min-height: 28px;
  border-top: 1px solid var(--workspace-border);
  background: var(--workspace-panel);
}
.changes, footer { color: var(--code-muted); }
.ok svg { width: 14px; height: 14px; }
.error {
  padding: 0;
  font: inherit;
  background: none;
  border: none;
  color: var(--#{$prefix}-color-text-error-fg);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
button.error:hover { text-decoration: underline; }
.hint { flex: none; }
kbd {
  font: inherit;
  color: var(--workspace-text);
  border: 1px solid var(--workspace-border);
  background: var(--workspace-bg);
  border-radius: 4px;
  padding-inline: 4px;
}
.editor { flex: 1; min-height: 0; }
.editor :deep(.cm-editor) {
  height: 100%;
  font-size: 14px;
  &.cm-focused { outline: none; }
  .cm-scroller {
    font-family: 'Geist Mono Variable', ui-monospace, monospace;
    line-height: 1.6;
    overscroll-behavior: contain;
  }
  .cm-content { caret-color: var(--workspace-text); padding-block: 10px; }
  .cm-line { padding-inline: 12px; color: var(--code-muted); }
  .cm-gutters, .cm-panels, .cm-tooltip {
    color: var(--code-muted);
    background: var(--workspace-panel);
    border-color: var(--workspace-border);
  }
  .cm-lineNumbers .cm-gutterElement { padding-inline: 12px; min-width: 5ch; }
  .cm-activeLine, .cm-activeLineGutter { background: var(--workspace-hover); }
  .cm-activeLineGutter { color: var(--workspace-text); }
  .problem { background: color-mix(in srgb, var(--#{$prefix}-color-text-error-fg) 10%, transparent); }
  .cm-panel { font-size: 12px; }
  .cm-panel input, .cm-panel button { color: var(--workspace-text); background: var(--workspace-bg); border-color: var(--workspace-border); }
  .cm-tooltip-autocomplete ul li[aria-selected] { background: var(--workspace-control); color: var(--workspace-text); }
  // Keep declarations distinguishable even when the project maps several syntax roles to one palette.
  .keyword { color: light-dark(color-mix(in oklch, var(--#{$prefix}-color-role-action-550), var(--#{$prefix}-color-role-accent-500)), var(--#{$prefix}-color-role-action-200)); }
  .type { color: light-dark(var(--#{$prefix}-color-role-custom-700), var(--#{$prefix}-color-role-custom-300)); }
  .variable { color: light-dark(color-mix(in oklch, var(--#{$prefix}-color-role-warning-800) 76%, var(--#{$prefix}-color-role-danger-600)), var(--#{$prefix}-color-role-warning-200)); }
  .number { color: light-dark(color-mix(in oklch, var(--#{$prefix}-color-role-danger-600) 65%, var(--#{$prefix}-color-role-warning-750)), var(--#{$prefix}-color-role-danger-200)); }
  .string { color: light-dark(var(--#{$prefix}-color-role-success-650), var(--#{$prefix}-color-role-success-300)); }
  .comment { color: var(--code-muted); }
}
@container (width < 640px) {
  .changes, .hint { display: none; }
  header { gap: 0; padding-inline: 4px; }
  .editor :deep(.cm-editor) {
    font-size: 12px;
    .cm-lineNumbers .cm-gutterElement { padding-inline: 6px; }
    .cm-line { padding-inline: 6px; }
  }
}
@container (width < 420px) {
  .editor :deep(.cm-editor) {
    .cm-line { padding-left: 20px; text-indent: -14px; }
  }
}
</style>
