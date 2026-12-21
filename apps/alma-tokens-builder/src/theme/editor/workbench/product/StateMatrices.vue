<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { SearchInput, useAlmaTheme } from '@alma-tokens/ds-vue';
import type { CanvasAction, ProductScene } from '../catalog/canvasContract';
import { intentLabel } from '../catalog/entries';
import CatalogExample from '../catalog/CatalogExample.vue';
import SlotContent from './SlotContent.vue';
import CompositionPreview from './CompositionPreview.vue';
import { logoLabel, sizeLabel } from './brand';
import { matrixIndex, matrixPage } from './stateMatrices';
import type { Values } from './contracts/model';

const props = defineProps<{ scene: ProductScene }>();
defineEmits<{ action: [action: CanvasAction] }>();
const { components } = useAlmaTheme();
const sheet = ref('');
const query = ref('');
const chosen = ref('');
const page = ref(0);
const pageSize = 12;
const directory = computed(() => matrixIndex(props.scene, components.value, sheet.value));
const filtered = computed(() => {
  const search = query.value.toLowerCase().replace(/[.\s]/g, '');
  return directory.value.matrices.filter(row => row.key.toLowerCase().replaceAll('.', '').includes(search));
});
const current = computed(() => filtered.value.find(row => row.key === (chosen.value || directory.value.preferred)) ?? filtered.value[0]);
const pages = computed(() => Math.ceil((current.value?.count ?? 0) / pageSize));
const rows = computed(() => current.value ? matrixPage(current.value, page.value * pageSize, pageSize) : []);
const scroll = ref<HTMLElement>();
const navigation = ref<HTMLElement>();
watch([() => current.value?.key, navigation], () => {
  navigation.value?.querySelector('[aria-current=true]')?.scrollIntoView({ block: 'nearest' });
}, { flush: 'post' });
watch([sheet, () => current.value?.key], () => { page.value = 0; });
watch(pages, count => { page.value = Math.max(0, Math.min(page.value, count - 1)); });
watch([page, sheet, () => current.value?.key], () => scroll.value?.scrollTo(0, 0), { flush: 'post' });

function describe(values: Values) {
  return Object.entries(values).filter(([key, value]) => !['intent', 'size'].includes(key) && value !== false)
    .map(([key, value]) => key === 'logo' ? logoLabel(value) : value === true ? intentLabel(key) : value).join(' · ');
}
</script>

