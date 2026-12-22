<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue';
import { baseProperties, type Call, type Context, type Definition, type Value, type Values } from './model';
import { previewGroups } from './componentApi';
import PreviewValue from './PreviewValue.vue';

const props = defineProps<{ def: Definition; api: Definition; context: Context; values: Values; call: Call }>();
const emit = defineEmits<{
  inspect: [key: string]; choose: [key: string]; trial: [key: string, value?: Value]; reset: [];
  visibility: [key: string, enabled: boolean];
}>();
const id = useId();
const plane = ref<HTMLElement>();
const origin = ref<HTMLElement>();
const wires = ref<{ name: string; path: string }[]>([]);
const active = ref('');
const groups = computed(() => previewGroups(props.api, true));
const projected = (key: string) => Object.values(props.def.projections ?? {}).some(r => r.source === key);
const managed = computed(() => baseProperties(props.def, props.context).filter(row => row.reason && !row.owner && !row.reason.startsWith('Projected by')));

// Measure real headers, including wrapped names and collapsed groups. The
// specimen stays in view as the list scrolls, so its endpoint moves too.
watch([plane, origin, groups, managed], (_, __, cleanup) => {
  const root = plane.value, start = origin.value;
  if (!root || !start) return;
  const headers = [...root.querySelectorAll<HTMLElement>('summary')];
  const draw = () => {
    const rect = root.getBoundingClientRect();
    const from = start.getBoundingClientRect();
    const x = from.right - rect.left, y = from.top + from.height / 2 - rect.top + root.scrollTop;
    wires.value = headers.map(el => {
      const box = el.getBoundingClientRect();
      const end = box.left - rect.left - 4, top = box.top + box.height / 2 - rect.top + root.scrollTop;
      const mid = (x + end) / 2;
      if (box.left < from.right) {
        const left = from.left - rect.left - 10, anchor = from.left + from.width / 2 - rect.left;
        const bottom = from.bottom - rect.top + root.scrollTop;
        return { name: el.dataset.group!, path: `M${anchor} ${bottom} C${anchor} ${bottom + 12} ${left} ${bottom} ${left} ${bottom + 14} L${left} ${top - 10} Q${left} ${top} ${end} ${top}` };
      }
      return { name: el.dataset.group!, path: `M${x} ${y} C${mid} ${y} ${mid} ${top} ${end} ${top}` };
    });
  };
  const observer = new ResizeObserver(draw);
  observer.observe(root);
  observer.observe(start);
  for (const el of headers) observer.observe(el.parentElement!);
  root.addEventListener('scroll', draw);
  draw();
  cleanup(() => {
    observer.disconnect();
    root.removeEventListener('scroll', draw);
  });
}, { flush: 'post' });
</script>

<template>
  <div ref="plane" class="overview">
    <svg aria-hidden="true">
      <defs>
        <marker :id="id" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
          <path d="M0 0 L10 5 L0 10 Z" fill="var(--focus)" />
        </marker>
      </defs>
      <path v-for="wire in wires" :key="wire.name" :d="wire.path" :marker-end="'url(#' + id + ')'"
        :class="{ highlighted: active === wire.name }" class="wire" />
    </svg>
    <div ref="origin" class="origin node">
      <header><strong>{{ def.name }}</strong><button type="button" @click="emit('reset')">Reset</button></header>
      <slot />
    </div>
    <div class="branches">
      <details v-for="group in groups" :key="group.label" class="node" :open="group.label !== 'Material overrides'"
        @pointerenter="active = group.label" @pointerleave="active = ''">
        <summary :data-group="group.label">{{ group.label }} <small>{{ group.rows.length }}</small></summary>
        <div class="rows">
          <div v-for="[key, field] in group.rows" :key="key" class="property" :class="{ hidden: field.private }">
            <button v-if="!field.automatic" type="button" class="link" @click="projected(key) || field.target ? emit('inspect', key) : emit('choose', key)">{{ field.label || field.name }}{{ projected(key) ? " · Projected" : "" }} ↗</button>
            <span v-else>
              <label :for="id + '-' + key" :title="field.description || field.target">{{ field.name }}</label>
              <button v-if="field.choices.length && !field.range && !field.dimension" type="button"
                :aria-label="'Configure ' + field.name" @click="emit('inspect', key)">↗</button>
            </span>
            <small v-if="field.private">Private</small>
            <output v-else-if="field.compute">{{ values[key] }}</output>
            <PreviewValue v-else :label="'Try ' + field.name" :facet="field" :current="values[key]"
              :value="(field.state ? call.state : call.props)?.[key]" @change="emit('trial', key, $event)" />
            <input v-if="!field.compute" :id="id + '-' + key" type="checkbox" :checked="!field.private"
              :aria-label="(field.automatic ? 'Use directly ' : 'Public facet ') + field.name"
              :title="field.private ? 'Make public' : 'Make private'" @change="emit('visibility', key, ($event.target as HTMLInputElement).checked)" />
            <span v-else class="dot" />
          </div>
        </div>
      </details>
      <details v-if="managed.length" class="node" @pointerenter="active = 'Managed'" @pointerleave="active = ''">
        <summary data-group="Managed">Managed props <small>{{ managed.length }}</small></summary>
        <div v-for="row in managed" :key="row.id" class="property">
          <span :title="row.meta?.type">{{ row.name }}</span>
          <small>{{ row.reason }} · {{ values[row.target] ?? row.meta?.default ?? row.meta?.type }}</small><span class="dot" />
        </div>
      </details>
      <small v-if="!groups.length && !managed.length">Add a facet or expose a part property to start.</small>
    </div>
  </div>
