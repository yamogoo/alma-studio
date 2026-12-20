<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { CodeIcon, FolderIcon, Icon, TextIcon } from '@alma-tokens/ds-vue';
import type { ExampleFile } from './workspaceFiles';

// Tree recipe: Item geometry + Indicator/Icon + Stack, with Surface appearance.
// The consumer owns the hierarchy, roving focus and expanded/selected states.
interface TreeNode {
  path: string;
  label: string;
  folder: boolean;
  children: TreeNode[];
}
interface TreeRow extends TreeNode {
  level: number;
  parent: string;
  position: number;
  count: number;
}

const props = withDefaults(defineProps<{
  files: readonly ExampleFile[];
  active: string;
  expandAll?: boolean;
  modified?: readonly string[];
}>(), { modified: () => [] });
const emit = defineEmits<{ open: [path: string] }>();
const root = ref<HTMLElement>();
const expanded = ref(new Set(['alma-tokens', 'alma', 'alma/icons', 'alma/node_modules', 'alma/icons/client/src', 'alma/icons/client/.alma']));
const focused = ref(props.active);

const nodes = computed(() => {
  const roots: TreeNode[] = [];
  for (const file of props.files) {
    const parts = file.path.split('/');
    let branch = roots;
    for (let index = 0; index < parts.length; index++) {
      const label = parts[index]!;
      const path = parts.slice(0, index + 1).join('/');
      let node = branch.find(candidate => candidate.path === path);
      if (!node) {
        node = { path, label, folder: index < parts.length - 1, children: [] };
        branch.push(node);
      }
      branch = node.children;
    }
  }
  return roots;
});

function isExpanded(path: string) { return props.expandAll || expanded.value.has(path); }
const rows = computed(() => {
  const output: TreeRow[] = [];
  function visit(branch: readonly TreeNode[], level: number, parent: string) {
    const sorted = branch;
    for (const [index, node] of sorted.entries()) {
      output.push({ ...node, level, parent, position: index + 1, count: sorted.length });
      if (node.folder && isExpanded(node.path)) visit(node.children, level + 1, node.path);
    }
  }
  visit(nodes.value, 1, '');
  return output;
});
watch(rows, list => {
  if (!list.some(row => row.path === focused.value)) focused.value = list.find(row => row.path === props.active)?.path ?? list[0]?.path ?? '';
}, { immediate: true });
watch(() => props.active, path => {
  if (rows.value.some(row => row.path === path)) focused.value = path;
});

function toggle(row: TreeRow) {
  if (row.folder) {
    const next = new Set(expanded.value);
    if (next.has(row.path)) next.delete(row.path); else next.add(row.path);
    expanded.value = next;
  } else emit('open', row.path);
  focused.value = row.path;
}
async function focus(path: string | undefined) {
  if (!path) return;
  focused.value = path;
  await nextTick();
  [...(root.value?.querySelectorAll<HTMLButtonElement>('[data-tree-path]') ?? [])]
    .find(element => element.dataset.treePath === path)?.focus();
}
function onKey(event: KeyboardEvent, row: TreeRow, index: number) {
  const list = rows.value;
  switch (event.key) {
    case 'ArrowDown': void focus(list[index + 1]?.path); break;
    case 'ArrowUp': void focus(list[index - 1]?.path); break;
    case 'Home': void focus(list[0]?.path); break;
    case 'End': void focus(list.at(-1)?.path); break;
    case 'ArrowRight':
      if (row.folder && !isExpanded(row.path)) toggle(row);
      else if (row.folder) void focus(list[index + 1]?.path);
      break;
    case 'ArrowLeft':
      if (row.folder && isExpanded(row.path) && !props.expandAll) toggle(row);
      else void focus(row.parent);
      break;
    default: return;
  }
  event.preventDefault();
}
</script>

