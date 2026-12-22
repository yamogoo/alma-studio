<script setup lang="ts">
import { computed, ref } from 'vue';
import { tokenLabel } from '../../workbench/recipeTokenSearch';
import RecipeTokenPicker from './RecipeTokenPicker.vue';
import { Button, Swatch } from '@alma-tokens/ds-vue';
import { semanticAxes, SURFACE_MODEL_ROOT } from '../../../semanticPath';
import { colorSwatchValue } from '../../tokenAuthoring';
import { useThemeBuilderStore } from '../../store';
import { useTokenAuthoring } from '../../useTokenAuthoring';
import { setRecipeToken } from '../../workbench/recipeMatrix';
import type { RecipeColorCell, RecipeColorMatrix } from '../../workbench/recipeColor';
import type { Selection } from '../../recipeStyles';

const props = defineProps<{ matrix: RecipeColorMatrix; active?: string; focusOnly?: boolean }>();
const store = useThemeBuilderStore();
const catalog = useTokenAuthoring();
const editing = ref('');
const name = (state: string, label: string) => props.focusOnly ? 'Focus ring color' : props.matrix.id + ' ' + state + ' ' + label;
function displaySource(cell: RecipeColorCell, state: string) {
  if (props.focusOnly && cell.token === 'theme/default/archetypes/accessibility/focusRing/border') return 'Focus ring / border';
  if (!cell.token.startsWith(SURFACE_MODEL_ROOT + '/')) return tokenLabel(cell.token);
  const source = semanticAxes(cell.token);
  const channel = cell.token.split('/').at(-1);
  const expected = cell.property === 'background' ? 'background' : cell.label === 'Border' ? 'border' : 'foreground';
  return [source.intent, source.treatment, source.prominence, source.state !== state && source.state,
    channel !== expected && channel].filter(Boolean).join(' / ');
}
const rows = computed(() => props.matrix.rows.filter(row => !props.focusOnly || row.when.state === 'focused').map(({ when, cells }) => ({
  when, cells: cells.filter(cell => !props.focusOnly || cell.property === 'outlineColor').map(cell => ({
    ...cell, name: name(when.state, cell.label),
    swatch: colorSwatchValue(catalog.resolved(cell.token, store.previewMode)),
  })),
})));
function update(when: Selection, cell: RecipeColorCell, value?: string) {
  editing.value = '';
  if (value === cell.token || (value !== undefined && !catalog.index.value.has(value))) return;
  store.editTokens(() => setRecipeToken(store.config, props.matrix, when, cell, value));
}
</script>

<template>
  <p v-if="!focusOnly">Changes apply to this {{ matrix.id }} variant across all sizes.</p>
  <section v-for="{ when, cells } in rows" :key="when.state" :data-recipe-state="when.state" :class="{ compact: focusOnly }"
    :aria-current="when.state === active || undefined">
    <h4 v-if="!focusOnly">{{ when.state }}</h4>
    <div v-for="cell in cells" :key="cell.name" class="channel">
      <span>{{ focusOnly ? 'Color' : cell.label }}</span>
      <RecipeTokenPicker v-if="editing === cell.name" :label="cell.name" :current="cell.token" :property="cell.property"
        :mode="store.previewMode" :resettable="cell.override !== undefined"
        @close="editing = ''" @select="update(when, cell, $event)" @reset="update(when, cell)" />
      <button type="button" :aria-label="cell.name" :data-recipe-token="cell.token"
        :title="cell.token" @click="editing = cell.name">
        <Swatch v-if="cell.swatch" :hex="cell.swatch.hex" :alpha="cell.swatch.alpha" size="sm" :interactive="false" />
        <span>{{ displaySource(cell, when.state) }}</span>
      </button>
      <Button v-if="cell.override !== undefined" size="sm" intent="action" treatment="transparent"
        :aria-label="'Reset ' + cell.name" :title="'Inherit ' + cell.inherited" @click="update(when, cell)">Reset</Button>
    </div>
  </section>
</template>

<style scoped lang="scss">
p { color: var(--workspace-muted); margin: 0 0 12px; }
section { padding: 12px 0; border-top: 1px solid var(--workspace-border); }
.compact { padding:0; border:0; }
.compact .channel { grid-template-columns:58px minmax(0,1fr) auto; gap:4px; }
h4 { margin: 0 0 6px; text-transform: capitalize; font-weight: 600; }
[aria-current=true] h4 { text-decoration: underline; text-underline-offset: 3px; }
.channel { display: grid; grid-template-columns: minmax(64px, 24%) minmax(0, 1fr) auto; align-items: center; gap: 8px; min-height: 32px; }
.channel > span { color: var(--workspace-muted); }
[data-recipe-token] {
  display: flex; align-items: center; gap: 8px; color: inherit; font: inherit; cursor: pointer;
  background: var(--inspector-fill); border: 0; border-radius: var(--inspector-radius);
  padding: 0 8px; height: var(--inspector-height); min-width: 0;
  &:hover { background: var(--workspace-control); }
  > span:last-child { white-space: nowrap; text-overflow: ellipsis; overflow: hidden; }
}
</style>
