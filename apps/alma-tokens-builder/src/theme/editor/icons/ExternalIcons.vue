<script setup lang="ts">
import { computed, ref, shallowRef, watch } from 'vue';
import { Button } from '@alma-tokens/ds-vue';
import loaders, { type IconPage } from 'virtual:vue-icons';
import { importStatement, searchKey } from './collections';
import lucideLicense from '../../../../node_modules/@lucide/vue/LICENSE?url';
import heroLicense from '../../../../node_modules/@heroicons/vue/LICENSE?url';
import tablerLicense from '../../../../node_modules/@tabler/icons-vue/LICENSE?url';

const props = defineProps<{ source: string; query: string }>();
const license = computed(() => props.source === '@lucide/vue' ? lucideLicense
  : props.source === '@tabler/icons-vue' ? tablerLicense : heroLicense);
const page = ref(1);
const pageSize = 96;
const catalog = shallowRef<IconPage[]>();
const images = shallowRef<Record<string, string>>();
const failed = ref(false);
const retry = ref(0);
const message = ref('');
const grid = ref<HTMLElement>();
const entries = computed(() => catalog.value?.flatMap(group =>
  group.names.map(name => ({ name, term: searchKey(name), group }))) ?? []);
defineExpose({ count: computed(() => entries.value.length) });
const matches = computed(() => {
  const term = searchKey(props.query);
  return entries.value.filter(entry => entry.term.includes(term));
});
const pages = computed(() => Math.max(1, Math.ceil(matches.value.length / pageSize)));
const visible = computed(() => matches.value.slice((page.value - 1) * pageSize, page.value * pageSize));

watch([() => props.source, retry], async ([source], _, cleanup) => {
  let stale = false;
  cleanup(() => { stale = true; });
  catalog.value = undefined;
  failed.value = false;
  try {
    const data = await loaders[source]();
    if (!stale) catalog.value = data;
  } catch {
    if (!stale) failed.value = true;
  }
}, { immediate: true });

watch([() => props.query, () => props.source], () => { page.value = 1; });
watch(visible, async (entries, _, cleanup) => {
  let stale = false;
  cleanup(() => { stale = true; });
  message.value = '';
  images.value = undefined;
  if (!catalog.value) return;
  failed.value = false;
  if (grid.value) grid.value.scrollTop = 0;
  try {
    const groups = new Set(entries.map(entry => entry.group));
    const data = await Promise.all([...groups].map(group => group.load()));
    if (!stale) images.value = Object.assign({}, ...data);
  } catch {
    if (!stale) failed.value = true;
  }
});

async function copy(name: string) {
  const code = importStatement(name, props.source);
  try {
    await navigator.clipboard.writeText(code);
    message.value = 'Copied · ' + code;
  } catch {
    message.value = 'Copy manually · ' + code;
  }
}
</script>

<template>
  <div class="external-icons">
    <div class="external-icons__meta">
      <span>{{ source }}</span>
      <a :href="license" download="LICENSE.txt">License</a>
      <span v-if="catalog" role="status">{{ matches.length.toLocaleString('en') }} icons</span>
      <div v-if="pages > 1" class="external-icons__pages">
        <Button size="sm" intent="action" treatment="transparent" :disabled="page === 1" @click="page--">Previous</Button>
        <span>{{ page }} / {{ pages }}</span>
        <Button size="sm" intent="action" treatment="transparent" :disabled="page === pages" @click="page++">Next</Button>
      </div>
    </div>
    <div ref="grid" class="external-icons__grid" :aria-busy="!images && !failed">
      <Button v-if="failed" size="md" @click="retry++">Couldn’t load icons. Retry</Button>
      <p v-else-if="!images">Loading icons…</p>
      <p v-else-if="!visible.length">No matching icons</p>
      <template v-else>
        <button v-for="{ name } in visible" :key="name" type="button" class="external-icons__tile"
          :aria-label="'Copy import for ' + name" :title="importStatement(name, source)" @click="copy(name)">
          <!-- Only static SVG markup rendered from pinned Vue packages. -->
          <span aria-hidden="true" v-html="images[name]" />
          <span><template v-for="(part, index) in name.split(/(?=[A-Z][a-z])/)" :key="index"><wbr v-if="index" />{{ part }}</template></span>
        </button>
      </template>
    </div>
    <div class="external-icons__hint" role="status">{{ message || 'Select an icon to copy its Vue import.' }}</div>
  </div>
</template>

<style scoped lang="scss">
.external-icons {
  display: flex;
  flex-direction: column;
  min-height: 0;
  flex: 1;
  font-size: 13px;
  color: var(--workspace-muted);
  &__meta, &__pages { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
  &__meta { padding: 0 48px 12px; }
  &__pages { margin-left: auto; font-variant-numeric: tabular-nums; }
  &__grid {
    overflow: auto;
    flex: 1;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(144px, 100%), 1fr));
    align-content: start;
    padding: 16px 48px;
    gap: 8px;
    background: var(--workspace-hover);
  }
  &__tile {
    display: grid;
    place-items: center;
    align-content: center;
    gap: 12px;
    min-height: 104px;
    padding: 12px;
    border: 1px solid var(--workspace-border);
    border-radius: 10px;
    background: var(--workspace-bg);
    color: var(--workspace-text);
    overflow-wrap: anywhere;
    cursor: pointer;
    &:hover { background: var(--workspace-control); border-color: currentColor; }
    :deep(svg) { display: block; width: 24px; height: 24px; }
  }
  &__hint { padding: 12px 48px; user-select: text; overflow-wrap: anywhere; }
}
@container editor (max-width: 760px) {
  .external-icons__meta, .external-icons__grid, .external-icons__hint { padding-inline: 16px; }
}
</style>
