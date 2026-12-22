<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, reactive, ref, watch } from 'vue';
import { Button, IconButton, MinusIcon, PlusIcon, Text } from '@alma-tokens/ds-vue';
import { componentPath, useEditMode, useSelectionBox } from './canvasSelection';
import { useComponentResize } from './componentResize';
import { clipboardCommand, editingTextOrDialog } from './clipboard';
import type { ProductScene, CanvasAction } from '../catalog/canvasContract';
import type { CatalogId } from '../catalog/entries';
import { liveItem, entries, groupTitle, sectionItems, sectionTitle, sizeLabel, type BrandSection, type CardPart } from './brand';
import { automaticWidth, frameWidth, hasComponents, minSectionSize, sectionGrid, sectionWidth } from './grid';
import { descriptions } from '../../documentation/componentDocumentation';
import ComponentVariants from './ComponentVariants.vue';
import CompositionPreview from './CompositionPreview.vue';
import PreviewProps from './PreviewProps.vue';
import CanvasEditor from './CanvasEditor.vue';
import VariantSamples from './VariantSamples.vue';

const props = defineProps<{ scene: ProductScene }>();
const emit = defineEmits<{ action: [action: CanvasAction] }>();
const view = ref<HTMLElement>();
const camera = reactive({ x: 0, y: 0, scale: 1 });
const elements = new Map<string, HTMLElement>();
type Frame = BrandSection & { x: number; y: number };
const heights = reactive(new Map<string, number>());
const draft = ref<Pick<BrandSection, 'id' | 'width' | 'height'>>();
function description(section: BrandSection) {
  const item = section.groups[0]?.items[0];
  if (section.description !== 'ProductDS' || !item?.definitionId) return section.description;
  const entry = entries.get(item.component);
  return entry ? descriptions[entry.name] : section.description;
}
const sections = computed(() => {
  const rows = props.scene.sheets[0].sections;
  const next = draft.value;
  return next ? rows.map(row => row.id === next.id ? { ...row, ...next } : row) : rows;
});
const grid = computed(() => sectionGrid(sections.value, heights));
const layout = computed(() => sections.value.map(section => ({ ...section, ...grid.value.position(section) })));
const selectedSection = computed(() => layout.value.find(section => section.id === props.scene.selected));
const focus = computed(() => selectedSection.value ?? layout.value.find(section => sectionItems(section).some(item => item.id === props.scene.selected)));
const clamp = (scale: number) => Math.max(0.02, Math.min(4, scale));
let fitted = true;
let overview = false;

const hovering = ref('');
const { box, selectedElement, schedule } = useSelectionBox(view, () => props.scene, camera);
const editor = ref<InstanceType<typeof CanvasEditor>>();
const sizing = useComponentResize(view, () => props.scene, action => emit('action', action));
const { preview } = sizing;
watch(() => props.scene.textRequest, () => editor.value?.begin(), { flush: 'post' });
useEditMode(view, () => props.scene.interactive, (id, selection, editText) => {
  emit('action', { kind: 'select', id, inspect: true, selection, editText });
});
function selectParent() {
  const { variant, path } = props.scene.selection ?? {};
  emit('action', { kind: 'select', id: props.scene.selected, inspect: true,
    selection: { variant, path: path?.slice(0, -1) } });
}
function focusCanvas() {
  view.value?.focus({ preventScroll: true });
}
function cardTarget(event: MouseEvent) {
  const target = event.target as Element;
  const card = target.closest<HTMLElement>('[data-product-card]');
  if (!card) return;
  const region = target.closest<HTMLElement>('[data-card-part]');
  return region?.parentElement === card ? region : card;
}
function cardLocation(target: HTMLElement) {
  return { part: (target.dataset.cardPart ?? 'content') as CardPart, path: componentPath(target) };
}
function highlightCard(target?: HTMLElement) {
  const old = view.value?.querySelector('[data-card-drop]');
  if (old === target) return;
  old?.removeAttribute('data-card-drop');
  target?.setAttribute('data-card-drop', '');
}
function dropTarget(event: DragEvent) {
  const target = event.target as Element;
  const section = target.closest<HTMLElement>('[data-section-id]')?.dataset.sectionId;
  const group = target.closest<HTMLElement>('[data-group-id]')?.dataset.groupId;
  return { section, group };
}
function dragover(event: DragEvent) {
  if (!props.scene.interactive && event.dataTransfer?.types.includes('application/x-alma-component')) {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
    const { section, group } = dropTarget(event);
    const target = cardTarget(event);
    highlightCard(target);
    hovering.value = target ? '' : group ?? section ?? '';
  }
}
function leave(event: DragEvent) {
  if (!view.value?.contains(event.relatedTarget as Node | null)) {
    hovering.value = '';
    highlightCard();
  }
}
function drop(event: DragEvent) {
  hovering.value = '';
  highlightCard();
  const component = event.dataTransfer?.getData('application/x-alma-component') as CatalogId;
  if (props.scene.interactive || !entries.has(component)) return;
  const target = cardTarget(event);
  const id = target?.closest<HTMLElement>('[data-set-id]')?.dataset.setId;
  if (target && id) {
    emit('action', { kind: 'dropInCard', id, component, ...cardLocation(target) });
    return;
  }
  const cell = grid.value.snap((event.clientX - camera.x) / camera.scale - sectionWidth / 2,
    (event.clientY - camera.y) / camera.scale - 48);
  emit('action', { kind: 'drop', component, ...dropTarget(event), cell });
}

