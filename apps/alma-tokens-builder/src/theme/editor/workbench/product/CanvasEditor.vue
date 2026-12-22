<script setup lang="ts">
// Tab visits native controls. Enter/F2 or double-click edits the label.
// Enter saves, Shift+Enter adds a Text line, Escape cancels or returns to the canvas.
import { computed, onMounted, onUnmounted, ref, watch, type CSSProperties } from 'vue';
import { ArrowBackIcon, ArrowDownIcon, ArrowTopIcon, CheckIcon, CrossIcon, DeleteIcon, PlusIcon } from '@alma-tokens/ds-vue';
import EditIcon from 'alma-icons/vue/icons/EditOutline300';
import type { CanvasAction } from '../catalog/canvasContract';
import { cardParts, partLabel, sizeLabel } from './brand';
import type { ComponentChange, ComponentEditor } from './canvasEditing';

const props = defineProps<{
  editor: ComponentEditor;
  nested: boolean;
  box?: Record<string, string>;
  element?: Element;
  scale: number;
}>();
const emit = defineEmits<{ action: [action: CanvasAction]; parent: []; focusCanvas: [] }>();
const input = ref<HTMLInputElement | HTMLTextAreaElement>();
const draft = ref<string>();
const multiline = computed(() => props.editor.component === 'text');
const editing = computed(() => draft.value !== undefined);
function change(change: ComponentChange) {
  emit('action', { kind: 'changeComponent', target: props.editor.target, change });
}
function begin() {
  if (props.editor.text && !editing.value) draft.value = props.editor.text.value;
}
defineExpose({ begin });
watch(input, el => {
  if (!el) return;
  el.focus({ preventScroll: true });
  el.select();
}, { flush: 'post' });
function finish(save: boolean, focus = true) {
  if (draft.value === undefined) return;
  const value = multiline.value ? draft.value : draft.value.replace(/[\r\n]+/g, ' ');
  draft.value = undefined;
  if (save && value.trim() && value !== props.editor.text?.value) change({ kind: 'name', value });
  if (focus) emit('focusCanvas');
}
function blur() { finish(true, false); }
function leave(event: FocusEvent) {
  const editor = event.currentTarget as HTMLElement;
  if (input.value && !editor.contains(event.relatedTarget as Node | null)) blur();
}
onMounted(() => window.addEventListener('blur', blur));
onUnmounted(() => window.removeEventListener('blur', blur));
function keys(event: KeyboardEvent) {
  if (event.isComposing) return;
  if (event.key === 'Escape') finish(false);
  else if (event.key === 'Enter' && !(multiline.value && event.shiftKey)) finish(true);
  else return;
  event.preventDefault();
}
function toolKeys(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    if (editing.value) finish(false);
    else emit('focusCanvas');
  } else if (!editing.value && (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
    emit('action', { kind: event.shiftKey ? 'redo' : 'undo' });
  } else return;
  event.preventDefault();
}
function choose(axis: ComponentEditor['axes'][number], event: Event) {
  const index = Number((event.target as HTMLSelectElement).value);
  change({ kind: 'axis', key: axis.key, value: axis.choices[index] });
}

// Keep controls outside the zoom transform and clear of sibling hit targets.
// The selection measurements also change when a fixed-height section scrolls.
const position = computed(() => {
  if (!props.box || !props.element) return;
  const { left, top, width, height } = props.box;
  const x = parseFloat(left), y = parseFloat(top), w = parseFloat(width), h = parseFloat(height);
  if (x + w < 0 || x > innerWidth || y + h < 0 || y > innerHeight) return;
  const group = props.element.closest('.brand-samples');
  const samples = group?.getBoundingClientRect();
  // Use the card's top padding to leave the group heading readable.
  const card = group?.querySelector('[data-product-card]')?.getBoundingClientRect();
  const boundary = card ? card.top + 6 * props.scale : (samples?.top ?? y) + Math.min(8, 18 * props.scale - 8);
  const above = samples && samples.top >= 40 && y - samples.top < 240 ? Math.min(y - 10, boundary) : y - 10;
  const below = samples && samples.bottom < innerHeight - 95 ? samples.bottom + 6 : y + h + 10;
  const edge = above >= 46 ? above - 38 : below;
  return {
    left: (x + w / 2) + 'px', top: Math.max(8, Math.min(innerHeight - 98, edge)) + 'px',
    '--center': (x + w / 2) + 'px',
  };
});
const textStyle = computed<CSSProperties>(() => {
  if (!props.box || !props.element) return {};
  const { left, top, width, height } = props.box;
  const field = props.editor.component === 'field';
  const label = field ? props.element.querySelector('[data-part=label]') : props.element.querySelector('input');
  const style = getComputedStyle(label ?? props.element);
  const scale = Math.max(.65, props.scale);
  const w = Math.max(96, parseFloat(width));
  return {
    top, left: Math.max(4, Math.min(parseFloat(left), innerWidth - w - 4)) + 'px',
    width: Math.min(w, innerWidth - 8) / scale + 'px',
    minHeight: field ? '1lh' : parseFloat(height) / scale + 'px',
    transform: 'scale(' + scale + ')', fontFamily: style.fontFamily, fontSize: style.fontSize,
    fontWeight: style.fontWeight, letterSpacing: style.letterSpacing, lineHeight: style.lineHeight,
    textAlign: style.textAlign as CSSProperties['textAlign'],
  };
});
</script>

