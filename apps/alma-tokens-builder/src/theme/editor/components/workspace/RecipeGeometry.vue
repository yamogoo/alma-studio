<script setup lang="ts">
import { computed, ref } from 'vue';
import { VariableIcon } from '@alma-tokens/ds-vue';
import { isPixelOverride } from '../../recipeStyles';
import { useThemeBuilderStore } from '../../store';
import { intentLabel } from '../../workbench/catalog/entries';
import type { GeometryBinding, RecipeGeometryMatrix } from '../../workbench/recipeGeometry';
import { setRecipeToken } from '../../workbench/recipeMatrix';
import RecipeTokenPicker from './RecipeTokenPicker.vue';

const props = defineProps<{ matrix: RecipeGeometryMatrix; density: string; focusOnly?: boolean }>();
defineEmits<{ navigate: [path: string] }>();
const store = useThemeBuilderStore();
const groups = computed(() => {
  const cells = props.matrix.cells.filter(cell => !props.focusOnly || cell.group === 'Focus').map(cell => {
    const label = cell.group === 'Focus' ? (cell.property === 'outlineOffset' ? 'Offset' : 'Width') : intentLabel(cell.property);
    return { ...cell, label, name: props.focusOnly ? 'Focus ring ' + label.toLowerCase() : cell.group === 'Container' ? label : cell.group + ' · ' + label };
  });
  return [...new Set(cells.map(cell => cell.group))].map(group => ({
    group, rows: cells.filter(cell => cell.group === group),
  }));
});
// Outline offset is measured from the border edge to the inside of the ring.
const radius = computed(() => {
  const container = props.matrix.cells.find(cell => cell.property === 'borderRadius');
  const offset = props.matrix.cells.find(cell => cell.property === 'outlineOffset');
  if (!container || !offset) return;
  if (container.binding.pixels === undefined && container.path === 'radius/full') return 'Full';
  if (container.binding.pixels === undefined && container.detail.startsWith('Harmonic')) return 'Component + offset';
  const height = props.matrix.cells.find(cell => cell.property === 'height');
  const corner = Math.min(container.value, height ? height.value / 2 : Infinity);
  return Number(Math.max(0, corner + offset.value).toFixed(2)) + 'px';
});
const editing = ref('');
function updateGeometry(binding: GeometryBinding, token?: string | number) {
  editing.value = '';
  store.editTokens(() => setRecipeToken(store.config, props.matrix, binding.when, binding, token));
}
function commitPixels(event: Event, binding: GeometryBinding, current: number) {
  const input = event.target as HTMLInputElement;
  const next = input.valueAsNumber;
  if (!input.validity.valid || !isPixelOverride(binding.property, next + 'px') || next === current) {
    input.value = String(current);
    return;
  }
  updateGeometry(binding, next);
}
function cancelPixels(event: KeyboardEvent, current: number) {
  const input = event.target as HTMLInputElement;
  input.value = String(current);
  input.blur();
}
</script>

<template>
  <p v-if="!focusOnly">Changes apply to {{ matrix.id }} · {{ matrix.size }} in {{ matrix.appearance }} across all densities.</p>
  <section v-for="{ group, rows } in groups" :key="group" :class="{ compact: focusOnly }">
    <h4 v-if="!focusOnly">{{ group === 'Focus' ? 'Focus ring' : group }}</h4>
    <div v-for="row in rows" :key="row.name" class="metric">
      <button v-if="row.path && !focusOnly" class="metric-label" type="button" :data-linked-token="row.path" :title="row.path"
        :aria-label="'Open ' + row.name + ' source'" @click="$emit('navigate', row.path)">{{ row.label }}</button>
      <span v-else class="metric-label">{{ row.label }}</span>
      <button class="source" type="button" :aria-label="'Change ' + row.name + ' token'"
        :title="row.detail" @click="editing = row.name">
        <VariableIcon aria-hidden="true" />
        <span>{{ row.binding.pixels !== undefined ? 'Custom' : focusOnly ? row.detail.split(' / ').at(-1) : row.detail }}</span>
      </button>
      <button v-if="row.binding.override !== undefined" class="reset-value" type="button"
        :aria-label="'Reset ' + row.name" @click="updateGeometry(row.binding)">Reset</button>
      <div class="dimension" :data-overridden="row.binding.override !== undefined || undefined">
        <input type="number" step="any" :min="row.binding.property === 'outlineOffset' ? undefined : 0"
          :aria-label="row.name + ' in pixels'" :value="row.value"
          @focus="($event.target as HTMLInputElement).select()"
          @keydown.enter.prevent="($event.target as HTMLInputElement).blur()"
          @keydown.esc.stop.prevent="cancelPixels($event, row.value)"
          @blur="commitPixels($event, row.binding, row.value)" />
        <span>px</span>
      </div>
      <RecipeTokenPicker v-if="editing === row.name" :label="matrix.id + ' · ' + row.name"
        :property="row.property" :mode="density" :current="row.path" :current-pixels="row.binding.pixels ?? (row.calculated ? row.value : undefined)"
        :current-label="row.binding.pixels === undefined ? row.detail : undefined" :resettable="row.binding.override !== undefined"
        @close="editing = ''" @select="updateGeometry(row.binding, $event)" @reset="updateGeometry(row.binding)" />
    </div>
    <div v-if="group === 'Focus' && radius" class="metric" title="Inner radius follows the component radius plus the outline offset">
      <span class="metric-label">Radius</span>
      <span>Auto · {{ radius }}</span>
    </div>
  </section>
</template>

<style scoped lang="scss">
p { margin: 0 0 12px; color: var(--workspace-muted); }
section { padding: 12px 0; border-top: 1px solid var(--workspace-border); }
.compact {
  padding:0; border:0;
  .metric { gap:4px; }
  .metric .metric-label { width:58px; flex:none; }
  .metric .dimension input { width:5ch; }
}
h4 { margin: 0 0 6px; font-weight: 600; }
.metric {
  display: flex; align-items: center; gap: 6px; min-height: 32px;
  .metric-label { width: clamp(105px, 30%, 138px); text-align: left; color: var(--workspace-muted); height: auto; min-height: var(--inspector-height); display: flex; align-items: center; }
  button {
    display: flex; align-items: center; gap: 6px; height: var(--inspector-height); border: 0; padding: 0;
    border-radius: var(--inspector-radius); color: inherit; background: none; cursor: pointer; font: inherit;
    &:hover { background: var(--workspace-control); }
    > :deep(svg) { width: 14px; height: 14px; flex: none; color: var(--workspace-muted); }
  }
  .source {
    min-width: 0; flex: 1; padding: 0 6px; background: var(--inspector-fill);
    span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  }
  .reset-value { width: auto; color: var(--workspace-muted); font-size: var(--inspector-font-size); }
  .dimension {
    display: flex; flex: none; align-items: center; gap: 3px; padding-inline-end: 6px;
    height: var(--inspector-height); border-radius: var(--inspector-radius);
    background: var(--inspector-fill); font-size: var(--inspector-font-size);
    &[data-overridden] { box-shadow: inset 0 0 0 1px currentColor; }
    &:focus-within { outline: 2px solid currentColor; }
    span { color: var(--workspace-muted); }
    input {
      appearance: textfield; width: 6ch; height: 100%; padding: 0 0 0 5px;
      color: inherit; font: inherit; font-variant-numeric: tabular-nums;
      text-align: right; border: none; background: none; outline: none;
      &::-webkit-inner-spin-button, &::-webkit-outer-spin-button { appearance: none; }
    }
  }
}
</style>