function center(item?: Frame) {
  const items = item ? [item] : layout.value;
  if (!view.value || !items.length || !view.value.clientWidth) return;
  const left = Math.min(...items.map(row => row.x));
  const top = Math.min(...items.map(row => row.y));
  const width = Math.max(...items.map(row => row.x + frameWidth(row))) - left;
  const height = Math.max(...items.map(row => row.y + (elements.get(row.id)?.offsetHeight ?? 172))) - top;
  const w = view.value.clientWidth, h = view.value.clientHeight - 52;
  camera.scale = clamp(Math.min(1, (w - 48) / width, (h - 48) / height));
  // Keep an individual component readable even in a very tall section.
  if ((item || !overview) && camera.scale < 0.58 && !(item && item.id === selectedSection.value?.id)) {
    // Only an explicit reveal (Layers, insertion, focus shortcut) should pan to a selection.
    const anchor = item ?? items[0];
    const selected = item && elements.get(anchor.id)?.querySelector<HTMLElement>('article[data-selected=true]');
    const neighbor = !item && w >= 760 && items.find(other => other.column === anchor.column + 1);
    const span = neighbor ? neighbor.x - anchor.x + frameWidth(neighbor) : frameWidth(anchor);
    camera.scale = clamp(Math.min(1, (w - 48) / span));
    camera.x = (w - span * camera.scale) / 2 - anchor.x * camera.scale;
    // On reveal, keep the first group of variants above the zoom toolbar.
    const comparison = selected?.closest<HTMLElement>('.comparison');
    const firstGroup = comparison?.querySelector<HTMLElement>('.variants > :first-child');
    const bottom = selected ? selected.offsetTop + Math.max(selected.offsetHeight, firstGroup?.offsetHeight ?? 0) : 0;
    const scroll = Math.max(0, Math.min(selected?.offsetTop ?? 0, bottom - (h - 64) / camera.scale));
    camera.y = 32 - (anchor.y + scroll) * camera.scale;
    fitted = !item;
    return;
  }
  camera.x = (w - width * camera.scale) / 2 - left * camera.scale;
  camera.y = (h - height * camera.scale) / 2 - top * camera.scale;
  fitted = !item;
}

function fit() {
  overview = true;
  center();
}
function zoom(scale: number, x = innerWidth / 2, y = innerHeight / 2) {
  fitted = false;
  const factor = clamp(scale) / camera.scale;
  camera.x = x - (x - camera.x) * factor;
  camera.y = y - (y - camera.y) * factor;
  camera.scale = clamp(scale);
}

function wheel(event: WheelEvent) {
  if (event.defaultPrevented) return;
  if (resize || sizing.active()) { event.preventDefault(); return; }
  if (!event.ctrlKey && !event.metaKey) {
    for (const el of event.composedPath()) {
      if (!(el instanceof HTMLElement) || el === view.value) break;
      if ((el.scrollHeight > el.clientHeight && /auto|scroll/.test(getComputedStyle(el).overflowY))
        || (el.scrollWidth > el.clientWidth && /auto|scroll/.test(getComputedStyle(el).overflowX))) return;
    }
  }
  event.preventDefault();
  if (event.ctrlKey || event.metaKey) zoom(camera.scale * Math.exp(-event.deltaY * 0.01), event.clientX, event.clientY);
  else {
    fitted = false;
    camera.x -= event.shiftKey ? event.deltaY : event.deltaX;
    if (!event.shiftKey) camera.y -= event.deltaY;
  }
}