<template>
  <main class="matrices" aria-label="State matrices">
    <aside aria-label="Used components">
      <label>
        <span>Scope</span>
        <select v-model="sheet" aria-label="Matrix scope">
          <option value="">All sheets</option>
          <option v-for="row in scene.sheets" :key="row.id" :value="row.id">{{ row.title }}</option>
        </select>
      </label>
      <SearchInput v-model="query" aria-label="Find a matrix" placeholder="Component or intent" size="sm" />
      <nav ref="navigation" aria-label="Matrices">
        <button v-for="family in filtered" :key="family.key" :aria-current="current?.key === family.key"
          :aria-label="family.key" @click="chosen = family.key">
          <span>{{ family.name }}<span v-if="family.intent != null" class="muted">.{{ family.intent }}</span></span>
          <small>{{ family.count }}</small>
        </button>
      </nav>
      <select v-if="current" class="compact" aria-label="Choose matrix" :value="current.key"
        @change="chosen = ($event.target as HTMLSelectElement).value">
        <option v-for="family in filtered" :key="family.key" :value="family.key">{{ family.key }}</option>
      </select>
    </aside>
    <section v-if="current" :key="current.key" class="matrix" :data-matrix="current.key">
      <header>
        <div>
          <h1>{{ current.name }}<span v-if="current.intent != null" class="muted">.{{ current.intent }}</span></h1>
          <p class="muted">{{ current.count }} {{ current.count === 1 ? 'example' : 'examples' }} · {{ current.columns.length }} states</p>
        </div>
        <div v-if="pages > 1" class="pagination">
          <button :disabled="!page" @click="page--">Previous</button>
          <span aria-live="polite">{{ page + 1 }} / {{ pages }}</span>
          <button :disabled="page + 1 === pages" @click="page++">Next</button>
        </div>
      </header>
      <div ref="scroll" class="scroll" role="region" tabindex="0" :aria-label="current.key + ' states'">
        <table :aria-label="current.key">
          <thead>
            <tr>
              <th scope="col">Variant</th>
              <th v-for="column in current.columns" :key="column.label" scope="col">{{ column.label }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(row, index) in rows" :key="page + '-' + index + '-' + row.source.id + JSON.stringify(row.props)"
              :data-source="row.source.id">
              <th scope="row">
                <div class="heading">
                  <strong>{{ row.source.group === 'Default' ? row.label : row.source.group }}</strong>
                  <code v-if="row.props.size != null">{{ sizeLabel(row.props.size) }}</code>
                </div>
                <small v-if="describe(row.props)">{{ describe(row.props) }}</small>
                <button class="source" :title="row.source.path" :aria-label="'Show on canvas · ' + row.source.path"
                  @click="$emit('action', { kind: 'locate', id: row.source.id })">{{ row.source.location }} <span aria-hidden="true">↗</span></button>
              </th>
              <td v-for="column in current.columns" :key="column.label" :data-state="column.label">
                <span class="compact">{{ column.label }}</span>
                <div class="specimen" inert>
                  <CompositionPreview v-if="row.node" :tree="scene.instances![row.source.id]" :definitions="scene.definitions!"
                    :item-id="row.source.id" :specimen="{ ...row.node, props: { ...row.node.props, ...column.props } }" />
                  <SlotContent v-else-if="row.icon" owner="matrix" :slot="{ ...row.icon, props: { ...row.icon.props, ...column.props } }" />
                  <CatalogExample v-else :id="current.component" :label="row.label"
                    :variant="{ ...row.props, ...row.image, ...column.props }" :assignments="row.slots" />
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
    <section v-else class="empty" role="status">
      <h1>{{ directory.matrices.length ? 'No matching matrices' : 'No components with preview states' }}</h1>
      <p>{{ directory.matrices.length ? 'Try another component or intent.' : 'Add a component such as Button in Product DS to see its states here.' }}</p>
      <button v-if="query" @click="query = ''">Clear search</button>
    </section>
  </main>
</template>

<style scoped lang="scss">
@use '../../../../../../../packages/tokens/scss/prefix' as *;
.matrices {
  --paper: var(--#{$prefix}-color-page-bg);
  --ink: var(--#{$prefix}-color-text-primary-fg);
  --sub: var(--#{$prefix}-color-text-secondary-fg);
  --line: var(--#{$prefix}-color-separator-default-border);
  --wash: color-mix(in srgb, var(--ink) 5%, var(--paper));
  --focus: var(--#{$prefix}-color-accessibility-focusring-border);
  // Match the two surfaces behind a specimen on the Product DS canvas.
  --plane: color-mix(in srgb, var(--ink) 4%, var(--#{$prefix}-color-canvas-bg));
  --sheet: linear-gradient(var(--paper), var(--paper)), var(--plane);
  background: var(--sheet); color: var(--ink);
  font: 14px/1.45 var(--#{$prefix}-typography-sans-fontfamily);
  display: grid; grid-template-columns: clamp(208px, 17vw, 264px) minmax(0, 1fr); height: 100dvh;
  grid-template-rows: minmax(0, 1fr);
}
aside { border-right: 1px solid var(--line); padding: 16px 12px 0; display: flex; flex-direction: column; gap: 12px; min-width: 0; }
label { display: flex; align-items: center; gap: 12px; color: var(--sub); font-size: 13px; }
select { flex: 1; min-width: 0; max-width: 100%; font: inherit; color: var(--ink); background: var(--paper); padding: 6px; border-radius: 6px; border: 1px solid var(--line); }
nav { overflow: auto; padding-bottom: 16px; }
button { font: inherit; color: inherit; border: 0; background: transparent; padding: 6px 8px; border-radius: 6px; cursor: pointer; }
button:enabled:hover { background: var(--wash); }
button:disabled { opacity: .45; cursor: default; }
button:focus-visible, select:focus-visible, .scroll:focus-visible { outline: 2px solid var(--focus); outline-offset: -2px; }
nav button { display: flex; gap: 8px; justify-content: space-between; width: 100%; text-align: left; overflow-wrap: anywhere; align-items: baseline; font-size: 13px; padding-block: 9px; }
nav button[aria-current=true] { font-weight: 600; background: color-mix(in srgb, var(--ink) 9%, var(--paper)); }
h1, p { margin: 0; }
h1 { font-size: clamp(22px, 2.1vw, 30px); font-weight: 600; line-height: 1.25; letter-spacing: -.03em; overflow-wrap: anywhere; }
.muted, small { color: var(--sub); }
small { font-size: 12px; display: block; }
.matrix { display: flex; flex-direction: column; min-width: 0; padding: clamp(16px, 2.4vw, 40px); padding-bottom: 0; }
header, .pagination, .heading { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; }
header { justify-content: space-between; margin-bottom: 24px; }
header p { margin-top: 6px; font-size: 13px; }
.pagination, nav small { font-variant-numeric: tabular-nums; }
.pagination { font-size: 12px; }
.pagination button { border: 1px solid var(--line); }
.scroll { overflow: auto; container-type: inline-size; flex: 1; }
table { border-collapse: separate; border-spacing: 0; width: 100%; }
th, td { padding: 16px 6px; border-bottom: 1px solid var(--line); }
th { font-size: 13px; font-weight: 500; }
thead th { position: sticky; top: 0; z-index: 2; color: var(--sub); background: var(--sheet); padding-block: 12px; }
th:first-child { text-align: left; position: sticky; left: 0; background: var(--sheet); min-width: 144px; width: 16%; z-index: 1; overflow-wrap: anywhere; }
thead th:first-child { z-index: 3; }
strong { font-weight: 600; font-size: 14px; }
code { font-size: 12px; padding: 1px 5px; border-radius: 4px; background: var(--wash); }
th small { margin-top: 4px; }
.source { font-size: 12px; color: var(--sub); margin: 4px 0 -4px -6px; padding: 4px 6px; text-align: left; }
.source:hover { text-decoration: underline; }
.specimen { min-width: 104px; display: grid; justify-items: center; align-items: center; pointer-events: none; }
.specimen :deep(> .example-content) { inline-size: max-content; max-inline-size: 290px; }
.specimen :deep(> .example-content:has(input:not([type=checkbox],[type=radio]),textarea,select)) { inline-size: clamp(140px, 15cqi, 220px); }
.specimen :deep(> .example-content[data-component=image]) { inline-size: min(260px, 38cqi); }
.specimen :deep(> .example-content[data-component=interactiveCard]) { inline-size: clamp(144px, 15cqi, 240px); }
.compact { display: none; }
.empty { padding: clamp(16px, 4vw, 56px); }
.empty p { color: var(--sub); margin: 8px 0; }
@media (max-width: 850px) {
  .matrices { grid-template-columns: minmax(0, 1fr); grid-template-rows: auto minmax(0, 1fr); }
  aside { display: flex; flex-direction: row; align-items: center; flex-wrap: wrap; gap: 8px; padding: 12px 16px; border: 0; border-bottom: 1px solid var(--line); }
  aside > * { flex: 1 1 160px; min-width: 0; }
  aside > label { flex-basis: 140px; }
  nav, label span { display: none; }
  select.compact { display: block; }
}
@media (max-width: 620px) {
  header { margin-bottom: 12px; }
  .matrix { padding-inline: 12px; }
}
@container (max-width: 940px) {
  thead { position: absolute; width: 1px; height: 1px; clip-path: inset(50%); overflow: hidden; }
  table, tbody { display: block; }
  tr { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); }
  th:first-child { grid-column: 1 / -1; display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 12px; box-sizing: border-box; width: 100%; padding: 12px 4px; top: 0; }
  td { display: flex; flex-direction: column; align-items: center; justify-content: space-between; gap: 12px; padding: 12px 4px; }
  span.compact { display: block; color: var(--sub); font-size: 12px; }
  .specimen { min-width: 0; max-width: 100%; overflow: auto; padding: 5px; box-sizing: border-box; }
}
@container (max-width: 540px) {
  tr { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@container (max-width: 360px) {
  tr { grid-template-columns: minmax(0, 1fr); }
  td { flex-direction: row; flex-wrap: wrap; }
}
</style>
