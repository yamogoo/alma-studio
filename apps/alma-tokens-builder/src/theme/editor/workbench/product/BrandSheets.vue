<script setup lang="ts">
import { nextTick, ref, watch } from 'vue';
import { DeleteIcon, IconButton, PlusIcon } from '@alma-tokens/ds-vue';
import type { BrandSheet } from './brand';

const props = defineProps<{ sheets: BrandSheet[]; active: BrandSheet; editable: boolean }>();
const emit = defineEmits<{ select: [id: string]; update: [sheets: BrandSheet[], id: string] }>();
const nav = ref<HTMLElement>();
const editing = ref('');
const draft = ref('');
const confirming = ref(false);
function rename(sheet: BrandSheet) {
  if (!props.editable) return;
  confirming.value = false;
  editing.value = sheet.id;
  draft.value = sheet.title;
  nextTick(() => nav.value?.querySelector('input')?.select());
}
function finish() {
  const title = draft.value.trim();
  const id = editing.value;
  editing.value = '';
  if (title && id && props.sheets.some(row => row.id === id && row.title !== title)) {
    emit('update', props.sheets.map(row => row.id === id ? { ...row, title } : row), id);
  }
}
function add() {
  const sheet = { id: crypto.randomUUID(), title: 'Sheet ' + (props.sheets.length + 1), sections: [] };
  emit('update', [...props.sheets, sheet], sheet.id);
  rename(sheet);
}
function remove() {
  const remaining = props.sheets.filter(row => row.id !== props.active.id);
  if (remaining.length) emit('update', remaining, remaining[0].id);
}
watch([() => props.active.id, editing], () => {
  confirming.value = false;
  nav.value?.querySelector(editing.value ? 'input' : '[aria-current=true]')?.scrollIntoView({ inline: 'nearest', block: 'nearest' });
}, { flush: 'post' });
</script>

<template>
  <nav ref="nav" aria-label="Product sheets">
    <div class="strip">
      <template v-for="sheet in sheets" :key="sheet.id">
        <input v-if="editing === sheet.id" v-model="draft" aria-label="Sheet name"
          @keydown.enter.prevent="finish" @keydown.esc.stop="editing = ''" @blur="finish" />
        <button v-else :aria-current="active.id === sheet.id" :title="sheet.title" @click="$emit('select', sheet.id)"
          @dblclick="rename(sheet)">{{ sheet.title }}</button>
      </template>
    </div>
    <template v-if="editable">
      <IconButton label="Add sheet" title="Add sheet" size="sm" @click="add"><PlusIcon /></IconButton>
      <button class="rename" aria-label="Rename sheet" title="Rename sheet" @click="rename(active)">
        <svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
          <path d="m3 13 10-10a2.8 2.8 0 0 1 4 4L7 17H3zM11 5l4 4"/>
        </svg>
      </button>
      <IconButton v-if="sheets.length > 1" label="Delete sheet" title="Delete sheet" size="sm" @click="confirming = !confirming"><DeleteIcon /></IconButton>
    </template>
  </nav>
  <div v-if="confirming && editable" class="confirm">
    Delete “{{ active.title }}” and its {{ active.sections.length }} sections?
    <button @click="remove">Delete</button><button @click="confirming = false">Cancel</button>
  </div>
</template>

<style scoped>
nav, .strip, .confirm { display: flex; align-items: center; min-width: 0; gap: 4px; }
nav, .confirm { padding: 3px 8px; border-bottom: 1px solid var(--workspace-border); font: var(--shell-font); }
.strip { overflow-x: auto; scrollbar-width: thin; flex: 1; }
button, input {
  background: transparent;
  border: 0;
  color: var(--workspace-muted);
  font: inherit;
  height: var(--shell-height);
  padding: 0 8px;
  border-radius: var(--shell-radius);
  white-space: nowrap;
  flex: none;
  max-width: 180px;
  text-overflow: ellipsis;
  overflow: hidden;
}
input { width: 130px; outline-offset: -2px; color: inherit; }
button:hover { background: var(--workspace-hover); }
button[aria-current=true] { font-weight: 600; background: var(--shell-fill); color: var(--workspace-text); }
.rename { display: flex; padding: 4px; color: var(--workspace-text); }
.confirm { flex-wrap: wrap; overflow-wrap: anywhere; }
</style>
