<script setup lang="ts">
import { computed, nextTick, ref } from 'vue';
import { ComponentIcon, CrossIcon, PlusIcon, SearchInput } from '@alma-tokens/ds-vue';
import type { ClipboardCommand } from './clipboard';
import type { CatalogId } from '../catalog/entries';
import { compositionRows, type CardPath, entries, productGroups, itemName, sectionItems, sectionTitle, groupTitle, orderedSections, type BrandGroup, type BrandSection } from './brand';

const props = defineProps<{ definitions: import('./contracts/model').Definition[]; sections: BrandSection[]; target?: BrandGroup; selected: string; selectedSection?: string; path?: CardPath; pasteLabel?: string }>();
const emit = defineEmits<{ compose: [id?: string]; cancel: []; insert: [id: CatalogId]; select: [id: string, group?: boolean]; nested: [path: CardPath]; clipboard: [command: ClipboardCommand] }>();
const layers = ref(false);
const query = ref('');
function drag(event: DragEvent, id: CatalogId) {
  if (!event.dataTransfer) return;
  event.dataTransfer.effectAllowed = 'copy';
  event.dataTransfer.setData('application/x-alma-component', id);
}
const match = (value: string) => value.toLowerCase().replace(/\s/g, '').includes(query.value.toLowerCase().replace(/\s/g, ''));
const groups = computed(() => productGroups.map(({ group, entries }) => ({
  group, entries: entries.filter(entry => match([entry.label, group, entry.aliases].join(' '))),
})).filter(group => group.entries.length));
const count = computed(() => props.sections.flatMap(sectionItems).length);
const rows = computed(() => orderedSections(props.sections).map(section => ({
  ...section, groups: section.groups.map(group => ({
    ...group, items: group.items.filter(item => match([
      sectionTitle(section), section.description, groupTitle(group), group.description, item.name, item.component, item.annotation,
    ].join(' '))),
  })).filter(group => group.items.length),
})).filter(section => section.groups.length));
function tab(value: boolean) {
  if (value) emit('cancel');
  layers.value = value;
  query.value = '';
}
const list = ref<HTMLElement>();
function revealLayer() {
  if (!layers.value) return;
  query.value = '';
  nextTick(() => list.value?.querySelector('[aria-current=true]')?.scrollIntoView({ block: 'nearest' }));
}
defineExpose({ showKit: () => tab(false), revealLayer });
</script>