</template>

<style scoped>
.overview {
  position: relative; isolation: isolate; display: grid; grid-template-columns: minmax(0, 4fr) minmax(0, 6fr);
  align-items: start; gap: 14%; padding: 24px; overflow: auto; max-height: min(65dvh, 680px);
  min-height: 430px; overflow-wrap: anywhere; overscroll-behavior: contain;
}
svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; pointer-events: none; z-index: -1; }
.wire { stroke: var(--focus); stroke-width: 1.6; fill: none; opacity: .66; }
.highlighted { opacity: 1; stroke-width: 2.5; }
.node { min-width: 0; background: var(--paper); border: 1px solid var(--line); border-radius: 10px; box-shadow: 0 3px 8px #00000009; }
.origin { position: sticky; top: min(20dvh, 175px); border-color: var(--focus); }
.origin::after { content: ''; position: absolute; right: -5px; top: calc(50% - 5px); width: 10px; height: 10px; border-radius: 50%; background: var(--focus); }
.origin :slotted(iframe) { display: block; border: 0; width: 100%; height: 128px; border-radius: 10px; }
header { display: flex; align-items: center; justify-content: space-between; padding: 10px 12px; border-bottom: 1px solid var(--line); gap: 8px; }
.branches { display: grid; min-width: 0; gap: 14px; }
summary { cursor: pointer; padding: 10px 12px; font-weight: 600; }
summary small { float: right; font-variant-numeric: tabular-nums; }
small, .hidden { color: var(--muted); font-weight: 400; }
.rows { max-height: 184px; overflow-y: auto; }
.property { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.35fr) 16px; align-items: center; gap: 7px; padding: 6px 10px; font-size: 12px; border-top: 1px solid var(--line); }
label { cursor: pointer; }
.property:hover { background: var(--wash); }
input[type=checkbox] { accent-color: var(--focus); width: 15px; height: 15px; margin: 0; cursor: pointer; }
.dot { background: var(--wire); width: 6px; height: 6px; border-radius: 50%; justify-self: center; }
:deep(select), :deep(input:not([type=checkbox])) { border: 1px solid var(--line); border-radius: 5px; min-width: 0; background: var(--paper); color: inherit; font: inherit; padding: 5px; }
button, :deep(.entry button) { background: none; padding: 2px 0; font: inherit; color: var(--focus); border: 0; cursor: pointer; text-align: left; }
button:hover { text-decoration: underline; }
@media (max-width: 720px) {
  .overview { grid-template-columns: minmax(0, 1fr); gap: 22px; padding: 12px 12px 12px 24px; min-height: 0; }
  .origin { position: relative; top: 0; }
  .origin::after { right: calc(50% - 5px); top: calc(100% - 5px); }
}
</style>