function tidy() {
  fitted = true;
  overview = true;
  emit('action', { kind: 'tidy' });
}

type Point = { x: number; y: number };
const pointers = new Map<number, Point>();
const drag = ref<{ id: string; start: Point; offset: Point }>();
const point = (event: PointerEvent) => ({ x: event.clientX, y: event.clientY });
const corners = ['nw', 'ne', 'sw', 'se'] as const;
const handles = [...corners, 'n', 's', 'w', 'e'] as const;
type Handle = typeof handles[number];
let resize: {
  pointer: number; handle: Handle; start: Point; origin: Point;
  section: Frame; width: number; height: number;
} | undefined;

function startResize(event: PointerEvent, handle: Handle) {
  const section = selectedSection.value;
  if (props.scene.interactive || event.button !== 0 || resize || sizing.active() || pointers.size) return;
  if (!section) return sizing.begin(event, handle, camera.scale);
  const el = elements.get(section.id);
  if (!el) return;
  view.value!.focus({ preventScroll: true });
  view.value!.setPointerCapture(event.pointerId);
  fitted = false;
  resize = { pointer: event.pointerId, handle, start: point(event), section,
    origin: { x: camera.x, y: camera.y }, width: el.offsetWidth, height: el.offsetHeight };
}

function updateResize(event: PointerEvent) {
  if (!resize || event.pointerId !== resize.pointer) return;
  const { handle, section, start, origin, width, height } = resize;
  const dx = Math.round((event.clientX - start.x) / camera.scale);
  const dy = Math.round((event.clientY - start.y) / camera.scale);
  const w = Math.max(minSectionSize.width, width + (handle.includes('w') ? -dx : handle.includes('e') ? dx : 0));
  const h = Math.max(minSectionSize.height, height + (handle.includes('n') ? -dy : handle.includes('s') ? dy : 0));
  // The grid owns the top-left corner. Keep the opposite edge under the same
  // screen coordinate when resizing from the top or left.
  if (handle.includes('w')) camera.x = origin.x + (width - w) * camera.scale;
  if (handle.includes('n')) camera.y = origin.y + (height - h) * camera.scale;
  draft.value = { id: section.id, width: w === automaticWidth(section) ? undefined : w, height: h === height ? section.height : h };
}

function cancelResize() {
  if (!resize) return;
  const { origin, pointer } = resize;
  resize = undefined;
  draft.value = undefined;
  Object.assign(camera, origin);
  if (view.value?.hasPointerCapture(pointer)) view.value.releasePointerCapture(pointer);
}

watch(() => props.scene, scene => {
  if (resize && (scene.interactive || scene.selected !== resize.section.id)) cancelResize();
  if (!resize) draft.value = undefined;
});

function start(event: PointerEvent, item?: Frame) {
  if (resize || sizing.active() || event.button > 1 || pointers.size >= 2 || (event.target as Element).closest('article')) return;
  view.value!.focus({ preventScroll: true });
  view.value!.setPointerCapture(event.pointerId);
  pointers.set(event.pointerId, point(event));
  if (pointers.size === 2) { drag.value = undefined; return; }
  const id = event.button === 0 ? item?.id ?? '' : '';
  drag.value = { id, start: point(event), offset: { x: 0, y: 0 } };
}
function move(event: PointerEvent) {
  if (sizing.active()) return sizing.move(event);
  if (resize) return updateResize(event);
  const last = pointers.get(event.pointerId);
  if (!last) return;
  const now = point(event);
  pointers.set(event.pointerId, now);
  const other = [...pointers.entries()].find(([id]) => id !== event.pointerId)?.[1];
  fitted = false;
  if (other) {
    const distance = (a: Point) => Math.hypot(a.x - other.x, a.y - other.y);
    if (distance(last)) zoom(camera.scale * distance(now) / distance(last), other.x, other.y);
  } else if (drag.value?.id) {
    const { start, offset } = drag.value;
    offset.x = Math.round((now.x - start.x) / camera.scale);
    offset.y = Math.round((now.y - start.y) / camera.scale);
  } else {
    camera.x += now.x - last.x;
    camera.y += now.y - last.y;
  }
}
function finish(event: PointerEvent) {
  if (sizing.active()) return sizing.finish(event);
  if (resize?.pointer === event.pointerId) {
    if (event.type !== 'pointerup') return cancelResize();
    updateResize(event);
    const { section } = resize;
    resize = undefined;
    const next = draft.value;
    if (next && (next.width !== section.width || next.height !== section.height)) {
      // Keep the preview until the parent sends back the committed scene.
      emit('action', { kind: 'resizeSection', ...next });
    } else draft.value = undefined;
    return;
  }
  if (!pointers.delete(event.pointerId) || !drag.value) return;
  const { id, start, offset } = drag.value;
  drag.value = undefined;
  if (event.type !== 'pointerup') return;
  const item = layout.value.find(item => item.id === id);
  if (Math.hypot(start.x - event.clientX, start.y - event.clientY) < 3) {
    emit('action', { kind: 'select', id });
  } else if (item && (offset.x || offset.y)) {
    emit('action', { kind: 'move', id, cell: grid.value.snap(item.x + offset.x, item.y + offset.y) });
  }
}

