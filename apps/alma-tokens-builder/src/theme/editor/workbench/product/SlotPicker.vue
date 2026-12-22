<script setup lang="ts">
// Modal picker. Tab stays in the dialog. Arrows and Home/End navigate while
// focus stays in the search field. Enter picks an item, Escape cancels.
import { computed, nextTick, ref, useId, watch } from 'vue';
import { Button, ComponentIcon, Dialog, Icon, SearchIcon } from '@alma-tokens/ds-vue';
import type { CatalogId } from '../catalog/entries';
import { entries, productGroups, type CardPart } from './brand';
import { acceptsSlot, fieldControls } from './slots';

const props = defineProps<{ owner: CatalogId; side: string; label: string; current?: CatalogId; allowOutlet?: boolean; part?: CardPart; multiple?: boolean }>();
const emit = defineEmits<{ insert: [ids: CatalogId[]]; outlet: []; close: [] }>();
const search = ref<HTMLInputElement>();
const batch = ref(false);
const pending = ref<CatalogId[]>([]);
function pick(id: CatalogId) {
  if (!batch.value) return emit('insert', [id]);
  pending.value.push(id);
  search.value?.focus();
  search.value?.select();
}
function toggleBatch() {
  batch.value = !batch.value;
  pending.value = [];
  search.value?.focus();
}

const listId = useId();
const query = ref('');
const active = ref(0);
const showOutlet = computed(() => props.allowOutlet && !batch.value && 'slot'.includes(query.value.trim().toLowerCase()));
const choices = computed(() => {
  const rows = productGroups.flatMap(({ group, entries }) =>
    entries.filter(entry => acceptsSlot(props.owner, props.side, entry.id)).map(entry => ({ ...entry, group })));
  const common = props.owner === 'field' && props.side === 'default' ? fieldControls
    : props.part === 'header' ? ['text', 'badge', 'avatar', 'almaBrand', 'iconButton']
    : props.part === 'content' ? ['text', 'image', 'field', 'input', 'separator', 'card']
    : props.part === 'footer' || props.side === 'actions' ? ['button', 'iconButton', 'link']
    : ['icon', 'badge', 'avatar', 'text', 'button', 'spinner', 'almaBrand'];
  const rank = (id: CatalogId) => id === props.current ? -1 : common.includes(id) ? common.indexOf(id) : common.length;
  return rows.sort((a, b) => rank(a.id) - rank(b.id));
});
const matches = computed(() => {
  const words = query.value.trim().toLowerCase().split(/\s+/);
  if (!words[0]) return choices.value;
  return choices.value.filter(entry => {
    const text = [entry.label, entry.name, entry.aliases, entry.group].join(' ').toLowerCase();
    return words.every(word => text.includes(word));
  }).sort((a, b) => Number(b.name.toLowerCase() === words.join('')) - Number(a.name.toLowerCase() === words.join('')));
});
const highlighted = computed(() => matches.value[active.value]);
const optionId = (id: CatalogId) => listId + '-' + id;
function show(index: number) {
  active.value = index;
  nextTick(() => {
    if (highlighted.value) document.getElementById(optionId(highlighted.value.id))?.scrollIntoView({ block: 'nearest' });
  });
}
watch(query, () => show(0));
function keys(event: KeyboardEvent) {
  const length = matches.value.length;
  if (event.isComposing || event.metaKey || event.ctrlKey) return;
  if (!length) {
    if (event.key === 'Enter' && showOutlet.value) {
      event.preventDefault();
      emit('outlet');
    }
    return;
  }
  switch (event.key) {
    case 'ArrowDown': show((active.value + 1) % length); break;
    case 'ArrowUp': show((active.value + length - 1) % length); break;
    case 'Home': show(0); break;
    case 'End': show(length - 1); break;
    case 'Enter': if (highlighted.value) pick(highlighted.value.id); break;
    default: return;
  }
  event.preventDefault();
}
</script>

