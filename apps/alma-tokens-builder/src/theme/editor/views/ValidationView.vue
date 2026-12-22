<template>
  <section class="tb-view validation-view" aria-labelledby="validation-title">
    <div class="validation-toolbar">
      <h2 id="validation-title">WCAG {{ store.contrastLevel }} contrast</h2>
      <WcagStrictControl />
    </div>
    <p role="status">
      <template v-if="store.validating">Checking contrast across all appearances…</template>
      <template v-else-if="!errors.length">All required contrast checks passed across {{ store.appearanceOptions.length }} appearances.</template>
      <template v-else>{{ store.validationCounts.failed }} failed · {{ store.validationCounts.unchecked }} not checked across {{ store.appearanceOptions.length }} appearances</template>
    </p>
    <template v-if="errors.length && !store.validating">
      <p v-if="store.strictMode !== 'off' && store.config.themes.strictContrastTarget === 'solid-white' && filtered.some(isSolidFailure)">
        White on Solid preserves opacity and manual overrides. If the darkest tone still fails, check the background opacity limit for that appearance.
      </p>
      <div class="validation-filters">
        <SearchInput size="sm" v-model="query" aria-label="Search foreground or background tokens" />
        <Select v-model="appearance" :items="appearances" label="Filter by appearance" />
        <Select v-model="status" :items="statuses" label="Filter by check result" />
      </div>
      <p v-if="!filtered.length">No errors match these filters.</p>
      <ul v-else aria-label="Contrast errors">
        <li v-for="result in filtered.slice(0, limit)" :key="result.appearance + '/' + result.id">
          <div>
            <strong>{{ store.config.axes?.appearance[result.appearance]?.label }}</strong>
            <span>{{ result.status === 'fail' ? 'Failed' : 'Not checked' }} · {{ kinds[result.kind] }}</span>
            <span v-if="result.ratio !== null">{{ result.ratio.toFixed(2) }}:1 · {{ result.minimum }}:1 required</span>
            <span v-else>{{ result.reason }}</span>
          </div>
          <div v-for="channel in channels" :key="channel">
            <span>{{ channel === 'foreground' ? 'Foreground' : 'Background' }}{{ result.overrides[channel] ? ' · Override' : '' }}</span>
            <button type="button" :aria-label="result[channel] || undefined" @click="emit('inspect',result.appearance,result[channel])">
              <template v-if="result[channel]"><template v-for="(part, index) in result[channel].split('/')" :key="index"><template v-if="index">/<wbr></template>{{ part }}</template></template>
              <template v-else>Edit relationship</template>
            </button>
          </div>
        </li>
      </ul>
      <Button v-if="filtered.length > limit" size="sm" intent="action" treatment="subtle" @click="limit += 50">Show more errors</Button>
    </template>
  </section>
</template>

<script setup lang="ts">
import {computed, ref, watch} from 'vue';
import {Button, SearchInput, Select} from '@alma-tokens/ds-vue';
import WcagStrictControl from '../components/token-editor/WcagStrictControl.vue';
import {useThemeBuilderStore} from '../store';
import {semanticAxes} from '../../semanticPath';
import type {ContrastResult} from '../contrast';

const emit = defineEmits<{inspect: [appearance: string, path: string]}>();
const store = useThemeBuilderStore();
const query = ref(''), appearance = ref('all'), status = ref('all'), limit = ref(50);
const channels = ['foreground', 'background'] as const;
const kinds = {text: 'Text', largeText: 'Large text', nonText: 'Non-text'};
const statuses = [{value:'all',label:'All issues'}, {value:'fail',label:'Failed'}, {value:'unchecked',label:'Not checked'}];
const appearances = computed(() => [{value:'all',label:'All appearances'}, ...store.appearanceOptions]);
const errors = computed(() => store.validationErrors);
const isSolidFailure = (result: ContrastResult) => result.status === 'fail' && semanticAxes(result.background).treatment === 'solid';
const filtered = computed(() => {
  const search = query.value.trim().toLowerCase();
  return errors.value.filter(result =>
    (appearance.value === 'all' || result.appearance === appearance.value) &&
    (status.value === 'all' || result.status === status.value) &&
    [result.foreground, result.background].some(path => path.toLowerCase().includes(search)));
});
watch(appearances, options => {
  if (!options.some(option => option.value === appearance.value)) appearance.value = 'all';
});
watch([query,appearance,status], () => { limit.value = 50; });
defineExpose({navigation: [{id:'errors',label:'Errors'}], selection:'errors'});
</script>

<style scoped lang="scss">
.validation-view { display: grid; color: var(--workspace-text); }
.validation-toolbar, .validation-filters { display: flex; align-items: center; flex-wrap: wrap; gap: 12px; }
.validation-toolbar { justify-content: space-between; }
h2, p, ul { margin: 0; }
h2 { font-size: 18px; font-weight: 500; }
p, li span { color: var(--workspace-muted); }
.validation-filters > :first-child { flex: 1 1 240px; }
ul { list-style: none; padding: 0; }
li {
  display: grid;
  grid-template-columns: minmax(180px, 0.7fr) repeat(2, minmax(0, 1fr));
  gap: 16px;
  border-top: 1px solid var(--workspace-border);
  padding: 18px 0;
}
li > div { display: grid; gap: 6px; align-content: start; font-size: 13px; overflow-wrap: anywhere; }
strong { font-weight: 500; }
button {
  color: inherit; background: none; border: none; padding: 0; text-align: start; min-height: 24px;
  font: inherit; overflow-wrap: anywhere; text-decoration: underline; text-underline-offset: 3px;
  text-decoration-color: var(--workspace-border);
  &:hover, &:focus-visible { text-decoration-color: currentColor; }
}
@media (max-width: 900px) { li { grid-template-columns: minmax(0, 1fr); } }
</style>