function position(item: Frame) {
  const offset = drag.value?.id === item.id ? drag.value.offset : undefined;
  const { x, y } = offset ? grid.value.position(grid.value.snap(item.x + offset.x, item.y + offset.y)) : item;
  return { left: x + 'px', top: y + 'px', zIndex: offset ? 1 : 0,
    width: frameWidth(item) + 'px', height: item.height ? item.height + 'px' : undefined };
}
// A click on a non-focusable sample can leave focus on the iframe body.
function clipboardKeys(event: KeyboardEvent) {
  if (event.defaultPrevented) return;
  if (props.scene.interactive) {
    if (event.key === 'Escape' && !(event.target as Element).closest('dialog, [role=dialog], [aria-expanded=true]')) {
      event.preventDefault();
      emit('action', { kind: 'stop' });
    }
    return;
  }
  const command = clipboardCommand(event);
  if (command) {
    event.preventDefault();
    if (!event.repeat) emit('action', { kind: 'clipboard', command });
  } else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z'
    && !editingTextOrDialog(event.target)) {
    event.preventDefault();
    emit('action', { kind: event.shiftKey ? 'redo' : 'undo' });
  }
}
function keydown(event: KeyboardEvent) {
  if (event.defaultPrevented || (event.target as Element).closest('article')) return;
  if (props.scene.interactive) return;
  const key = event.key.toLowerCase();
  if (resize || sizing.active()) {
    if (key === 'escape') { cancelResize(); sizing.cancel(); }
    event.preventDefault();
    return;
  }
  if (event.ctrlKey || event.metaKey) {
    if (key === 'd' && focus.value) emit('action', { kind: 'duplicate' });
    else return;
  } else if ((key === 'enter' || key === 'f2') && event.target === view.value && props.scene.editor?.text) {
    editor.value?.begin();
  } else if (key === 'delete' || key === 'backspace') emit('action', { kind: 'remove' });
  else if (key === 'escape') {
    const selection = props.scene.selection;
    if (selection?.path?.length || selection?.compositionPart) {
      selectParent();
    } else emit('action', { kind: 'select', id: '' });
  }
  else if (key === '+' || key === '=') zoom(camera.scale * 1.25);
  else if (key === '-') zoom(camera.scale / 1.25);
  else if (key === '0') zoom(1);
  else if (key === '1') fit();
  else if (key === '2') center(focus.value);
  else if (focus.value && key.startsWith('arrow')) {
    const { column, row, id } = focus.value;
    emit('action', { kind: 'move', id, cell: {
      column: column + (key === 'arrowleft' ? -1 : key === 'arrowright' ? 1 : 0),
      row: row + (key === 'arrowup' ? -1 : key === 'arrowdown' ? 1 : 0),
    } });
  } else return;
  event.preventDefault();
}

