<script setup lang="ts">
import { compositions } from '@alma-tokens/tokens/compositions';
import { treeRows } from './contracts/layoutTree';
import { computed, nextTick, ref } from 'vue';
import { ComponentIcon, CrossIcon, PlusIcon, SearchInput } from '@alma-tokens/ds-vue';
import OriginRow from '../OriginRow.vue';
import OriginFilter from '../OriginFilter.vue';
import { matchesOrigin, type ComponentOrigin, type OriginFilter as Filter, type OriginTarget } from '../componentOrigin';
import type { CatalogId } from '../catalog/entries';
import { compositionRows, type CardPath, entries, productGroups, itemName, sectionItems, sectionTitle, groupTitle, orderedSections, type BrandGroup, type BrandSection } from './brand';

const props = defineProps<{ assignments?:import('../../themeScopes').ThemeScopes['instances']; origin: (target: OriginTarget) => ComponentOrigin; definitions: import('./contracts/model').Definition[]; sections: BrandSection[]; target?: BrandGroup; selected: string; selectedSection?: string; activePart?: string; path?: CardPath }>();
const emit = defineEmits<{ part: [id: string]; source: [target: OriginTarget]; compose: [id?: string]; cancel: []; insert: [id: CatalogId]; select: [id: string, group?: boolean]; nested: [path: CardPath] }>();
const layers = ref(false);
const query = ref('');
function drag(event: DragEvent, id: CatalogId) {
  if (!event.dataTransfer) return;
  event.dataTransfer.effectAllowed = 'copy';
  event.dataTransfer.setData('application/x-alma-component', id);
}
const match = (value: string) => value.toLowerCase().replace(/\s/g, '').includes(query.value.toLowerCase().replace(/\s/g, ''));
const typeFilter = ref<Filter>('All');
const products = computed(() => props.definitions.filter(d => match(d.name))
  .map(d => ({ id: d.id, name: d.name, origin: props.origin({ definition: d.id }) }))
  .filter(d => matchesOrigin(d.origin, typeFilter.value)));
const groups = computed(() => productGroups.map(({ group, entries }) => ({
  group, entries: entries.filter(entry => match([entry.label, group, entry.aliases].join(' ')))
    .map(entry => ({ ...entry, origin: props.origin({ kit: entry.id }) }))
    .filter(entry => matchesOrigin(entry.origin, typeFilter.value)),
})).filter(group => group.entries.length));
const layersForSelection = computed(() => {
  const item = props.sections.flatMap(sectionItems).find(item => item.id === props.selected);
  if (!item) return [];
  const d = item.definitionId ? props.definitions.find(d => d.id === item.definitionId) :
    !Object.keys(item.slots ?? {}).length && Object.hasOwn(compositions, item.component)
      ? compositions[item.component as keyof typeof compositions] : undefined;
  return d ? treeRows(d) : [];
});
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
    <div class="search">
      <SearchInput v-if="layers" v-model="query" placeholder="Find a layer" aria-label="Search library" size="sm" />
      <OriginFilter v-else v-model="typeFilter">
        <SearchInput v-model="query" placeholder="Find component" aria-label="Search library" size="sm" />
      </OriginFilter>
    </div>
    <button v-if="target" class="destination" aria-label="Cancel insertion into group" @click="$emit('cancel')">
      <span>Adding to {{ groupTitle(target) }}</span><CrossIcon />
    </button>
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
              <div v-if="item.id === selected && layersForSelection.length" class="children">
                <button v-for="{part, depth} in layersForSelection" :key="part.id" :aria-pressed="part.id === activePart"
                  :data-layer-part="part.id" :style="{ paddingInlineStart: Math.min(66, 18 + depth * 9) + 'px' }"
                  @click="emit('part', part.id)">
                  <ComponentIcon /><span>{{ part.name }}</span>
                  <small v-if="item.definitionId && assignments?.[item.id]?.[item.definitionId+'/'+part.id]" title="Theme scope">◆</small>
                </button>
              </div>
              <div v-else-if="item.id === selected && !item.definitionId" class="children">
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
          <template v-if="definitions.some(d => d.pattern)">
            <h3>Patterns</h3>
            <button v-for="d in definitions.filter(d => d.pattern && match(d.name))" :key="d.id" @click="emit('compose',d.id)"><PlusIcon />{{ d.name }}</button>
          </template>
          <h3>Product components</h3>
          <button v-if="!definitions.some(d => d.id === 'floatingToolbar')" @click="emit('compose', 'addFloatingToolbar')"><PlusIcon />Add FloatingToolbar</button>
          <button v-if="!definitions.some(d => d.id === 'searchBar')" @click="emit('compose', 'examples')"><PlusIcon />Add composition examples</button>
          <OriginRow v-for="d in products" :key="d.id" :label="d.name" :origin="d.origin" :data-definition-id="d.id"
            @source="emit('source', $event)" @click="emit('compose', d.id)" />
        </section>
        <section v-for="{ group, entries } in groups" :key="group">
          <h3>{{ group }}</h3>
          <OriginRow insert :label="entry.label" :origin="entry.origin" @source="emit('source', $event)" v-for="entry in entries" :key="entry.id" draggable="true" @dragstart="drag($event, entry.id)" :aria-label="'Insert ' + entry.label" @click="$emit('insert', entry.id)" />
        </section>
        <p v-if="!groups.length && !products.length">No matching components</p>
      </template>
    </div>
  </aside>
</template>

<style scoped>
.library { background: var(--workspace-bg); display: flex; flex-direction: column; border-right: 1px solid var(--workspace-border); min-height: 0; }
header { display: flex; padding: 8px; gap: 2px; }
.search { padding: 0 12px 8px; }
.list { overflow: auto; padding: 0 8px 12px; min-height: 0; }
button, .list :deep(.origin-row) {
  display: flex;
  align-items: center;
  padding: 4px 8px;
  min-height: var(--shell-height);
  gap: 8px;
  width: 100%;
  color: inherit;
  background: transparent;
  border: none;
  border-radius: var(--shell-radius);
  font: var(--shell-font);
  text-align: left;
}
.list :deep(.origin-row) { gap: 4px; padding-inline: 4px; }
.list :deep(.origin-row[data-composite] svg) { width: 12px; height: 12px; }
button:hover:not(:disabled), .list :deep(.origin-row:hover) { background: var(--workspace-hover); }
header button { justify-content: center; white-space: nowrap; color: var(--workspace-muted); }
button[aria-pressed=true], button[aria-current=true]:not(.ancestor) { font-weight: 600; background: var(--shell-fill); color: var(--workspace-text); }
button :deep(svg), .list :deep(.origin-row svg) { width: 15px; height: 15px; color: var(--workspace-muted); flex-shrink: 0; }
button > span { flex: 1; overflow-wrap: anywhere; }
h3, small, p { display: block; color: var(--workspace-muted); font-size: var(--shell-font-size); }
h3 { margin: 16px 8px 4px; font-weight: 550; }
.destination { padding-inline: 16px; background: var(--workspace-control); }
.children > small { padding-block: 4px; }
.layer h3 { margin: 8px 0 0; color: inherit; }
.layer button { overflow-wrap: anywhere; }
.layer > div { border-left: 1px solid var(--workspace-border); margin-left: 12px; }
.layer > div button[aria-current] { padding-left: 20px; }
</style>