<template>
  <Dialog :open="true" :title="part ? 'Add to ' + label : entries.get(owner)!.label + ' · ' + label + ' slot'"
    content-class="slot-picker-dialog" :initial-focus-el="() => search ?? null" @update:open="!$event && emit('close')">
    <div class="picker" :style="{ '--rows': Math.min(choices.length, 9) }">
      <label class="search">
        <SearchIcon />
        <input ref="search" v-model="query" role="combobox" aria-label="Find slot component"
          placeholder="Search UI kit" autocomplete="off" aria-expanded="true" aria-autocomplete="list"
          :aria-controls="listId" :aria-activedescendant="highlighted && optionId(highlighted.id)" @keydown="keys" />
      </label>
      <Button v-if="showOutlet" size="sm" intent="action"
        treatment="subtle" @click="emit('outlet')">+ Add slot</Button>
      <div :id="listId" role="listbox" :aria-multiselectable="batch || undefined" aria-label="UI kit components" class="options">
        <div v-for="(entry, index) in matches" :id="optionId(entry.id)" :key="entry.id"
          role="option" :aria-selected="batch ? pending.includes(entry.id) : entry.id === current" :aria-label="entry.label" :class="{ active: index === active }"
          @pointermove="active = index" @mousedown.prevent @click="pick(entry.id)">
          <ComponentIcon /><span>{{ entry.label }}</span><small>{{ entry.group }}</small>
          <Icon v-if="entry.id === current || pending.includes(entry.id)" name="check" />
        </div>
      </div>
      <p v-if="!matches.length && !showOutlet">No components match this search.</p>
      <div v-if="batch" class="pending" role="group" aria-label="Insertion order" aria-live="polite">
        <small v-if="!pending.length">Pick components in order. Pick one again to add another.</small>
        <button v-for="(id, index) in pending" :key="index" type="button"
          :aria-label="'Remove ' + entries.get(id)?.label + ' ' + (index + 1)" @click="pending.splice(index, 1)">
          {{ index + 1 }}. {{ entries.get(id)?.label }} <Icon name="close" size="sm" />
        </button>
      </div>
    </div>
    <template #footer>
      <footer>
        <Button v-if="multiple" size="sm" intent="action" treatment="transparent" :aria-pressed="batch"
          @click="toggleBatch">{{ batch ? 'Single select' : 'Select multiple' }}</Button>
        <small v-else role="status">{{ matches.length }} {{ matches.length === 1 ? 'component' : 'components' }}</small>
        <Button size="sm" intent="action" treatment="subtle" @click="emit('close')">Cancel</Button>
        <Button v-if="batch" size="sm" intent="accent" :disabled="!pending.length" @click="emit('insert', pending)">
          Insert {{ pending.length }}
        </Button>
      </footer>
    </template>
  </Dialog>
</template>

<style scoped lang="scss">
@use '../../../../../../../packages/tokens/scss/prefix' as *;
:global(.#{$prefix}-dialog__content.slot-picker-dialog) {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 16px;
  width: min(424px, calc(100vw - 32px));
  max-height: calc(100dvh - 32px);
  overflow-y: auto;
  padding: 20px;
  box-sizing: border-box;
  color: var(--#{$prefix}-color-text-primary-fg);
}
.picker { display: grid; min-width: 0; gap: 8px; font: var(--shell-font); }
.search, [role=option], footer { display: flex; align-items: center; gap: 10px; }
.search { padding: 0 8px; min-height: var(--shell-height); background: var(--shell-fill); border-radius: var(--shell-radius); }
.search:focus-within { outline: 2px solid var(--#{$prefix}-color-focus-border); }
input { text-align: start; min-width: 0; flex: 1; color: inherit; background: none; font: inherit; border: 0; outline: none; }
.options, p { grid-area: 2 / 1; }
.options { --row-height: var(--shell-height); min-width: 0; height: min(46dvh, calc(var(--rows) * var(--row-height))); overflow-y: auto; overscroll-behavior: contain; }
[role=option] { min-height: var(--row-height); padding: 4px 8px; border-radius: var(--shell-radius); cursor: pointer; box-sizing: border-box; }
[role=option].active { background: var(--#{$prefix}-color-control-secondary-bg); }
[role=option][aria-selected=true] { font-weight: 600; }
span { flex: 1; overflow-wrap: anywhere; }
small, p, .picker :deep(svg) { color: var(--#{$prefix}-color-text-secondary-fg); }
small { font-size: inherit; }
p { text-align: center; align-self: center; margin: 0; }
footer { flex-wrap: wrap; gap: 6px; }
footer > :first-child { margin-right: auto; }
.pending { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; max-height: 108px; overflow: auto; }
.pending button {
  display: inline-flex; align-items: center; gap: 5px; padding: 5px 7px;
  border: 1px solid var(--#{$prefix}-color-separator-default-border);
  border-radius: 6px; background: transparent; color: inherit; font: inherit; font-size: inherit; cursor: pointer;
}
.pending button:hover { background: var(--#{$prefix}-color-control-secondary-bg); }
</style>