watch(() => props.scene.reveal, () => center(focus.value), { flush: 'post' });
// Inspector edits can push the handles outside the viewport. Keep the camera
// still for pointer gestures and whenever the changed section already fits.
watch(selectedSection, (item, previous) => {
  if (!item || previous?.id !== item.id || fitted || resize || draft.value || !view.value) return;
  if (item.width === previous.width && item.height === previous.height) return;
  const bounds = elements.get(item.id)?.getBoundingClientRect();
  const viewport = view.value.getBoundingClientRect();
  if (bounds && (bounds.left < viewport.left + 12 || bounds.right > viewport.right - 12 ||
      bounds.top < viewport.top + 12 || bounds.bottom > viewport.bottom - 64)) center(item);
}, { flush: 'post' });
watch(layout, () => { if (fitted && !sizing.active()) center(); schedule(); }, { flush: 'post' });
watch(drag, schedule, { deep: true, flush: 'post' });
const observer = new ResizeObserver(changes => {
  for (const { target } of changes) {
    if (target !== view.value && target instanceof HTMLElement && target.isConnected) {
      heights.set(target.id, target.offsetHeight);
    }
  }
  if (fitted && !sizing.active()) center();
});
function register(id: string, el: HTMLElement | null) {
  const old = elements.get(id);
  if (old === el) return;
  if (old) observer.unobserve(old);
  if (el) {
    observer.observe(el);
    elements.set(id, el);
  } else {
    elements.delete(id);
    heights.delete(id);
  }
}
onMounted(() => {
  window.addEventListener('keydown', clipboardKeys);
  observer.observe(view.value!);
  nextTick(() => center(props.scene.reveal ? focus.value : undefined));
});
onUnmounted(() => {
  window.removeEventListener('keydown', clipboardKeys);
  observer.disconnect();
});
</script>

