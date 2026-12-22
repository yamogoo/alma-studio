<script setup lang="ts">
import { computed, nextTick, ref, shallowRef, useTemplateRef, watch, watchPostEffect } from 'vue';
import { PlusIcon } from '@alma-tokens/ds-vue';
import { useThemeBuilderStore } from '../store';
import { WORKBENCH_GLYPHS } from './icons';
import type { SpecimenContent } from './specifications';
import type { CatalogId } from './catalog/entries';
import type { CanvasAction } from './catalog/canvasContract';
import { newCardChild, newFieldControl, newSlot } from './product/axes';
import {
  appendCardChild, cardParts, componentAt, entries, removeChild, slotList, slotStep, updateComponent,
  type BrandItem, type CardPart, type CardPath, type Composition, type SlotComponent,
} from './product/brand';
import { acceptsSlot, appendSlots, canAppend, slotsByComponent } from './product/slots';
import { componentPath, useSpecimenEditing } from './product/canvasSelection';
import { changeComponent, componentEditor, type ComponentEditor } from './product/canvasEditing';
import CanvasEditor from './product/CanvasEditor.vue';
import SlotPicker from './product/SlotPicker.vue';

const props = defineProps<{
  item: BrandItem; editing: boolean; path: CardPath; frame: HTMLIFrameElement | null;
  zoom: number; content?: SpecimenContent;
}>();
type Builtin = 'leading' | 'trailing' | 'label';
const emit = defineEmits<{
  edit: [patch: Pick<Composition, 'slots' | 'parts'>]; inspect: [path: CardPath]; done: [];
  glyph: [side: 'leadingGlyph' | 'trailingGlyph', value: string];
  hide: [part: 'leading' | 'trailing' | 'showLabel']; label: [value: string];
}>();
const store = useThemeBuilderStore();
const canvas = useTemplateRef('canvas');
const scene = useTemplateRef('scene');
const tools = useTemplateRef('tools');
const host = shallowRef<HTMLElement>();
const builtin = ref<Builtin>();
const child = computed(() => props.path.length ? componentAt(props.item, props.path) as SlotComponent | undefined : undefined);
const editor = computed<ComponentEditor | undefined>(() => {
  if (builtin.value) {
    const label = builtin.value === 'label';
    return { target: builtin.value, component: label ? 'button' : 'icon', label: label ? 'Label' : 'Icon', axes: [],
      text: label ? { label: 'Button label', value: props.content?.label ?? '' } : undefined };
  }
  if (!child.value) return;
  const model = componentEditor(props.item, { path: props.path });
  return model && child.value.outlet ? { ...model, label: child.value.name, axes: [],
    text: { label: 'Slot name', value: child.value.name } } : model;
});
function focus() { canvas.value?.focus({ preventScroll: true }); }

function select(path: CardPath, part?: Builtin) {
  builtin.value = part;
  emit('inspect', path);
}
function edit({ slots, parts }: Composition) { emit('edit', { slots, parts }); }
function remove() {
  if (builtin.value) emit('hide', builtin.value === 'label' ? 'showLabel' : builtin.value);
  else if (child.value) edit(removeChild(props.item, props.path));
  select(props.path.slice(0, -1));
}
function action(event: CanvasAction) {
  if (event.kind === 'remove') remove();
  if (event.kind === 'undo') store.undo();
  if (event.kind === 'redo') store.redo();
  if (event.kind === 'addToCard') openPart(event.part, props.path);
  if (event.kind !== 'changeComponent' || event.target !== editor.value?.target) return;
  const change = event.change;
  if (change.kind === 'name' && builtin.value === 'label') emit('label', change.value);
  else if (change.kind === 'name' && child.value?.outlet) {
    edit(updateComponent(props.item, props.path, node => ({ ...node, name: change.value })));
  } else edit(changeComponent(props.item, { path: props.path }, change));
}
function keys(event: KeyboardEvent) {
  if (!props.editing || event.target !== canvas.value) return;
  if (event.key === 'Escape') {
    if (builtin.value || props.path.length) select(props.path.slice(0, -1));
    else emit('done');
  } else if (event.key === 'Delete' || event.key === 'Backspace') {
    if (editor.value) remove();
  } else if (event.key === 'Enter' || event.key === 'F2') tools.value?.begin();
  else return;
  event.preventDefault();
  event.stopPropagation();
}

