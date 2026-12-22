<script setup lang="ts">
import { spacing } from '@alma-tokens/tokens/layout';
import { resolveMaterial, type MaterialOwner, type MaterialField } from '@alma-tokens/tokens/materials';
import { computed, ref } from 'vue';
import { compatible, copy, exposed, get, validId, type Assignment, type Axis, type Binding, type Context, type Definition,
  type Facet, type Instance, type Product, type Value } from './model';
import { changeSource, expose } from './commands';
import { dependencies } from './rules';
import { isSizingAxis } from '../contentSizing';
import ValueSelect from './ValueSelect.vue';
const props = defineProps<{ target: string; axis: Axis; product: Product; def: Definition; tree: Instance;
  context: Context; sources: Record<string, Axis> }>();
const emit = defineEmits<{ product: [p: Product]; jump: [key: string] }>();
const axisLabel = computed(() => 'name' in props.axis ? props.axis.name : props.target.split('.')[1]);
const sizingKey = computed(() => {
  const key = props.target.split('.')[1];
  return isSizingAxis(key) ? key : undefined;
});
const trace = computed(() => props.tree.traces[props.target]);
const choices = computed(() => axisLabel.value === 'preset' && props.product.layoutPresets
  ? { ...props.axis, choices: [...new Set([...props.axis.choices, ...Object.keys(props.product.layoutPresets)])] } : props.axis);
const local = computed(() => get(props.product.overrides[props.def.id], props.target));
const binding = computed(() => props.def.bindings[props.target]);
const locked = computed(() => props.axis.recipeLocked ? 'Recipe' : props.def.locks[props.target]);
const inheritedField = computed(() => {
  if (!props.axis.range) return;
  const [id, field] = props.target.split('.');
  const part = props.def.parts.find(item => item.id === id);
  const owner = part && props.context.catalog[part.component]?.name as MaterialOwner | undefined;
  if (!owner) return;
  const selected = props.tree.values[id + '.material'];
  const lens = resolveMaterial(props.context.surfaceMaterials ?? {}, owner,
    props.context.colorMode ?? 'light', { material: typeof selected === 'string' ? selected : undefined });
  const value = lens.values?.[field as MaterialField];
  if (value === undefined) return;
  return { value: typeof value === 'number' ? value : value.value, from: lens.origins?.[field as MaterialField] };
});
const pub = computed(() => exposed(props.def, props.target));
const configured = computed(() => {
  const [owner, key] = props.target.split('.');
  return props.def.parts.find(part => part.id === owner)?.settings?.[key];
});
const spacingToken = computed(() => {
  const value = trace.value?.value;
  if (typeof value !== 'string' || !/\.(inset|gap|rowGap|columnGap)/.test(props.target)) return;
  return Object.hasOwn(spacing, value) ? spacing[value as keyof typeof spacing] : undefined;
});
function resetSetting() {
  const [owner, key] = props.target.split('.');
  commit(p => {
    const d = p.definitions[props.def.id] ??= copy(props.def);
    const node = d.parts.find(part => part.id === owner)!;
    if (node.settings) delete node.settings[key];
  });
}
const shown = computed(() => props.axis.recipeLocked ? inheritedField.value?.value ?? props.axis.initial :
  local.value ?? configured.value ?? trace.value?.inherited ?? trace.value?.value ?? inheritedField.value?.value);