<template>
  <main ref="view" class="product-canvas" aria-label="Product DS canvas" :data-mode="scene.interactive ? 'interactive' : 'edit'" tabindex="0" data-preview-canvas
    :style="{ backgroundPosition: camera.x + 'px ' + camera.y + 'px', backgroundSize: 24 * Math.max(.55, camera.scale) + 'px ' + 24 * Math.max(.55, camera.scale) + 'px' }"
    @dragover="dragover" @dragleave="leave" @drop.prevent="drop" @wheel="wheel" @keydown="keydown" @pointerdown="start($event)" @pointermove="move"
    @pointerup="finish" @pointercancel="finish" @lostpointercapture="finish">
    <div v-if="!scene.sheets[0].sections.length" class="empty" @pointerdown.stop>
      <Text as="h2" variant="title-md">{{ scene.interactive ? 'This sheet is empty' : 'Add a section to this sheet' }}</Text>
      <Button v-if="!scene.interactive" intent="accent" @click="$emit('action', { kind: 'insert' })">Insert from UI kit</Button>
    </div>
    <CanvasEditor v-if="scene.editor && !scene.interactive" ref="editor" :key="scene.editor.target" :editor="scene.editor"
      :nested="!!scene.selection?.path?.length" :box="box" :element="selectedElement" :scale="camera.scale"
      @focus-canvas="focusCanvas" @parent="selectParent" @action="emit('action', $event)" />
    <div class="world" :style="{ transform: 'translate(' + camera.x + 'px,' + camera.y + 'px) scale(' + camera.scale + ')' }">
      <section v-for="section in layout" :id="section.id" :key="section.id" :data-section-id="section.id"
        :data-section-selected="!scene.interactive && section.id === scene.selected"
        :data-fixed-height="section.height !== undefined || undefined"
        :ref="el => register(section.id, el as HTMLElement | null)" class="board-section"
        :class="{ showcase: hasComponents(section), live: scene.interactive, highlight: hovering === section.id }" :style="position(section)"
        @dblclick="!scene.interactive && center(section)" @pointerdown.stop="!scene.interactive && start($event, section)">
        <header>
          <h2 v-if="scene.interactive">{{ sectionTitle(section) }}</h2>
          <template v-else>
            <h2><button class="title" :aria-label="'Edit section ' + sectionTitle(section)" @pointerdown.stop
              @click="$emit('action', { kind: 'section', id: section.id })">{{ sectionTitle(section) }}</button></h2>
            <button class="add" :aria-label="'Add group to ' + sectionTitle(section)" @pointerdown.stop
              @click="$emit('action', { kind: 'addGroup', id: section.id })"><PlusIcon />Group</button>
          </template>
        </header>
        <p v-if="hasComponents(section) && description(section).trim()">{{ description(section) }}</p>
        <Text v-else-if="section.description.trim()" as="p" variant="body-sm">{{ section.description }}</Text>
        <div v-for="group in section.groups" :key="group.id" :data-group-id="group.id" class="board-group"
          :class="{ highlight: hovering === group.id, 'preview-group': group.title === 'Preview' && !group.description && group.items.length === 1 && group.items[0].definitionId }">
          <header>
            <h3 v-if="scene.interactive">{{ groupTitle(group) }}</h3>
            <template v-else>
              <h3><button class="title" :aria-label="'Edit group ' + groupTitle(group)" @pointerdown.stop
                @click="$emit('action', { kind: 'group', id: group.id })">{{ groupTitle(group) }}</button></h3>
              <button class="add" :aria-label="'Add component to ' + groupTitle(group)" @pointerdown.stop
                @click="$emit('action', { kind: 'append', id: group.id })"><PlusIcon />Component</button>
            </template>
          </header>
          <Text v-if="group.description.trim()" as="p" variant="body-sm">{{ group.description }}</Text>
          <div v-for="item in group.items" :key="item.id" :class="{ comparison: item.definitionId && scene.variantSource, 'full-comparison': item.definitionId && scene.instances?.[item.id]?.roots.some(node => node.props.native || node.props.inlineSize === 'fill') }">
            <article :data-component-id="item.component" :data-set-id="item.id"
              :class="{ component: !!item.definitionId }"
              :data-selected="!scene.interactive && item.id === scene.selected"
              @dblclick.stop>
              <div class="paper">
                <template v-if="item.definitionId && scene.instances?.[item.id]">
                  <CompositionPreview :tree="scene.instances[item.id]" :item-id="item.id" :definitions="scene.definitions!" :interactive="scene.interactive" />
                  <PreviewProps v-if="scene.interactive && scene.definitions?.[item.definitionId]"
                    :definition="scene.definitions[item.definitionId]" :values="scene.instances[item.id].values"
                    :pins="scene.propPins?.[item.id]" :camera="camera"
                    @change="(key, value) => emit('action', { kind: 'previewProp', id: item.id, key, value })" />
                </template>
                <VariantSamples v-else :preview="item.id === scene.selected ? preview : undefined"
                  @page="!scene.interactive && $emit('action', { kind: 'select', id: item.id })" :defaults="scene.defaults?.[item.component]" :item="liveItem(item)" :colors="scene.colors" />
                <Text v-if="item.annotation.trim()" as="p" variant="body-md" class="annotation">{{ item.annotation }}</Text>
              </div>
            </article>
            <ComponentVariants v-if="item.definitionId && scene.variantSource && scene.definitions?.[item.definitionId]"
              :id="item.id" :definition="scene.definitions[item.definitionId]" :definitions="scene.definitions" :source="scene.variantSource"
              @choose="(key, value) => emit('action', { kind: 'previewProp', id: item.id, key, value })" />
          </div>
        </div>
      </section>
    </div>
    <div v-if="box && !scene.interactive" class="selection-box" :style="box" aria-hidden="true">
      <template v-if="selectedSection">
        <span v-for="handle in handles" :key="handle" class="handle" :data-resize="handle"
          :style="{ cursor: handle + '-resize' }" @pointerdown.stop.prevent="startResize($event, handle)" />
        <span class="size-label">{{ frameWidth(selectedSection) }} × {{ selectedSection.height ?? heights.get(selectedSection.id) }}</span>
      </template>
      <template v-else-if="scene.editor?.resize">
        <span v-for="corner in corners" :key="corner" class="handle component-handle" :data-resize="corner"
          :style="{ cursor: corner + '-resize' }" title="Drag to change size" @pointerdown.stop.prevent="startResize($event, corner)" />
        <span v-if="preview" class="size-label token-size">{{ sizeLabel(preview.value) }}</span>
      </template>
      <template v-else><i v-for="corner in 4" :key="corner" /></template>
    </div>
    <div v-if="scene.sheets[0].sections.length" class="canvas-tools" @pointerdown.stop>
      <Button v-if="!scene.interactive" size="sm" treatment="transparent" intent="action" title="Arrange sections" @click="tidy">Tidy</Button>
      <Button size="sm" treatment="transparent" intent="action" title="Fit all (1)" @click="fit">Fit</Button>
      <IconButton size="sm" label="Zoom out" @click="zoom(camera.scale / 1.25)"><MinusIcon /></IconButton>
      <Button size="sm" treatment="transparent" intent="action" title="Actual size (0)" @click="zoom(1)">{{ Math.round(camera.scale * 100) }}%</Button>
      <IconButton size="sm" label="Zoom in" @click="zoom(camera.scale * 1.25)"><PlusIcon /></IconButton>
    </div>
  </main>