<template>
  <div v-if="position" class="component-editor" @pointerdown.stop @keydown.stop @focusout="leave">
    <div class="component-tools" role="group" :aria-label="editor.label + ' tools'" :style="position" @keydown="toolKeys">
      <template v-if="editing">
        <strong>{{ editor.text?.label }}</strong>
        <button type="button" aria-label="Cancel edit" title="Cancel (Esc)" @mousedown.prevent @click="finish(false)"><CrossIcon /></button>
        <button type="button" aria-label="Save edit" title="Save (Enter)" @mousedown.prevent @click="finish(true)"><CheckIcon /></button>
      </template>
      <template v-else>
        <button v-if="nested" type="button" aria-label="Select parent" title="Select parent (Esc)"
          @click="emit('focusCanvas'); emit('parent')"><ArrowBackIcon /></button>
        <button v-if="editor.text" class="edit-label" type="button" :aria-label="'Edit ' + editor.text.label"
          title="Edit text (Enter)" @click="begin"><EditIcon /><strong>{{ editor.label }}</strong></button>
        <strong v-else>{{ editor.label }}</strong>
        <template v-if="editor.component === 'card'">
          <button v-for="part in cardParts" :key="part" type="button" :aria-label="'Add to ' + partLabel(part)"
            aria-haspopup="dialog" @click="emit('action', { kind: 'addToCard', target: editor.target, part })">
            <PlusIcon />{{ partLabel(part).slice(4) }}
          </button>
        </template>
        <select v-for="axis in editor.axes" :key="axis.key" :aria-label="axis.label" :title="axis.label"
          :value="axis.value === undefined ? -1 : axis.choices.indexOf(axis.value)" @change="choose(axis, $event)">
          <option :value="-1">{{ axis.label }} · Inherit</option>
          <option v-for="(choice, index) in axis.choices" :key="index" :value="index">{{ sizeLabel(choice) }}</option>
        </select>
        <slot name="tools" />
        <template v-if="editor.siblings">
          <span class="divider" />
          <button type="button" aria-label="Move earlier" title="Move earlier" :disabled="editor.siblings.index === 0"
            @click="change({ kind: 'reorder', offset: -1 })"><ArrowTopIcon /></button>
          <button type="button" aria-label="Move later" title="Move later" :disabled="editor.siblings.index === editor.siblings.count - 1"
            @click="change({ kind: 'reorder', offset: 1 })"><ArrowDownIcon /></button>
        </template>
        <button type="button" aria-label="Delete selection" title="Delete selection"
          @click="emit('focusCanvas'); emit('action', { kind: 'remove' })"><DeleteIcon /></button>
      </template>
    </div>
    <textarea v-if="editing && multiline" ref="input" v-model="draft" rows="1"
      :aria-label="editor.text?.label" :style="textStyle" @keydown="keys" />
    <input v-else-if="editing" ref="input" v-model="draft" type="text"
      :aria-label="editor.text?.label" :style="textStyle" @keydown="keys" />
  </div>
</template>

<style scoped>
.component-editor {
  --tool-bg: rgb(from var(--paper) r g b / 1);
  position: absolute; inset: 0; z-index: 2; pointer-events: none;
}
.component-tools, textarea, input { position: absolute; pointer-events: auto; background: var(--tool-bg); color: var(--ink); }
.component-tools {
  display: flex; align-items: center; gap: 2px; padding: 4px; box-sizing: border-box;
  width: max-content; max-width: calc(100% - 16px); overflow-x: auto; white-space: nowrap;
  transform: translateX(clamp(calc(8px - var(--center)), -50%, calc(var(--canvas-width, 100vw) - var(--center) - 100% - 8px)));
  border-radius: 9px; border: 1px solid var(--line); box-shadow: 0 3px 12px rgb(0 0 0 / .16);
  cursor: default; font-size: 12px; line-height: 16px;
}
strong { font-weight: 580; }
.component-tools > strong { padding-inline: 6px; }
button, select {
  display: inline-flex; align-items: center; justify-content: center; gap: 4px;
  flex: none; background: transparent; color: inherit; border: 0; border-radius: 5px;
  height: 28px; min-width: 28px; padding: 0 6px; font: inherit; cursor: pointer;
}
button:disabled { opacity: .35; cursor: default; }
button :deep(svg) { width: 15px; height: 15px; flex: none; }
select {
  max-width: 108px; flex: 0 1 auto; min-width: 56px; field-sizing: content;
  background: color-mix(in srgb, var(--ink) 6%, var(--tool-bg));
}
option { background: var(--tool-bg); color: var(--ink); }
button:hover:enabled, select:hover { background: color-mix(in srgb, var(--ink) 10%, var(--tool-bg)); }
button:focus-visible, select:focus-visible { outline: 2px solid var(--accent); outline-offset: -2px; }
.divider { flex: none; width: 1px; height: 16px; background: var(--line); margin-inline: 2px; }
textarea, input {
  transform-origin: top left; field-sizing: content; max-height: 50vh; resize: none;
  display: block; box-sizing: border-box; padding: 0; margin: 0; border: 0;
  outline: 2px solid var(--accent); border-radius: 0; user-select: text; caret-color: var(--accent);
  overflow-wrap: anywhere;
}
input { padding-inline: 4px; }
@media (max-width: 460px) {
  .edit-label strong { display: none; }
  button { padding-inline: 3px; min-width: 24px; }
  select { padding-inline: 1px; }
  .divider { margin: 0; }
}
</style>