const mode = ref('');
const error = ref('');
const draft = ref<Facet>();
const link = ref<Binding>();
const source = computed(() => link.value && props.sources[link.value.source]);
function commit(edit: (p: Product) => void) {
  error.value = '';
  const next = copy(props.product);
  try { edit(next); emit('product', next); mode.value = ''; }
  catch (e) { error.value = String(e); }
}
function command(action: Parameters<typeof changeSource>[3]) {
  commit(p => changeSource(p, props.def.id, props.target, action));
}
function configure(value: Assignment | undefined) {
  if (value === undefined) return;
  if (local.value !== undefined || typeof value === 'object' || !props.def.parts.some(p => p.settings || ['container', 'stack', 'inline'].includes(p.component))) {
    return command({ op: 'set', value });
  }
  commit(p => {
    const [owner,key] = props.target.split('.');
    const d = p.definitions[props.def.id] ??= copy(props.def);
    const part = d.parts.find(part => part.id === owner)!;
    (part.settings ??= {})[key] = value;
  });
}
function setNumber(input: HTMLInputElement) {
  if (!input.reportValidity() || input.value === '') return;
  command({ op: 'set', value: input.valueAsNumber });
}
function open(view: string) {
  error.value = '';
  mode.value = mode.value === view ? '' : view;
  if (view === 'expose') {
    const name = String(axisLabel.value);
    draft.value = { choices: [...props.axis.choices], dimension: props.axis.dimension, name, label: name, description: props.axis.description ?? 'From ' + props.target };
    delete draft.value.initial;
  }
  if (view === 'bind') link.value = binding.value ? copy(binding.value) : undefined;
}
function publish() {
  if (!draft.value || !validId(draft.value.name) || Object.values(props.def.facets).some(f => f.name === draft.value!.name)) {
    error.value = 'Enter a unique public name.'; return;
  }
  commit(p => {
    const d = p.definitions[props.def.id] ??= copy(props.def);
    expose(d, crypto.randomUUID(), props.target, props.axis, draft.value!);
  });
}
function toggle(v: Value) {
  const axis = draft.value!;
  axis.choices = axis.choices.includes(v) ? axis.choices.filter(row => row !== v) : [...axis.choices, v];
  if (axis.choices.length !== props.axis.choices.length) delete axis.dimension;
}
function map(from: Value, to?: Value) {
  const b = link.value!;
  b.map = (b.map ?? []).filter(row => row.from !== from);
  if (to !== undefined) b.map.push({ from, to });
}
</script>
<template>
  <div class="box" :data-facet="target">
    <div class="line">
      <strong>{{ axisLabel }}</strong>
      <button class="source" @click="open('why')">{{ trace?.source ?? inheritedField?.from ?? 'Inherited' }} · {{ trace?.value ?? shown ?? '—' }}</button>
      <small v-if="spacingToken">{{ spacingToken }}</small>
      <span v-if="locked" :title="locked">🔒 {{ locked }}</span>
    </div>
    <div class="line wrap">
      <template v-if="binding">
        <button @click="emit('jump', binding.source)">← {{ binding.source }}</button>
        <button v-if="!locked" @click="open('bind')">Edit Bind</button>
        <button v-if="!locked && trace" @click="command({ op: 'unbind', value: trace.value })">Unbind and override</button>
      </template>
      <template v-else>
        <input v-if="axis.scalar" :type="axis.scalar === 'number' ? 'number' : 'text'" :disabled="!!locked"
          :aria-label="'Override ' + target" :value="shown" @change="configure(axis.scalar === 'number' ? ($event.target as HTMLInputElement).valueAsNumber : ($event.target as HTMLInputElement).value)" />
        <input v-else-if="axis.range" type="number" step="any" :min="axis.range.min" :max="axis.range.max" :disabled="!!locked"
          :aria-label="'Override ' + target" :value="shown" :placeholder="'Inherited · ' + axis.range.unit"
          @change="setNumber($event.target as HTMLInputElement)" />
        <ValueSelect v-else :label="'Override ' + target" :sizing-key="sizingKey" :axis="choices" :tokens="context.dimensions" :model-value="shown"
          :disabled="!!locked" @change="configure($event as Assignment)" />
        <button v-if="configured !== undefined && local === undefined && !locked" @click="resetSetting">Inherit</button>
        <button v-if="local === undefined && !locked" :disabled="shown === undefined" @click="command({ op: 'set', value: shown! })">Set override</button>
        <button v-if="local !== undefined" :disabled="!!locked" :title="'Reset to inherited · ' + JSON.stringify(trace?.inherited) + ' ← ' + trace?.inheritedFrom?.join(' ← ')"
          @click="command({ op: 'reset' })">Reset → {{ trace?.inherited ?? inheritedField?.from ?? 'UIKit' }}</button>
      </template>
      <button v-if="!axis.recipeLocked" @click="open('actions')" :aria-label="'Actions ' + target" :aria-expanded="mode === 'actions'">•••</button>
    </div>
    <div v-if="mode === 'actions'" class="line wrap">
      <button v-if="!pub && !binding && !locked && !axis.scalar" @click="open('expose')">Expose</button>
      <button v-if="pub" @click="emit('jump', pub)">Expose · {{ def.facets[pub].name }}</button>
      <button v-if="!binding && !locked" @click="pub ? open('conflict') : open('bind')">Bind</button>
      <button v-if="locked" @click="command({ op: 'unlock' })">Unlock</button>
      <button v-else @click="pub ? open('conflict') : command({ op: 'lock', inherited: shown })">
        {{ binding ? 'Lock binding' : local !== undefined ? 'Lock' : 'Override + Lock' }}
      </button>
    </div>
    <div v-if="mode === 'conflict' && pub">Remove Expose first or use the public input as the source.
      <button @click="emit('jump', pub)">Review {{ def.facets[pub].name }}</button><button @click="mode = ''">Cancel</button>
    </div>
    <div v-if="mode === 'why'">
      <p>{{ trace?.chain.join(' ← ') }} · inherited {{ trace?.inherited ?? 'unspecified' }} ← {{ trace?.inheritedFrom?.join(' ← ') }} · effective {{ trace?.value }}</p>
      <small>Consumers · {{ dependencies(def, target).join(', ') || 'none' }}</small>
    </div>
    <div v-if="mode === 'expose' && draft" class="stack">
      <label>Public name<input v-model="draft.name" /></label>
      <label>UI label<input v-model="draft.label" /></label>
      <label>Description<input v-model="draft.description" /></label>
      <small>{{ typeof axis.choices[0] }} · {{ trace?.chain.join(' ← ') }} · {{ trace?.value }}</small>
      <div class="line wrap"><button v-for="v in axis.choices" :key="String(v)" :aria-pressed="draft.choices.includes(v)" @click="toggle(v)">{{ v }}</button></div>
      <button @click="publish">Publish facet</button>
    </div>
    <div v-if="mode === 'bind'" class="stack">
      <select aria-label="Bind source" :value="link?.source ?? ''" @change="link = { source: ($event.target as HTMLSelectElement).value }">
        <option disabled value="">Source…</option>
        <option v-for="(descriptor, id) in sources" :key="id" :disabled="id === target || id.startsWith('slot.')" :value="id">{{ descriptor.display ?? id }}</option>
      </select>
      <template v-if="link && source">
        <div class="line">
          <button :disabled="!compatible(source, axis)" :aria-pressed="!link.map" @click="delete link.map">Direct</button>
          <button :aria-pressed="!!link.map" @click="link.map ??= []">Map</button>
        </div>
        <small v-if="!compatible(source, axis)">Different domains. Map every input or set a fallback.</small>
        <template v-if="link.map">
          <div v-for="v in source.choices" :key="String(v)" class="line">{{ v }} →
            <ValueSelect :axis="axis" :label="'Map ' + v" placeholder="Fallback" :model-value="link.map.find(m => m.from === v)?.to" @change="map(v, $event as Value)" />
          </div>
        </template>
        <ValueSelect :axis="axis" label="Bind fallback" placeholder="No fallback" :model-value="link.fallback"
          @change="link!.fallback = $event as Value" />
        <small v-if="local !== undefined">This replaces the local override.</small>
        <button :disabled="!link.map && !compatible(source, axis)" @click="command({ op: 'bind', binding: link })">Save binding</button>
      </template>
    </div>
    <div v-if="error" role="alert">{{ error }}</div>
  </div>
</template>