// Host the same editing tools around both native specimens and the isolated catalog document.
watchPostEffect(cleanup => {
  const frame = props.frame;
  const view = scene.value;
  function bind() { host.value = frame ? frame.contentDocument?.body : view ?? undefined; }
  bind();
  frame?.addEventListener('load', bind);
  cleanup(() => frame?.removeEventListener('load', bind));
});
useSpecimenEditing(host, () => !props.editing, '.workbench-stage, body', async (target, _, double) => {
  selectLayer(target);
  if (double) {
    await nextTick();
    tools.value?.begin();
  }
}, focus);
const selected = shallowRef<Element>();
function selectLayer(target: Element) {
  const path = componentPath(target);
  const part = target.closest<HTMLElement>('[data-builtin]')?.dataset.builtin as Builtin | undefined;
  if (props.editing || path.length || part) select(path, part);
}
defineExpose({ focus, selectLayer, selected });
const box = shallowRef<Record<string, string>>();
const width = ref(0);
watchPostEffect(cleanup => {
  const view = host.value, root = canvas.value, frame = props.frame;
  box.value = undefined;
  selected.value = undefined;
  if (!props.editing || !view || !root || !editor.value) return;
  const path = JSON.stringify(props.path);
  const selector = builtin.value ? '[data-builtin="' + builtin.value + '"]' : '[data-product-slot],[data-card-child]';
  function measure() {
    const el = [...view!.querySelectorAll(selector)].find(node => JSON.stringify(componentPath(node)) === path);
    selected.value = el;
    const rect = el?.getBoundingClientRect();
    if (!rect?.width || !rect.height) { box.value = undefined; return; }
    const origin = root!.getBoundingClientRect();
    const offset = frame?.getBoundingClientRect();
    width.value = origin.width;
    box.value = {
      left: rect.left + (offset ? offset.left + frame!.clientLeft : 0) - origin.left + 'px',
      top: rect.top + (offset ? offset.top + frame!.clientTop : 0) - origin.top + 'px',
      width: rect.width + 'px', height: rect.height + 'px',
    };
  }
  let pending = 0;
  function schedule() {
    if (!pending) pending = requestAnimationFrame(() => { pending = 0; measure(); });
  }
  measure();
  const changes = new MutationObserver(schedule);
  changes.observe(view, { subtree: true, childList: true, attributes: true, characterData: true });
  const resize = new ResizeObserver(schedule);
  resize.observe(root);
  view.addEventListener('scroll', schedule, true);
  cleanup(() => {
    cancelAnimationFrame(pending);
    changes.disconnect();
    resize.disconnect();
    view.removeEventListener('scroll', schedule, true);
  });
});
type Destination = { key: string; label: string; multiple: boolean; part?: CardPart; path: CardPath };
const picker = ref<Destination>();
const owner = computed(() => componentAt(props.item, picker.value?.path ?? []));
const destinations = computed<Destination[]>(() => {
  if (props.item.component === 'card') return cardParts.map(part => ({
    key: 'default', label: part[0].toUpperCase() + part.slice(1), part, path: [], multiple: true,
  }));
  const rows = (slotsByComponent.get(props.item.component) ?? []).filter(slot => !slot.managed)
    .map(slot => ({ ...slot, path: [], label: slot.key === 'default' ? 'Content' : slot.label }));
  if (props.item.component === 'button') rows.sort((a, b) => Number(a.key === 'trailing') - Number(b.key === 'trailing'));
  return rows;
});
const glyphKey = computed(() => builtin.value === 'leading' ? 'leadingGlyph' : builtin.value === 'trailing' ? 'trailingGlyph' : undefined);
const currentSide = computed(() => {
  const step = props.path[0];
  return props.path.length === 1 && 'slot' in step ? step.slot : undefined;
});
const sides = computed(() => destinations.value.filter(dest => child.value && currentSide.value &&
  acceptsSlot(props.item.component, dest.key, child.value.component) &&
  (currentSide.value === dest.key || canAppend(props.item, dest.key))));
function move(side: string) {
  if (!child.value || side === currentSide.value || !sides.value.some(dest => dest.key === side)) return;
  const next = removeChild(props.item, props.path);
  const slots = appendSlots(next, side, [child.value]);
  edit({ ...next, slots });
  select([slotStep(side, slotList(slots?.[side]).at(-1)?.id)]);
  nextTick(focus);
}
function openPart(part: CardPart, path: CardPath) {
  picker.value = { key: 'default', label: part, multiple: true, path, part };
}
function insert(ids: CatalogId[], dest = picker.value, outlet = false) {
  if (!dest) return;
  const parent = componentAt(props.item, dest.path);
  if (!parent || !ids.length || !ids.every(id => acceptsSlot(parent.component, dest.key, id))) return;
  let next = props.item;
  let path: CardPath;
  if (dest.part) {
    const children = ids.map(id => newCardChild(id, dest.part!));
    for (const child of children) next = appendCardChild(next, dest.path, dest.part, child);
    path = [...dest.path, { child: children[0].id }];
  } else {
    if (!canAppend(parent, dest.key)) return;
    const children = ids.map(id => {
      if (outlet) return { component: 'inline', name: 'Slot', props: {}, outlet: true } as const;
      return parent.component === 'field' && dest.key === 'default' ? newFieldControl(id) : newSlot(id);
    });
    const slots = appendSlots(parent, dest.key, children);
    next = updateComponent(next, dest.path, node => ({ ...node, slots }));
    const first = slotList(slots?.[dest.key]).at(-children.length)!;
    path = [...dest.path, slotStep(dest.key, first.id)];
  }
  picker.value = undefined;
  edit(next);
  select(path);
  nextTick(focus);
}
function drop(event: DragEvent, dest: Destination) {
  const id = event.dataTransfer?.getData('application/x-alma-component') as CatalogId;
  if (entries.has(id)) insert([id], dest);
}
watch(() => props.editing, () => { builtin.value = undefined; picker.value = undefined; });
</script>

