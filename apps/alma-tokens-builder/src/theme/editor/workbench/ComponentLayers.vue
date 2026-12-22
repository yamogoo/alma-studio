<script setup lang="ts">
import { computed, nextTick, ref, shallowRef, useTemplateRef, watch, watchPostEffect } from 'vue';
import { ComponentIcon, CodeIcon } from '@alma-tokens/ds-vue';
import type { CatalogId } from './catalog/entries';
import { componentLayers, type ComponentLayer } from './componentLayers';

const props = defineProps<{
  id: CatalogId;
  frame: HTMLIFrameElement | null;
  stage?: HTMLElement | null;
  selection?: Element;
}>();
const emit = defineEmits<{ select: [element: Element] }>();
const tree = useTemplateRef('tree');
const ready = ref(false);
const layers = shallowRef<ComponentLayer[]>([]);
const collapsed = ref(new Set<string>());
const active = ref('');
const hover = ref('');
const keys = new WeakMap<Element, number>();
let sequence = 0;

type Row = ComponentLayer & { key: string; depth: number; parent?: string };
const rows = computed(() => {
  const result: Row[] = [];
  function visit(layer: ComponentLayer, depth: number, parent?: string) {
    if (!keys.has(layer.element)) keys.set(layer.element, ++sequence);
    const key = keys.get(layer.element) + '-' + layer.kind + '-' + depth;
    result.push({ ...layer, key, depth, parent });
    if (!collapsed.value.has(key)) layer.children.forEach(child => visit(child, depth + 1, key));
  }
  layers.value.forEach(layer => visit(layer, 1));
  return result;
});
const current = computed(() => rows.value.find(row => row.key === active.value));
const highlighted = computed(() => rows.value.find(row => row.key === hover.value) ?? current.value);
watch([highlighted, () => props.selection], ([row, selection], _, cleanup) => {
  if (!row || row.element === selection) return;
  row.element.setAttribute('data-kit-highlight', '');
  cleanup(() => row.element.removeAttribute('data-kit-highlight'));
});

