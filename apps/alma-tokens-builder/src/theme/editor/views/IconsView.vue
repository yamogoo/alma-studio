<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { Button, IconButton, MinusIcon, PlusIcon, SearchInput, Select, ZoomCanvas } from '@alma-tokens/ds-vue';
import { columns, sections } from '../icons/iconLibrary';
import { collections } from '../icons/collections';
import ExternalIcons from '../icons/ExternalIcons.vue';
import IconSheet from '../icons/IconSheet.vue';
import licenseUrl from '../../../../node_modules/alma-icons/LICENSE?url';

defineProps<{ workspace?: boolean }>();
const canvas = ref<InstanceType<typeof ZoomCanvas>>();
const board = ref<HTMLElement>();
const external = ref<InstanceType<typeof ExternalIcons>>();
const itemCount = computed(() => external.value?.count);
const options = [{ label: 'Alma Icons', value: 'alma' }, ...collections];
const source = ref('alma');
const navigation = computed(() => source.value === 'alma'
  ? sections.map(({ title }) => ({ id: title, label: title }))
  : options.map(({ label, value }) => ({ id: value, label })));
watch(source, value => {
  selection.value = value === 'alma' ? sections[0].title : value;
  query.value = '';
});
const selection = ref(sections[0].title);
const query = ref('');
const index = ref(0);
const zoom = computed(() => canvas.value?.zoom ?? 1);

const rows = sections.flatMap(section => section.rows.map(row => ({
  section: section.title, name: row.name,
  terms: [row.name, ...row.variants.filter(Boolean)].join(' ').toLowerCase(),
})));
const matches = computed(() => {
  if (source.value !== 'alma') return [];
  const term = query.value.trim().toLowerCase();
  return term ? rows.filter(row => row.terms.includes(term)) : [];
});
const current = computed(() => matches.value[index.value]);

async function navigate(title: string) {
  if (options.some(item => item.value === title)) {
    source.value = title;
    return;
  }
  source.value = 'alma';
  await nextTick();
  const sheet = board.value?.querySelector<HTMLElement>(`[data-section="${CSS.escape(title)}"]`);
  if (!sheet) return;
  query.value = '';
  selection.value = title;
  canvas.value?.reveal(sheet);
}
function cycle(direction: number) {
  const count = matches.value.length;
  if (count) index.value = (index.value + direction + count) % count;
}
watch(query, () => { index.value = 0; });
watch(current, row => {
  if (!row) return;
  selection.value = row.section;
  const target = board.value?.querySelector<HTMLElement>(`[data-name="${row.name}"]`);
  if (target) canvas.value?.reveal(target);
});
defineExpose({ navigation, selection, navigate, itemCount });
</script>

<template>
  <div class="icons-view">
    <div class="icons-view__toolbar">
      <Select v-model="source" :items="options" label="Icon library" />
      <div class="icons-view__search">
        <SearchInput v-model="query" size="sm" placeholder="Search icons" aria-label="Search icons"
          @keydown.enter.prevent="cycle($event.shiftKey ? -1 : 1)"
          @keydown.down.prevent="cycle(1)" @keydown.up.prevent="cycle(-1)" />
        <template v-if="source === 'alma' && query.trim()">
          <span role="status">{{ current ? `${index + 1} / ${matches.length}` : 'No matches' }}</span>
          <IconButton v-if="matches.length > 1" name="arrow-up" size="sm" label="Previous match" @click="cycle(-1)" />
          <IconButton v-if="matches.length > 1" name="arrow-down" size="sm" label="Next match" @click="cycle(1)" />
        </template>
      </div>
      <div v-if="source === 'alma'" class="icons-view__zoom">
        <a :href="licenseUrl" download="alma-icons-LICENSE.txt" title="Alma Icons by Mikhail Grebennikov · CC BY-NC 4.0">Alma Icons license</a>
        <IconButton size="sm" label="Zoom out" :disabled="zoom <= 0.01" @click="canvas?.zoomTo(zoom / 1.25)"><MinusIcon /></IconButton>
        <Button size="sm" intent="action" treatment="transparent" title="Reset zoom to 100%" @click="canvas?.zoomTo(1)">{{ Math.round(zoom * 100) }}%</Button>
        <IconButton size="sm" label="Zoom in" :disabled="zoom >= 4" @click="canvas?.zoomTo(zoom * 1.25)"><PlusIcon /></IconButton>
        <Button size="sm" intent="action" treatment="transparent" @click="canvas?.fit()">Fit all</Button>
      </div>
    </div>
    <ExternalIcons ref="external" v-if="source !== 'alma'" :source="source" :query="query" />
    <ZoomCanvas v-else ref="canvas" class="icons-view__canvas" label="Alma Icons" :initial-width="800">
      <div ref="board" class="icons-view__board">
        <div v-for="(column, i) in columns" :key="i" class="icons-view__column">
          <template v-for="section in column" :key="typeof section === 'number' ? section : section.title">
            <div v-if="typeof section === 'number'" aria-hidden="true" :style="{ height: section + 'px' }" />
            <IconSheet v-else :section="section" :highlight="current?.name" />
          </template>
        </div>
      </div>
    </ZoomCanvas>
    <a v-if="source === 'alma'" class="icons-view__figma"
      href="https://www.figma.com/community/file/1607825775789504167/alma-icons"
      target="_blank" rel="noopener noreferrer">Alma Icons on Figma Community</a>
  </div>
</template>

<style scoped lang="scss">
.icons-view {
  position: relative;
  height: 100%;
  display: flex;
  flex-direction: column;
  &__toolbar, &__search, &__zoom { display: flex; align-items: center; }
  &__toolbar { justify-content: space-between; flex-wrap: wrap; padding: 0 48px 16px; gap: 8px; }
  &__search { flex: 1; min-width: min(100%, 280px); gap: 4px; }
  &__search > :first-child { max-width: 280px; min-width: 0; }
  &__search span { white-space: nowrap; font-size: 13px; color: var(--workspace-muted); }
  &__zoom { margin-left: auto; font-variant-numeric: tabular-nums; }
  &__zoom a, &__figma { color: var(--workspace-muted); font-size: 12px; text-underline-offset: 3px; }
  &__zoom a { margin-right: 12px; }
  &__figma {
    position: absolute;
    right: 16px;
    bottom: 16px;
    padding: 6px 10px;
    background: var(--workspace-bg);
    border: 1px solid var(--workspace-border);
    border-radius: 8px;
    &:hover { color: var(--workspace-text); }
  }
  &__canvas { flex: 1; background: var(--workspace-hover); }
  &__board, &__column { display: flex; gap: 64px; }
  &__column { flex-direction: column; }
  &__column > * {
    background: var(--workspace-bg);
    color: var(--workspace-text);
    border-radius: 12px;
    box-shadow: inset 0 0 0 1px var(--workspace-border);
  }
}
@container editor (max-width: 760px) {
  .icons-view__toolbar { padding-inline: 16px; }
}
</style>
