<script setup lang="ts" generic="T">
import { computed, nextTick, reactive, ref, watch } from 'vue';
import { Button, VirtualList, type VirtualListHandle } from '@alma-tokens/ds-vue';
import { flattenMatrix, matrixBranchIds, type MatrixNode, type MatrixLine } from '../../token-matrix';

const props = defineProps<{
  nodes: MatrixNode<T>[];
  selected?: string;
  searching?: boolean;
  grouped?: boolean;
  scrollTarget?: HTMLElement | null;
  measurementKey?: string | number;
  estimatedLeafSize?: number;
}>();
const emit = defineEmits<{ activate: [path: string] }>();
const expanded = reactive(new Set<string>());
const list = ref<VirtualListHandle>();
const tree = ref<HTMLElement>();

const hasBranches = computed(() => props.nodes.some(node => node.children.length));
const branchIds = computed(() => matrixBranchIds(props.nodes));
const lines = computed(() => {
  if (!props.grouped) return flattenMatrix(props.nodes, props.searching ? new Set(branchIds.value) : expanded);
  const rows: MatrixLine<T>[] = [];
  function visit(node: MatrixNode<T>) {
    const leaves = node.children.filter(child => !child.children.length);
    if (leaves.length) {
      rows.push({ node, depth: 0, branch: true });
      for (const leaf of leaves) rows.push({ node: leaf, depth: 0, branch: false });
    }
    for (const child of node.children) if (child.children.length) visit(child);
  }
  for (const node of props.nodes) {
    if (node.children.length) visit(node);
    else rows.push({ node, depth: 0, branch: false });
  }
  return rows;
});
const visibleBranches = computed(() => lines.value.filter(line => line.branch));
const lineKey = (line: MatrixLine<T>) => line.node.id;
const estimate = (line: MatrixLine<T>) => line.branch ? (props.grouped ? 46 : 36) : (props.estimatedLeafSize ?? (props.grouped ? 54 : 130));
const pinnedKeys = computed(() => props.selected ? [props.selected] : []);
const measurementKey = computed(() => `${!!props.grouped}:${props.measurementKey ?? ''}`);

function stickyInset() {
  const header = tree.value?.previousElementSibling;
  return header instanceof HTMLElement && getComputedStyle(header).position === 'sticky'
    ? header.getBoundingClientRect().height
    : 0;
}

async function treeKeys(event: KeyboardEvent) {
  const target = event.target as HTMLElement;
  if (!target.matches('.matrix-branch>button') || !['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
  const path = target.closest<HTMLElement>('[data-matrix-path]')?.dataset.matrixPath;
  if (!path) return;
  event.preventDefault();
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    if (event.key === 'ArrowLeft') expanded.delete(path);
    else expanded.add(path);
    return;
  }
  const branches = visibleBranches.value;
  const index = branches.findIndex(line => line.node.id === path);
  const next = event.key === 'Home' ? 0 : event.key === 'End' ? branches.length - 1
    : Math.max(0, Math.min(branches.length - 1, index + (event.key === 'ArrowDown' ? 1 : -1)));
  const branch = branches[next];
  if (!branch) return;
  const element = await list.value?.scrollToKey(branch.node.id, { inset: stickyInset() });
  element?.querySelector<HTMLButtonElement>('.matrix-branch>button')?.focus({ preventScroll: true });
}

function toggle(path: string) {
  if (expanded.has(path)) expanded.delete(path);
  else expanded.add(path);
}
function expandAll() {
  for (const path of branchIds.value) expanded.add(path);
}

let initialized = false;
watch(() => props.nodes, nodes => {
  if (!initialized) for (const node of nodes) expanded.add(node.id);
  initialized = true;
}, { immediate: true });

watch(() => props.selected, async path => {
  if (!path) return;
  for (const branch of branchIds.value) if (path.startsWith(branch + '/')) expanded.add(branch);
  await nextTick();
  await list.value?.scrollToKey(path, { inset: stickyInset() });
}, { immediate: true });
</script>

<template>
  <div ref="tree" class="token-tree-table" @keydown="treeKeys">
    <div v-if="!grouped && hasBranches" class="matrix-tools">
      <Button size="sm" intent="action" treatment="transparent" @click="expandAll">Expand all</Button>
      <Button size="sm" intent="action" treatment="transparent" @click="expanded.clear()">Collapse all</Button>
      <small>{{ lines.length }} visible rows</small>
    </div>
    <VirtualList
      ref="list"
      :items="lines"
      :item-key="lineKey"
      :estimated-size="estimate"
      :scroll-target="scrollTarget"
      :pinned-keys="pinnedKeys"
      :measurement-key="measurementKey"
    >
      <template #default="{ item: line }">
        <div :data-matrix-path="line.node.id" :style="{ '--matrix-depth': Math.min(line.depth, 2) }" @click.capture="emit('activate', line.node.id)">
          <div v-if="line.branch && grouped" class="variable-group-header">
            <span :title="line.node.id"><span>{{ line.node.id.split('/').slice(0, -1).join(' / ') }}<template v-if="line.node.id.includes('/')"> / </template></span><b>{{ line.node.id.split('/').at(-1) }}</b></span>
            <div><slot name="actions" :node="line.node" /></div>
          </div>
          <div v-else-if="line.branch" class="matrix-branch">
            <Button size="sm" intent="action" treatment="transparent" type="button" :aria-expanded="expanded.has(line.node.id)" :title="line.node.id" @click="toggle(line.node.id)">{{ expanded.has(line.node.id) ? '▾' : '▸' }} {{ line.node.label }}</Button>
            <slot name="actions" :node="line.node" />
          </div>
          <slot v-else name="leaf" :node="line.node" />
        </div>
      </template>
    </VirtualList>
    <p v-if="!lines.length" class="matrix-empty">No tokens match this selection.</p>
  </div>
</template>

<style scoped lang="scss">
.variable-group-header {
 display: flex; align-items: center; justify-content: space-between; gap: 12px;
 min-height: 46px; padding: 12px 10px; border-bottom: 1px solid var(--workspace-border);
 background: var(--workspace-hover); font-size: 12px; line-height: 18px; color: var(--workspace-muted);
 > span { min-width: 0; overflow-wrap: anywhere; }
 b { font-weight: 500; color: var(--workspace-text); }
 > div { display: flex; align-items: center; gap: 4px; flex: none; }
}
</style>