function reveal(target?: Element) {
  if (!target || current.value?.element === target) return;
  hover.value = '';
  let row = rows.value.find(row => row.element === target);
  // Expand only the collapsed ancestors of the new canvas selection.
  while (!row) {
    const parent = rows.value.find(item => collapsed.value.has(item.key) && item.element.contains(target));
    if (!parent) break;
    collapsed.value.delete(parent.key);
    row = rows.value.find(item => item.element === target);
  }
  active.value = row?.key ?? '';
  if (row) nextTick(() => tree.value?.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' }));
}
watch(() => props.selection, target => reveal(target));

watchPostEffect(cleanup => {
  const { frame, stage, id } = props;
  let disconnect = () => {};
  let pending = 0;
  function connect() {
    disconnect();
    cancelAnimationFrame(pending);
    const host = frame ? frame.contentDocument?.body : stage;
    ready.value = false;
    if (!host) return;
    function refresh() {
      pending = 0;
      const root = host?.querySelector(frame ? '.example-stage' : '.workbench-stage__zoom');
      ready.value = !!root;
      layers.value = root ? componentLayers(root, id) : [];
      if (!current.value) reveal(props.selection);
    }
    const changes = new MutationObserver(() => { if (!pending) pending = requestAnimationFrame(refresh); });
    changes.observe(host, { subtree: true, childList: true, attributes: true,
      attributeFilter: ['hidden', 'aria-hidden', 'data-slot', 'data-part', 'data-outlet', 'data-builtin'] });
    // Observe clicks without consuming them, including in Interact mode.
    const click = (event: MouseEvent) => {
      const el = event.target as Element;
      if (host.contains(el)) reveal(el.closest('svg') ?? el);
    };
    host.ownerDocument.addEventListener('click', click, true);
    disconnect = () => {
      changes.disconnect();
      host.ownerDocument.removeEventListener('click', click, true);
    };
    pending = requestAnimationFrame(refresh);
  }
  layers.value = [];
  collapsed.value.clear();
  active.value = hover.value = '';
  connect();
  frame?.addEventListener('load', connect);
  cleanup(() => {
    disconnect();
    cancelAnimationFrame(pending);
    frame?.removeEventListener('load', connect);
  });
});

function choose(row: Row) {
  active.value = row.key;
  row.element.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  emit('select', row.element);
}
function toggle(row: Row) {
  if (collapsed.value.has(row.key)) collapsed.value.delete(row.key);
  else {
    if (current.value && current.value.depth > row.depth && row.element.contains(current.value.element)) choose(row);
    collapsed.value.add(row.key);
  }
}
function navigate(event: KeyboardEvent, row: Row, index: number) {
  hover.value = '';
  const list = rows.value;
  let next: Row | undefined;
  switch (event.key) {
    case 'ArrowDown': next = list[index + 1]; break;
    case 'ArrowUp': next = list[index - 1]; break;
    case 'Home': next = list[0]; break;
    case 'End': next = list.at(-1); break;
    case 'ArrowLeft':
      if (row.children.length && !collapsed.value.has(row.key)) toggle(row);
      else next = list.find(item => item.key === row.parent);
      break;
    case 'ArrowRight':
      if (collapsed.value.has(row.key)) toggle(row);
      else if (row.children.length) next = list[index + 1];
      break;
    default: return;
  }
  event.preventDefault();
  event.stopPropagation();
  if (next) {
    choose(next);
    tree.value?.querySelectorAll<HTMLElement>('[role=treeitem]')[list.indexOf(next)]?.focus();
  }
}
</script>

<template>
  <div ref="tree" class="component-layers" role="tree" aria-label="Component layers">
    <button v-for="(row, index) in rows" :key="row.key" role="treeitem" type="button"
      :aria-level="row.depth" :aria-selected="row.key === active" :data-kind="row.kind"
      :aria-expanded="row.children.length ? !collapsed.has(row.key) : undefined"
      :tabindex="current ? (current.key === row.key ? 0 : -1) : (index ? -1 : 0)"
      :style="{ paddingInlineStart: Math.min(72, (row.depth - 1) * 9) + 'px' }"
      :title="(row.kind === 'component' ? 'Component' : 'Element') + ' · ' + row.label"
      @mouseenter="hover = row.key" @mouseleave="hover = ''" @keydown="navigate($event, row, index)" @click="choose(row)">
      <span class="branch" v-if="row.children.length" @click.stop="toggle(row)" aria-hidden="true"/>
      <span v-else/>
      <ComponentIcon v-if="row.kind === 'component'" aria-hidden="true"/><CodeIcon v-else aria-hidden="true"/>
      <span class="label">{{ row.label }}</span>
    </button>
    <small v-if="!rows.length">{{ ready ? 'No layers to display' : 'Loading layers…' }}</small>
  </div>
</template>

<style scoped>
.component-layers { min-width: 0; max-height: max(10rem, 100dvh - 300px); overflow: auto; overscroll-behavior: contain; }
button {
  display: grid; width: 100%; grid-template-columns: 16px 14px minmax(0,1fr); gap: 3px;
  align-items: center; text-align: start; padding: 0 5px; cursor: pointer;
  border: 0; background: transparent; border-radius: var(--shell-radius);
  min-height: var(--shell-height); color: var(--workspace-muted); font: var(--shell-font);
}
button[data-kind=component] { color: var(--workspace-text); font-weight: 500; }
button:hover, button[aria-selected=true] { background: var(--shell-fill); color: var(--workspace-text); }
button[aria-selected=true] { font-weight: 600; }
button:focus-visible { outline: 1px solid currentColor; outline-offset: -1px; }
.label { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.branch { align-self: stretch; display: grid; place-items: center; }
.branch::before { content: ''; width: 5px; height: 5px; border: solid currentColor; border-width: 0 1px 1px 0; transform: rotate(-45deg); }
[aria-expanded=true] .branch::before { transform: translateY(-1px) rotate(45deg); }
button :deep(svg) { width: 14px; height: 14px; }
</style>