</template>

<style scoped lang="scss">
@use '../../../../../../../packages/tokens/scss/prefix' as *;
.product-canvas {
  --ink: var(--#{$prefix}-color-text-primary-fg);
  --sub: var(--#{$prefix}-color-text-secondary-fg);
  --line: var(--#{$prefix}-color-separator-default-border);
  --accent: var(--#{$prefix}-color-palette-blue-500, var(--#{$prefix}-color-focus-border));
  --component: var(--#{$prefix}-color-palette-violet-500, #9747ff);
  --paper: var(--#{$prefix}-color-page-bg);
  position: relative;
  height: 100dvh;
  overflow: clip;
  touch-action: none;
  user-select: none;
  cursor: grab;
  color: var(--ink);
  font: 14px/20px var(--#{$prefix}-typography-sans-fontfamily);
  background-color: color-mix(in srgb, var(--ink) 4%, var(--#{$prefix}-color-canvas-bg));
  background-image: radial-gradient(circle, color-mix(in srgb, var(--ink) 11%, transparent) 1px, transparent 1px);
  outline-offset: -2px;
  &:focus:not(:focus-visible), &:has(.selection-box):focus { outline: none; }
  &:active { cursor: grabbing; }
}
.world { position: absolute; transform-origin: top left; }
.board-section {
  position: absolute;
  box-sizing: border-box;
  padding: 24px;
  background: var(--paper);
  border: 1px solid var(--line);
  border-radius: 5px;
  cursor: move;
  overflow-wrap: anywhere;
  &[data-fixed-height] { overflow: auto; overscroll-behavior: contain; }
  &.live { cursor: auto; user-select: text; }
}
.board-section.showcase {
  background: rgb(from var(--paper) r g b / 1);
  padding: 32px;
  border-radius: 16px;
  container-type: inline-size;
  > header { padding-top: 32px; }
  h2 { font-size: 22px; line-height: 28.6px; font-weight: 600; letter-spacing: -.44px; }
  > p { margin: 10px 0 0; font-size: 16px; line-height: 28px; color: var(--ink); }
  .preview-group { margin-top: 10px; }
  .preview-group > header { height: 0; opacity: 0; z-index: 1; }
  .preview-group > header:is(:hover, :focus-within) { opacity: 1; }
  .preview-group > header button { background: var(--paper); font-size: 12px; }
  .preview-group > header h3 { transform: translateY(5px); }
}
.comparison {
  display: grid;
  grid-template-columns: minmax(0, 174px) minmax(0, 200px);
  gap: clamp(16px, 17.2cqi, 96px);
  align-items: start;
  padding: 16px 0;
  > article { margin: 0; min-width: 0; }
  :deep([data-composition]) {
    border-radius: 12px;
    padding: 15px min(32px, 5.75cqi);
    min-height: 66px;
    box-sizing: border-box;
  }
  :deep([data-composition] > button) { width: 100%; }
  :deep(.preview-props) { margin-top: 10px; }
}
.comparison.full-comparison { grid-template-columns: minmax(0, 1fr); gap: 16px; }
@container (max-width: 390px) {
  .comparison { grid-template-columns: minmax(0, 1fr); gap: 16px; }
}
header { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
h2, h3 { margin: 0; min-width: 0; }
h2 { font-size: 23px; line-height: 30px; font-weight: 620; letter-spacing: -.025em; }
h3 { font-size: 16px; line-height: 24px; font-weight: 550; }
p { margin: 5px 0 0; color: var(--sub); white-space: pre-wrap; }
.board-group { margin-top: 24px; display: grid; grid-template-columns: minmax(0, 1fr); }
.title, .add {
  background: transparent;
  padding: 0;
  color: inherit;
  font: inherit;
  text-align: left;
  letter-spacing: inherit;
  border: 0;
  cursor: pointer;
  overflow-wrap: anywhere;
}
.title:hover { text-decoration: underline; text-underline-offset: 4px; }
.add {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px;
  border-radius: 4px;
  font-size: 12px;
  line-height: 16px;
  color: var(--sub);
  &:hover { color: var(--ink); background: color-mix(in srgb, var(--ink) 6%, var(--paper)); }
}
.add :deep(svg) { width: 14px; height: 14px; }
article { cursor: auto; user-select: text; display: grid; grid-template-columns: minmax(0, 1fr); margin-top: 12px; border-radius: 4px; }
.annotation { text-align: center; margin: 0 12px 14px; color: var(--ink); }
@media (hover: hover) {
  .board-section:not(:hover, :focus-within) .add { opacity: 0; }
}
.board-section:not(.live) article {
  user-select: none;
  :deep(:is(.example-content, .composition-preview, .annotation, .summary)),
  :deep(:is(.example-content, .composition-preview) *) { user-select: none; cursor: default; }
  :deep(:is([data-product-slot], [data-card-child], [data-composition-part])) { pointer-events: auto; }
}
.board-section:not(.live) article:not(.component)[data-selected=false]:hover { outline: 1px solid var(--accent); }
.board-section:not(.live) article.component :deep(.composition-preview) {
  outline: 1px dashed var(--component);
  border-radius: 12px;
}
.product-canvas:has(article.component[data-selected=true]) .selection-box { color: var(--component); }
.board-section:not(.live) article :deep(:is([data-card-child], [data-product-slot]):hover:not(:has([data-card-child]:hover, [data-product-slot]:hover))) {
  outline: 1px solid var(--accent);
  outline-offset: 1px;
}
.selection-box {
  position: absolute;
  pointer-events: none;
  color: var(--accent);
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--paper) 75%, transparent), 0 0 0 3.5px currentColor;
  i {
    position: absolute;
    width: 7px; height: 7px;
    box-sizing: border-box;
    border: 1px solid currentColor;
    background: var(--paper);
    left: -6px; top: -6px;
    &:nth-child(even) { left: auto; right: -6px; }
    &:nth-child(n+3) { top: auto; bottom: -6px; }
  }
}
.handle {
  position: absolute;
  pointer-events: auto;
  touch-action: none;
  width: 18px;
  height: 18px;
  display: grid;
  place-items: center;
  &[data-resize*='w'] { left: -12px; }
  &[data-resize*='e'] { right: -12px; }
  &[data-resize*='n'] { top: -12px; }
  &[data-resize*='s'] { bottom: -12px; }
  &[data-resize='w'], &[data-resize='e'] { top: 6px; height: calc(100% - 12px); }
  &[data-resize='n'], &[data-resize='s'] { left: 6px; width: calc(100% - 12px); }
  &::after {
    content: '';
    box-sizing: border-box;
    width: 8px;
    height: 8px;
    border: 1px solid currentColor;
    background: var(--paper);
  }
  &:hover::after { background: currentColor; }
}
.size-label {
  position: absolute;
  top: calc(100% + 12px);
  left: 50%;
  transform: translateX(-50%);
  padding: 2px 7px;
  border-radius: 4px;
  background: var(--accent);
  color: white;
  font: 500 11px/16px 'Geist Variable', sans-serif;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.component-handle {
  width: 14px; height: 14px;
  &[data-resize*='w'] { left: -10px; }
  &[data-resize*='e'] { right: -10px; }
  &[data-resize*='n'] { top: -10px; }
  &[data-resize*='s'] { bottom: -10px; }
}
.token-size { color: var(--ink); background: rgb(from var(--paper) r g b / 1); border: 1px solid var(--accent); }
.highlight { outline: 2px solid var(--accent); }
.board-section :deep([data-card-drop]) { outline: 2px solid var(--accent); outline-offset: -2px; }
.board-group.highlight { outline-offset: 8px; }
.canvas-tools, .empty {
  position: absolute;
  left: 50%;
  transform: translateX(-50%);
  bottom: 12px;
  display: flex;
  align-items: center;
  cursor: default;
  gap: 4px;
  padding: 4px;
  background: var(--paper);
  border: 1px solid var(--line);
  border-radius: 10px;
  font-variant-numeric: tabular-nums;
}
.canvas-tools :deep(button) {
  font: 500 13px/18px 'Geist Variable', sans-serif;
  border: 0;
  box-shadow: none;
  border-radius: 6px;
  color: var(--ink);
  background: transparent;
  min-width: 32px;
  height: 32px;
  &:hover { background: color-mix(in srgb, var(--ink) 8%, transparent); }
}
.empty { flex-direction: column; top: 35%; bottom: auto; width: max-content; max-width: 85%; padding: 16px; text-align: center; }
</style>
