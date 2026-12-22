<script setup lang="ts">
import { computed, nextTick, ref, useId, watch } from 'vue';
import { Button, Dialog, SearchInput, Swatch } from '@alma-tokens/ds-vue';
import { recipeTokenProblem } from '../../recipeStyles';
import { propertyKind } from '@alma-tokens/tokens/recipe-token-kinds';
import { colorSwatchValue, formatTokenValue } from '../../tokenAuthoring';
import { useTokenAuthoring } from '../../useTokenAuthoring';
import { searchTerms, tokenAxes, tokenLabel } from '../../workbench/recipeTokenSearch';

const props = defineProps<{
  label: string;
  current: string;
  currentPixels?: number;
  currentLabel?: string;
  mode: string;
  property: string;
  resettable?: boolean;
}>();
const emit = defineEmits<{ select: [path: string]; close: []; reset: [] }>();
const catalog = useTokenAuthoring();
const input = ref<InstanceType<typeof SearchInput>>();
const searchField = () => input.value?.$el?.querySelector('input') ?? null;
const listId = useId();
const query = ref('');
const draft = ref(props.current);
const active = ref(0);
const limit = ref(40);
const kind = computed(() => propertyKind(props.property));
const paths = computed(() => [...catalog.index.value.values()].filter(item =>
  !recipeTokenProblem(props.property, item.path) && (kind.value === 'color'
    ? item.type === 'color'
    : (item.type === 'dimension' || item.type === 'number') && typeof catalog.resolved(item.path, props.mode) === 'number')
).map(item => item.path));
function preview(path: string) {
  if (!path) return { path, swatch: undefined, caption: '—', label: 'No token selected' };
  const value = catalog.resolved(path, props.mode);
  const swatch = colorSwatchValue(value);
  const caption = swatch ? swatch.hex + (swatch.alpha < 1 ? ' · ' + Math.round(swatch.alpha * 100) + '%' : '')
    : formatTokenValue(value, 'px');
  return { path, swatch, caption, label: tokenLabel(path) };
}
const comparison = computed(() => [
  props.currentPixels === undefined ? preview(props.current) :
    { path: '', swatch: undefined, caption: props.currentPixels + 'px', label: props.currentLabel ?? 'Custom value' },
  preview(draft.value),
]);
const changed = computed(() => props.currentPixels !== undefined || draft.value !== props.current);
const axes = computed(() => tokenAxes(draft.value, paths.value).map(({axis, options}) => ({
  axis, options: options.map(item => ({ ...preview(item.path), value: item.value })),
})));
const showList = computed(() => !!query.value.trim() || !axes.value.length);
const matches = computed(() => {
  const terms = searchTerms(query.value);
  const current = draft.value.split('/');
  const values = terms.filter(term => /^#?[a-f\d]{6}$|^\d+(\.\d+)?(px|%)$/.test(term));
  const words = terms.filter(term => !values.includes(term));
  return paths.value.flatMap(path => {
    const item = catalog.index.value.get(path)!;
    const text = [path, item.label, item.references?.[props.mode], item.references?.reference].join(' ').toLowerCase();
    if (!words.every(term => text.includes(term))) return [];
    if (values.length) {
      const { caption } = preview(path);
      const parts = caption.toLowerCase().replace('#', '').split(' · ');
      if (!values.every(term => parts.includes(term.replace('#', '')) || text.includes(term))) return [];
    }
    const score = path.toLowerCase() === query.value.trim().toLowerCase() ? Infinity :
      path.split('/').filter((part, i) => part === current[i]).length;
    return [{ path, score }];
  }).sort((a,b) => b.score - a.score);
});
const results = computed(() => matches.value.slice(0, limit.value).map(item => preview(item.path)));
const viewport = ref<HTMLElement>();
watch(query, () => {
  active.value = 0;
  limit.value = 40;
  viewport.value?.scrollTo(0, 0);
});
function choose(path: string) {
  draft.value = path;
  query.value = '';
  searchField()?.focus();
}
function keys(event: KeyboardEvent) {
  if (event.key === 'Enter' && !showList.value && changed.value && paths.value.includes(draft.value)) {
    event.preventDefault();
    emit('select', draft.value);
    return;
  }
  if (!showList.value || !['ArrowDown', 'ArrowUp', 'Enter'].includes(event.key)) return;
  event.preventDefault();
  if (event.key === 'Enter') {
    const result = results.value[active.value];
    if (result) choose(result.path);
    return;
  }
  const index = Math.max(0, Math.min(matches.value.length - 1, active.value + (event.key === 'ArrowDown' ? 1 : -1)));
  if (index >= limit.value) limit.value += 40;
  active.value = index;
  nextTick(() => document.getElementById(listId + '-' + index)?.scrollIntoView({ block: 'nearest' }));
}
</script>

<template>
  <Dialog :open="true" :title="label" content-class="workspace-dialog workspace-modal"
    :initial-focus-el="searchField" @update:open="!$event && emit('close')">
    <div class="picker">
      <SearchInput ref="input" v-model="query" role="combobox" aria-autocomplete="list"
        :aria-expanded="showList" :aria-controls="showList ? listId : undefined"
        :aria-activedescendant="showList && results.length ? listId + '-' + active : undefined"
        :aria-label="label + ' source'" :placeholder="kind === 'color' ? 'Search tokens by name, path or hex' : 'Search ' + kind + ' tokens'"
        clear-label="Clear search" @keydown="keys" />
      <div class="comparison">
        <div v-for="(item,index) in comparison" :key="index" :title="item.path">
          <Swatch v-if="item.swatch" :hex="item.swatch.hex" :alpha="item.swatch.alpha" size="lg" :interactive="false" />
          <div><small>{{ index ? 'Preview' : 'Current' }}</small> <b>{{ item.caption }}</b>
            <div>{{ item.label }}</div></div>
        </div>
      </div>
      <div v-if="showList" ref="viewport" class="results">
        <div :id="listId" role="listbox" aria-label="Matching tokens">
          <button v-for="(item,i) in results" :id="listId + '-' + i" :key="item.path" type="button"
            role="option" tabindex="-1" :aria-selected="item.path === draft" :aria-label="item.label" :title="item.path"
            :data-active="i === active" @pointermove="active = i" @click="choose(item.path)">
            <Swatch v-if="item.swatch" :hex="item.swatch.hex" :alpha="item.swatch.alpha" :interactive="false" />
            <span>{{ item.label }}</span><code>{{ item.caption }}</code>
          </button>
        </div>
        <p v-if="!results.length" role="status">No matching {{ kind }} tokens</p>
        <Button v-if="matches.length > limit" size="sm" treatment="transparent" @click="limit += 40">More results · {{ matches.length }}</Button>
      </div>
      <div v-else class="axes">
        <div v-for="group in axes" :key="group.axis" class="axis" role="group" :aria-label="group.axis">
          <b>{{ group.axis }}</b>
          <div>
            <button v-for="option in group.options" :key="option.value" type="button"
              :aria-label="group.axis + ' ' + option.value" :aria-pressed="draft === option.path"
              :title="option.label + ' · ' + option.caption" @click="draft = option.path">
              <Swatch v-if="option.swatch" :hex="option.swatch.hex" :alpha="option.swatch.alpha" size="sm" :interactive="false" />
              {{ option.value }}<small v-if="!option.swatch">{{ option.caption }}</small>
            </button>
          </div>
        </div>
      </div>
    </div>
    <template #footer>
      <div class="actions">
        <Button v-if="resettable" size="sm" treatment="transparent" intent="action" @click="emit('reset')">Reset to inherited</Button>
        <Button size="sm" treatment="transparent" intent="action" @click="emit('close')">Cancel</Button>
        <Button size="sm" :disabled="!changed || !paths.includes(draft)" @click="emit('select',draft)">Apply token</Button>
      </div>
    </template>
  </Dialog>
</template>

<style scoped lang="scss">
@use "../../../../../../../packages/tokens/scss/prefix" as *;
.picker { display: grid; gap: 14px; min-width: 0; font-size: 13px; }
.picker :deep(input[type=search]:focus-visible) { outline: none; }
.picker :deep(input[type=search]::-webkit-search-cancel-button) { appearance: none; }
.comparison { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: 8px; }
.comparison > div { display:flex; gap:10px; align-items:center; padding:10px; border:1px solid var(--#{$prefix}-color-separator-default-border); border-radius:10px; overflow-wrap:anywhere; }
small { color:var(--#{$prefix}-color-text-secondary-fg); font-size:12px; }
.comparison b { font-size:12px; font-variant-numeric:tabular-nums; margin-inline-start:4px; }
.comparison > div > div > div { margin-top:4px; line-height:1.4; }
.axes, .results { max-height: min(40dvh, 380px); overflow:auto; padding:2px; }
.axis {display:grid; grid-template-columns:100px 1fr; gap:8px; padding:9px 0; border-top:1px solid var(--#{$prefix}-color-separator-default-border);}
.axis b { text-transform:capitalize; font-weight:500; padding-top:6px; }
.axis > div, .actions {display:flex; flex-wrap:wrap; gap:6px;}
.actions {justify-content:flex-end;}
.picker button { cursor:pointer; display:flex; align-items:center; gap:7px; min-height:32px; border:0; border-radius:8px; color:inherit; background:var(--#{$prefix}-color-control-secondary-bg); font:inherit; padding:5px 9px; }
.picker button:hover, .picker [data-active=true] {background:var(--#{$prefix}-color-surface-action-subtle-low-hover-bg);}
.picker button[aria-pressed=true], .picker [aria-selected=true] {box-shadow:inset 0 0 0 1.5px currentColor;}
.results [role=option] { width:100%; background:transparent; text-align:start; min-height:40px; }
.results [role=option] > span { overflow-wrap:anywhere; }
.results code { margin-inline-start:auto; font-size:12px; white-space:nowrap; }
@media (max-width:560px) { .axis, .comparison {grid-template-columns:1fr;} }
</style>