<template>
  <div ref="canvas" class="kit-canvas" :class="{ editing }" :tabindex="editing ? 0 : undefined"
    :role="editing ? 'group' : undefined" :aria-label="editing ? 'Component canvas' : undefined" @keydown="keys">
    <div ref="scene" class="kit-scene"><slot /></div>
    <template v-if="editing">
      <div class="insert" role="group" aria-label="Insert into component">
        <button v-for="dest in destinations" :key="dest.part ?? dest.key" type="button"
          :aria-label="'Insert into ' + dest.label" aria-haspopup="dialog"
          :disabled="!dest.part && !canAppend(item, dest.key)"
          @click="picker = dest" @dragover.prevent @drop.prevent="drop($event, dest)">
          <PlusIcon />{{ dest.label }}
        </button>
        <button v-if="child?.outlet" type="button" aria-haspopup="dialog"
          @click="picker = { key: 'default', label: child.name, path, multiple: true }"><PlusIcon />{{ child.name }}</button>
      </div>
      <div v-if="box" class="selection" :style="box" />
      <CanvasEditor v-if="editor && box" ref="tools" :key="editor.target" :editor="editor" :element="selected"
        :box="box" :scale="zoom" nested :style="{ '--canvas-width': width + 'px' }" @action="action"
        @focus-canvas="focus" @parent="select(path.slice(0, -1))">
        <template #tools>
          <select v-if="glyphKey && content" aria-label="Icon glyph" :value="content[glyphKey] || content.glyph"
            @change="emit('glyph', glyphKey, ($event.target as HTMLSelectElement).value)">
            <option v-for="glyph in WORKBENCH_GLYPHS" :key="glyph.id" :value="glyph.id">{{ glyph.label }}</option>
          </select>
          <select v-if="sides.length > 1" aria-label="Move to slot" :value="currentSide"
            @change="move(($event.target as HTMLSelectElement).value)">
            <option v-for="side in sides" :key="side.key" :value="side.key">{{ side.label }}</option>
          </select>
        </template>
      </CanvasEditor>
      <SlotPicker v-if="picker && owner" :owner="owner.component" :side="picker.key" :label="picker.label" :part="picker.part"
        :multiple="picker.multiple" :allow-outlet="!picker.part && acceptsSlot(owner.component, picker.key, 'inline')"
        @insert="insert" @outlet="insert(['inline'], picker, true)" @close="picker = undefined" />
    </template>
  </div>
</template>

<style scoped lang="scss">
@use '../../../../../../packages/tokens/scss/prefix' as *;
.kit-canvas {
  --accent: var(--#{$prefix}-color-palette-blue-500, var(--#{$prefix}-color-focus-border));
  --ink: var(--workspace-text);
  --line: var(--workspace-border);
  --paper: var(--workspace-bg);
  min-width: 0; position: relative; isolation: isolate;
}
.kit-canvas:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.kit-scene { overflow: auto; }
.editing .kit-scene :deep(.component-specimen) { user-select: none; cursor: default; }
.editing .kit-scene :deep(:is([data-product-slot],[data-builtin],[data-card-child]):hover) {
  outline: 1px dashed var(--accent); outline-offset: 2px; cursor: pointer;
}
.selection { position: absolute; outline: 2px solid var(--accent); outline-offset: 2px; pointer-events: none; }
.insert {
  position: absolute; z-index: 1; top: 12px; inset-inline: 12px; margin: auto; width: fit-content;
  max-width: calc(100% - 24px); display: flex; align-items: center; overflow-x: auto; padding: 3px;
  background: var(--paper); border: 1px solid var(--line); box-shadow: 0 2px 6px rgb(0 0 0 / .08); border-radius: 9px;
}
.insert button {
  display: inline-flex; gap: 4px; align-items: center; padding: 6px 8px; min-height: 28px; flex: none;
  border: 0; border-radius: 6px; font: inherit; font-size: 12px; color: var(--ink); background: transparent; cursor: pointer;
}
.kit-canvas :deep(.component-tools select) {
  font: inherit; min-width: 60px; max-width: 108px; padding: 4px; border: 0; height: 28px;
  border-radius: 5px; color: var(--ink); background: color-mix(in srgb, var(--ink) 6%, var(--paper));
}
.insert button:disabled { opacity: .45; cursor: default; }
.insert button:enabled:hover { background: color-mix(in srgb, var(--ink) 7%, var(--paper)); }
.insert :deep(svg) { width: 14px; height: 14px; }
</style>
