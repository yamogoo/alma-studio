<script setup lang="ts">
import { computed, ref } from 'vue';
import type { ProductScene } from '../catalog/canvasContract';
import type { Definition, Facet, Value } from './contracts/model';
import { scopeInput } from './contracts/scopeContext';
import { resolve } from './contracts/resolve';
import CompositionPreview from './CompositionPreview.vue';

const props = defineProps<{
  id: string;
  definition: Definition;
  definitions: Record<string, Definition>;
  source: NonNullable<ProductScene['variantSource']>;
}>();
const emit = defineEmits<{ choose: [key: string, value?: Value] }>();
const expanded = ref(false);
const pages = ref<Record<string, number>>({});
const order = ['state', 'prominence', 'treatment', 'validation', 'status', 'intent', 'size', 'disabled', 'readonly'];
const rank = (f: Facet) => {
  const index = order.indexOf(f.name);
  return index >= 0 ? index : f.automatic ? order.length : 3;
};
const groups = computed(() => Object.entries(props.definition.facets)
  .filter(([, f]) => !f.private && !f.compute && !f.range && f.choices.length)
  .sort(([, a], [, b]) => rank(a) - rank(b)));
const main = computed(() => groups.value.filter(([, f]) => rank(f) < order.length));
const more = computed(() => groups.value.filter(([, f]) => rank(f) === order.length));
const limit = 10;
const title = (value: Value) => {
  const text = String(value).replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_-]/g, ' ');
  return text.charAt(0).toUpperCase() + text.slice(1) || '""';
};

// Resolve one input at a time through the same bindings, rules and slots as
// the editable instance. Never publish the sample's events to the host.
const samples = computed(() => {
  const { product, context, calls } = props.source;
  const call = calls[props.id] ?? {};
  const themes = scopeInput(props.source.scopeData,props.id);
  return (expanded.value || !main.value.length ? groups.value : main.value).map(([key, facet]) => {
    const bag = facet.state ? 'state' : 'props';
    const count = Math.ceil(facet.choices.length / limit);
    const page = Math.min(pages.value[key] ?? 0, count - 1);
    const rows = facet.choices.slice(page * limit, (page + 1) * limit).map(value => {
      const tree = resolve(product, context, props.definition.id, { ...call, [bag]: { ...call[bag], [key]: value } },themes);
      const label = title(value);
      const root = tree.roots.length === 1 ? tree.roots[0] : undefined;
      const inline = root?.component === 'button' && !root.slots.default?.length;
      if (inline) root.label = label;
      return { tree, label, value, inline, active: call[bag]?.[key] === value };
    });
    return { key, name: facet.label || title(facet.name), rows, page, count };
  });
});
</script>

<template>
  <div v-if="samples.length" class="variants" aria-label="Component variants" role="group" @pointerdown.stop @dblclick.stop>
    <div v-for="group in samples" :key="group.key" class="facet" role="group" :aria-label="group.name">
      <h4>{{ group.name }}</h4>
      <div v-for="row in group.rows" :key="typeof row.value + ':' + row.value" class="option">
        <div inert>
          <CompositionPreview v-if="!row.tree.roots.some(node => node.props.native || node.props.inlineSize === 'fill')" sample :tree="row.tree" :definitions="definitions" :item-id="id" />
          <small v-if="!row.inline">{{ row.label }}</small>
        </div>
        <button type="button" class="pick" :aria-label="group.name + ' · ' + row.label"
          :aria-pressed="row.active" :title="row.active ? 'Reset ' + group.name : group.name + ' · ' + row.label"
          @click="emit('choose', group.key, row.active ? undefined : row.value)" />
      </div>
      <div v-if="group.count > 1" class="pages">
        <button type="button" :aria-label="'Previous ' + group.name" :disabled="!group.page" @click="pages[group.key] = group.page - 1">←</button>
        {{ group.page + 1 }} / {{ group.count }}
        <button type="button" :aria-label="'Next ' + group.name" :disabled="group.page + 1 === group.count" @click="pages[group.key] = group.page + 1">→</button>
      </div>
    </div>
    <button v-if="main.length && more.length" type="button" class="more" :aria-expanded="expanded" @click="expanded = !expanded">
      {{ expanded ? 'Fewer properties' : 'More properties · ' + more.length }}
    </button>
  </div>
</template>

<style scoped>
.variants, .facet { display: grid; grid-template-columns: minmax(0, 1fr); gap: 10px; min-width: 0; }
.facet { box-sizing: border-box; padding: 12px; border: 1px solid color-mix(in srgb, var(--component) 26%, var(--paper)); border-radius: 12px; }
h4 { margin: 0; font-size: 14px; font-weight: 500; line-height: 19.25px; }
.option { position: relative; min-width: 0; }
.option :deep(.composition-preview) { padding: 0; }
.option :deep(.composition-preview > button) { width: 100%; }
small { display: block; text-align: center; margin-top: 4px; font-size: 12px; color: var(--sub); }
button { cursor: pointer; border: 0; color: inherit; font: inherit; background: transparent; padding: 0; }
.pick { position: absolute; inset: 0; width: 100%; border-radius: 8px; }
.pick:hover, .pick:focus-visible, .pick[aria-pressed=true] { outline: 2px solid var(--component); outline-offset: 2px; }
.pages, .more { display: flex; align-items: center; justify-content: space-between; color: var(--sub); font-size: 12px; }
.pages button, .more { padding: 6px; }
.pages button:disabled { opacity: .4; cursor: default; }
.more { justify-content: center; }
.more:hover { color: var(--ink); }
</style>