<template>
  <aside class="library" aria-label="Product library">
    <header>
      <button :aria-pressed="!layers" @click="tab(false)">Library</button>
      <button :aria-pressed="layers" @click="tab(true)">Layers · {{ count }}</button>
    </header>
    <div class="search"><SearchInput v-model="query" :placeholder="layers ? 'Find a layer' : 'Find component'" aria-label="Search library" size="sm" /></div>
    <button v-if="target" class="destination" aria-label="Cancel insertion into group" @click="$emit('cancel')">
      <span>Adding to {{ groupTitle(target) }}</span><CrossIcon />
    </button>
    <div v-if="layers" class="clipboard" role="group" aria-label="Layer actions">
      <button :disabled="!selected" title="Copy component (Ctrl/⌘ C)" @click="emit('clipboard', 'copy')">Copy</button>
      <button :disabled="!selected" title="Cut component (Ctrl/⌘ X)" @click="emit('clipboard', 'cut')">Cut</button>
      <button :disabled="!pasteLabel" :title="pasteLabel ? 'Paste into ' + pasteLabel + ' (Ctrl/⌘ V)' : 'Copy or cut a component first'"
        @click="emit('clipboard', 'paste')">Paste</button>
    </div>
    <div ref="list" class="list">
      <template v-if="layers">
        <section v-for="section in rows" :key="section.id" class="layer">
          <h3><button :aria-current="section.id === selectedSection || undefined" @click="$emit('select', section.id)">{{ sectionTitle(section) }}</button></h3>
          <div v-for="group in section.groups" :key="group.id">
            <button @click="$emit('select', group.items[0].id, true)">{{ groupTitle(group) }}</button>
            <template v-for="item in group.items" :key="item.id">
              <button :aria-current="item.id === selected" :class="{ ancestor: item.id === selected && path?.length }" @click="$emit('select', item.id)">
                <ComponentIcon /><span>{{ itemName(item) }}<small v-if="itemName(item) !== entries.get(item.component)?.label">{{ entries.get(item.component)?.label }}</small></span>
              </button>
              <div v-if="item.id === selected && !item.definitionId" class="children">
                <template v-for="row in compositionRows(item)" :key="row.label + JSON.stringify(row.path)">
                  <button v-if="row.child" :style="{ paddingLeft: Math.min(60, 32 + 10 * row.depth) + 'px' }"
                    :aria-pressed="JSON.stringify(row.path) === JSON.stringify(path)" @click="$emit('nested', row.path)">
                    <ComponentIcon /><span>{{ row.child.name || entries.get(row.child.component)?.label }}<small>{{ row.label }}</small></span>
                  </button>
                  <small v-else :style="{ paddingLeft: Math.min(60, 32 + 10 * row.depth) + 'px' }">{{ row.label }}</small>
                </template>
              </div>
            </template>
          </div>
        </section>
        <p v-if="!rows.length">{{ count ? 'No matching layers' : 'Add a component from the UI kit.' }}</p>
      </template>
      <template v-else>
        <section>
          <h3>Product components</h3>
          <button v-if="!definitions.some(d => d.id === 'floatingToolbar')" @click="emit('compose', 'addFloatingToolbar')"><PlusIcon />Add FloatingToolbar</button>
          <button v-if="!definitions.some(d => d.id === 'searchBar')" @click="emit('compose', 'examples')"><PlusIcon />Add composition examples</button>
          <button v-for="d in definitions.filter(d => match(d.name))" :key="d.id" @click="emit('compose', d.id)"><ComponentIcon />{{ d.name }}</button>
        </section>
        <section v-for="{ group, entries } in groups" :key="group">
          <h3>{{ group }}</h3>
          <button v-for="entry in entries" :key="entry.id" draggable="true" @dragstart="drag($event, entry.id)" :aria-label="'Insert ' + entry.label" @click="$emit('insert', entry.id)">
            <ComponentIcon /><span>{{ entry.label }}</span><PlusIcon />
          </button>
        </section>
        <p v-if="!groups.length">No matching components</p>
      </template>
    </div>
  </aside>
</template>

<style scoped>
.library { background: var(--workspace-bg); display: flex; flex-direction: column; border-right: 1px solid var(--workspace-border); min-height: 0; }
header { display: flex; padding: 8px; gap: 2px; }
.search { padding: 0 12px 8px; }
.list { overflow: auto; padding: 0 8px 12px; min-height: 0; }
button {
  display: flex;
  align-items: center;
  padding: 8px;
  gap: 8px;
  width: 100%;
  color: inherit;
  background: transparent;
  border: none;
  border-radius: 6px;
  font: inherit;
  font-size: 13px;
  line-height: 18px;
  text-align: left;
}
button:hover:not(:disabled) { background: var(--workspace-hover); }
.clipboard { display: flex; padding: 0 8px 6px; gap: 2px; border-bottom: 1px solid var(--workspace-border); }
.clipboard button { justify-content: center; padding: 5px; font-size: 12px; }
.clipboard button:disabled { color: var(--workspace-muted); opacity: .6; }
header button { justify-content: center; white-space: nowrap; color: var(--workspace-muted); }
button[aria-pressed=true], button[aria-current=true]:not(.ancestor) { font-weight: 600; background: var(--workspace-control); color: var(--workspace-text); }
button :deep(svg) { width: 15px; height: 15px; color: var(--workspace-muted); flex-shrink: 0; }
button span { flex: 1; overflow-wrap: anywhere; }
h3, small, p { display: block; color: var(--workspace-muted); font-size: 12px; }
h3 { margin: 16px 8px 4px; font-weight: 550; }
.destination { padding-inline: 16px; background: var(--workspace-control); }
.children > small { padding-block: 4px; }
.children button { padding-block: 5px; font-size: 12px; }
.layer h3 { margin: 8px 0 0; color: inherit; }
.layer button { overflow-wrap: anywhere; }
.layer > div { border-left: 1px solid var(--workspace-border); margin-left: 12px; }
.layer > div button[aria-current] { padding-left: 20px; }
</style>