<template>
  <div ref="root" class="file-tree" role="tree" aria-label="Project files" data-recipe="Tree">
    <button
      v-for="(row, index) in rows" :key="row.path" type="button" role="treeitem"
      :data-tree-path="row.path" :data-folder="row.folder || undefined"
      :aria-level="row.level" :aria-posinset="row.position" :aria-setsize="row.count"
      :aria-expanded="row.folder ? isExpanded(row.path) : undefined"
      :aria-selected="row.folder ? undefined : active === row.path"
      :tabindex="focused === row.path ? 0 : -1" :title="row.path"
      :style="{'--tree-depth': row.level - 1}"
      class="file-tree-row"
      @focus="focused = row.path" @click="toggle(row)" @keydown="onKey($event, row, index)"
    >
      <span class="file-tree-disclosure">
        <Icon v-if="row.folder" :name="isExpanded(row.path) ? 'arrow-down' : 'arrow-right'" />
      </span>
      <FolderIcon v-if="row.folder" class="file-tree-glyph" />
      <CodeIcon v-else-if="/\.(vue|ts|scss|json)$/.test(row.label)" class="file-tree-glyph" />
      <TextIcon v-else class="file-tree-glyph" />
      <span class="file-tree-name">{{ row.label }}</span>
      <span v-if="modified.includes(row.path)" class="file-tree-modified" aria-label="Modified">M</span>
    </button>
  </div>
</template>

<style scoped lang="scss">
@use "@alma-tokens/tokens/scss/prefix" as *;

.file-tree { display: grid; align-content: start; gap: 0; }
.file-tree-row {
  display: flex;
  align-items: center;
  width: 100%;
  min-width: 0;
  min-height: var(--#{$prefix}-sizing-archetype-listitem-sm-height);
  gap: var(--#{$prefix}-sizing-archetype-listitem-sm-gap);
  padding-block: 0;
  padding-inline: calc(var(--#{$prefix}-sizing-archetype-listitem-sm-paddinginline) + var(--tree-depth) * var(--#{$prefix}-sizing-spacing-6)) var(--#{$prefix}-sizing-archetype-listitem-sm-paddinginline);
  background: var(--#{$prefix}-color-surface-neutral-transparent-low-default-bg);
  color: var(--#{$prefix}-color-surface-neutral-transparent-low-default-fg);
  border: var(--#{$prefix}-sizing-archetype-separator-default-borderwidth) solid var(--#{$prefix}-color-surface-neutral-transparent-low-default-border);
  border-radius: var(--#{$prefix}-sizing-archetype-listitem-sm-radius);
  font-family: var(--#{$prefix}-typography-body-sm-fontfamily);
  font-size: var(--#{$prefix}-typography-body-sm-fontsize);
  font-weight: var(--#{$prefix}-typography-body-sm-fontweight);
  line-height: var(--#{$prefix}-typography-body-sm-lineheight);
  text-align: start;
  cursor: pointer;
  &:hover {
    background: var(--#{$prefix}-color-surface-neutral-transparent-low-hover-bg);
    color: var(--#{$prefix}-color-surface-neutral-transparent-low-hover-fg);
    border-color: var(--#{$prefix}-color-surface-neutral-transparent-low-hover-border);
  }
  &:active {
    background: var(--#{$prefix}-color-surface-neutral-transparent-low-pressed-bg);
    color: var(--#{$prefix}-color-surface-neutral-transparent-low-pressed-fg);
    border-color: var(--#{$prefix}-color-surface-neutral-transparent-low-pressed-border);
  }
  &[aria-selected='true'] {
    background: var(--#{$prefix}-color-surface-neutral-subtle-low-selected-bg);
    color: var(--#{$prefix}-color-surface-neutral-subtle-low-selected-fg);
    border-color: var(--#{$prefix}-color-surface-neutral-subtle-low-selected-border);
  }
  &:focus-visible {
    position: relative;
    outline: var(--#{$prefix}-sizing-archetype-accessibility-focusring-borderwidth) solid var(--#{$prefix}-color-accessibility-focusring-border);
    outline-offset: var(--#{$prefix}-sizing-archetype-accessibility-focusring-offset);
  }
}
.file-tree-disclosure, .file-tree-glyph {
  flex: none;
  inline-size: max(var(--#{$prefix}-sizing-archetype-icon-md-size), var(--#{$prefix}-sizing-archetype-icon-sm-size));
  block-size: max(var(--#{$prefix}-sizing-archetype-icon-md-size), var(--#{$prefix}-sizing-archetype-icon-sm-size));
  display: grid; place-items: center;
}
.file-tree-disclosure :deep(svg) { width: 100%; height: 100%; }
.file-tree-name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.file-tree-modified { margin-inline-start: auto; color: var(--#{$prefix}-color-text-accent-fg); }
</style>
