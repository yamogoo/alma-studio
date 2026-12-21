<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watchEffect } from 'vue';
import { Button, Dialog } from '@alma-tokens/ds-vue';
import type { CanvasSettings } from '../../catalog/canvasContract';
import FacetConnections from './FacetConnections.vue';
import ValueSelect from './ValueSelect.vue';
import { mapValue } from './binding';
import { changeSource } from './commands';
import { decisionInputs, decisions } from './document';
import { addInput, applyPattern, combine, invalidRow, link, overrideValue, patternsFor, protectedTarget, setPair, type Pattern } from './facetMap';
import { copy, get, mergeLayer, sources, type Call, type Context, type Product, type Value } from './model';
import { resolve } from './resolve';

const props = defineProps<{
  product: Product; context: Context; id: string; creating: boolean; call: Call;
  src: string; styleSample: (document: Document) => boolean;
}>();
const emit = defineEmits<{ apply: [product: Product]; close: [] }>();
const draft = ref(copy(props.product));
const layer = computed(() => mergeLayer(draft.value));
const def = computed(() => draft.value.definitions[props.id]);
const domains = computed(() => sources(def.value, layer.value, props.context));
const previewInputs = ref(copy(props.call));
const part = ref(def.value.parts[0]?.id ?? '');
const panel = ref(false);
const source = ref('');
const target = ref('');
const selected = ref<Value>('');
const table = ref(false);
const error = ref('');
const name = ref('');
const choices = ref('');
const state = ref(false);
const adding = ref(false);
const nameField = ref<HTMLInputElement>();
function display(key: string) {
  const name = domains.value[key]?.display ?? key;
  const [id] = key.split('.');
  const part = def.value.parts.find(p => p.id === id);
  if (!part) return name;
  const siblings = def.value.parts.filter(p => p.name === part.name);
  return siblings.length > 1 ? name.replace(part.name + '.', part.name + ' ' + (siblings.indexOf(part) + 1) + '.') : name;
}
const facet = computed(() => get(def.value.facets, source.value));
const axis = computed(() => get(domains.value, source.value));
const binding = computed(() => get(def.value.bindings, target.value));
const bound = (key: string) => Object.keys(def.value.bindings).filter(t => def.value.bindings[t].source === key);
const targets = computed(() => bound(source.value));
const stateKey = computed(() => targets.value.find(key => key.endsWith('.state') &&
  (!facet.value?.interactionPart || key === facet.value.interactionPart + '.state')));
const surface = computed(() => {
  const part = stateKey.value?.split('.')[0];
  if (!part) return [];
  return ['intent', 'treatment', 'prominence'].flatMap(name => {
    const key = part + '.' + name;
    const axis = domains.value[key];
    if (!axis) return [];
    const other = def.value.variantOverrides?.[key]?.source;
    const locked = !!(axis.recipeLocked || def.value.locks[key] || (other && other !== source.value));
    return [{ key, name, axis, locked }];
  });
});
const stateRoute = computed(() => stateKey.value === target.value && surface.value.length > 0);
const additional = computed(() => surface.value.filter(field => !targets.value.includes(field.key)));
const sourceKeys = computed(() => [...new Set([...Object.keys(def.value.facets),
  ...Object.values(def.value.bindings).map(b => b.source)])]);
const properties = computed(() => def.value.parts.flatMap(part => Object.keys(domains.value)
  .filter(k => k.startsWith(part.id + '.')).map(k => ({ key: k, label: display(k),
    reason: k === source.value ? 'Source' : def.value.bindings[k] ? 'From ' + display(def.value.bindings[k].source) :
      stateKey.value && targets.value.includes(stateKey.value) && surface.value.some(field => field.key === k) ?
        'Edit in state row' : protect(k) }))));
const dependencies = computed(() => decisionInputs(draft.value, props.context, def.value, source.value).keys);
const others = computed(() => Object.entries(def.value.facets).filter(([key, f]) =>
  !dependencies.value.includes(key) && !f.range && !f.dimension && !f.compute));
const inputs = computed(() => [...new Set([...axis.value?.choices ?? [],
  ...targets.value.flatMap(t => def.value.bindings[t].map?.map(row => row.from) ?? [])])]);
const outputs = computed(() => [...new Set([...domains.value[target.value]?.choices ?? [],
  ...binding.value?.map?.map(row => row.to) ?? [],
  ...(binding.value?.fallback === undefined ? [] : [binding.value.fallback])])]);
const decision = computed(() => facet.value?.compute ? decisions(draft.value, props.context, def.value, source.value) : undefined);
function callFor(value: Value) {
  const call = copy(previewInputs.value);
  const f = facet.value;
  if (f?.compute) {
    const row = decision.value?.rows.find(r => r.value === value);
    if (row) {
      call.props = { ...call.props, ...row.props };
      call.state = { ...call.state, ...row.state };
    }
  } else if (f) {
    const bag = f.state ? 'state' : 'props';
    call[bag] = { ...call[bag], [source.value]: value };
  }
  return call;
}
const trial = computed(() => callFor(selected.value));
const preview = computed(() => resolve(draft.value, props.context, props.id, trial.value));
const path = computed(() => [...surface.value.map(f => f.key), target.value]
  .map(key => preview.value.values[key] ?? '—').join('.'));
// Show the live base even when a row overrides it. In particular, status
// can still supply the intent for every state except the one being edited.
const baseRows = computed(() => {
  const rows = new Map<Value, Record<string, Value>>();
  if (!stateKey.value || !surface.value.length) return rows;
  const variantOverrides = Object.fromEntries(Object.entries(def.value.variantOverrides ?? {})
    .filter(([, rule]) => rule.source !== source.value));
  const p = { ...draft.value, definitions: { ...draft.value.definitions, [props.id]: { ...def.value, variantOverrides } } };
  for (const value of table.value ? inputs.value : [selected.value]) {
    rows.set(value, resolve(p, props.context, props.id, callFor(value)).values);
  }
  return rows;
});
function override(key: string, from: Value) {
  const rule = def.value.variantOverrides?.[key];
  return rule?.source === source.value ? mapValue(rule, from) : undefined;
}
function inherited(key: string, from: Value) {
  return '↳ ' + (baseRows.value.get(from)?.[key] ?? 'Inherit');
}
function setOverride(key: string, from: Value, to?: Value) {
  edit(() => {
    overrideValue(def.value, source.value, key, domains.value[key], from, to);
    selected.value = from;
  });
}
const nativeState = computed(() => {
  const key = dependencies.value.find(id => def.value.facets[id]?.interactionPart + '.state' === stateKey.value);
  if (key) return trial.value.state?.[key];
  const choices = domains.value[target.value]?.choices ?? [];
  return choices.includes(selected.value) ? selected.value : choices.includes('default') ? 'default' : choices[0];
});
function resetState() {
  for (const { key, locked } of surface.value)
    if (!locked && override(key, selected.value) !== undefined) setOverride(key, selected.value);
  if (stateKey.value && !protect(stateKey.value)) pair(stateKey.value, selected.value, nativeState.value);
}
const modified = computed(() => inputs.value.filter(value => surface.value.some(f => override(f.key, value) !== undefined)));
const frame = ref<HTMLIFrameElement>();
const ready = ref(false);
function receive(event: MessageEvent) {
  if (event.origin === location.origin && event.source === frame.value?.contentWindow && event.data?.type === 'alma:canvas-ready')
    ready.value = true;
}
onMounted(() => window.addEventListener('message', receive));
onBeforeUnmount(() => window.removeEventListener('message', receive));
watchEffect(() => {
  const el = frame.value;
  if (!ready.value || !el?.contentDocument || !props.styleSample(el.contentDocument)) return;
  const settings: CanvasSettings = { group: '', query: '', compositions: [],
    colorMode: props.context.colorMode, surfaceMaterials: props.context.surfaceMaterials,
    facetPreview: { tree: preview.value, definitions: layer.value.definitions } };
  el.contentWindow?.postMessage({ type: 'alma:canvas-settings', settings: copy(settings) }, location.origin);
});
const defaults = computed(() => resolve(draft.value, props.context, props.id));
const patterns = computed(() => patternsFor(draft.value, props.context, props.id, part.value, defaults.value.values));
const issue = computed(() => [...defaults.value.issues, ...preview.value.issues].find(i => !i.warning));
const result = computed(() => binding.value && mapValue(binding.value, selected.value));
const coverage = computed(() => inputs.value.filter(v => targets.value.length &&
  targets.value.every(t => mapValue(def.value.bindings[t], v) !== undefined)).length);
function protect(key: string) {
  return domains.value[key] ? protectedTarget(draft.value, def.value, key, domains.value[key]) : 'Missing property';
}
function choose(key: string, preferred?: Value, destination?: string) {
  if (source.value) previewInputs.value = trial.value;
  source.value = key;
  target.value = destination ?? stateKey.value ?? bound(key)[0] ?? '';
  selected.value = preferred ?? resolve(draft.value, props.context, props.id, previewInputs.value).values[key] ?? inputs.value[0];
  error.value = '';
  adding.value = panel.value = false;
}
choose(Object.entries(def.value.bindings).find(([key]) => key.endsWith('.state'))?.[1].source ||
  Object.values(def.value.bindings)[0]?.source || sourceKeys.value[0] || '');
panel.value = !source.value;
function usePattern(pattern: Pattern) {
  edit(() => {
    const key = applyPattern(draft.value, props.context, props.id, part.value, pattern.name, defaults.value.values);
    choose(key, pattern.name === 'validation' || pattern.name === 'status' ? 'error' : undefined);
    table.value = false;
  });
}
function edit(fn: () => void) {
  error.value = '';
  try { fn(); }
  catch (e) { error.value = e instanceof Error ? e.message : String(e); }
}
function startFacet() {
  adding.value = !adding.value;
  if (adding.value && source.value) panel.value = false;
  error.value = '';
  if (adding.value) nextTick(() => nameField.value?.focus());
}
function create() {
  edit(() => {
    choose(addInput(def.value, name.value, choices.value, state.value));
    name.value = choices.value = '';
    state.value = false;
  });
}
function copyChoices(key: string) {
  if (!name.value) name.value = key.split('.').at(-1)!;
  choices.value = domains.value[key].choices.join(', ');
}
function connect(key: string) {
  edit(() => {
    link(draft.value, props.context, props.id, source.value, key, preview.value.values);
    target.value = key;
  });
}
function disconnect(key: string) {
  edit(() => {
    if (protect(key)) return;
    const initial = props.product.overrides[props.id]?.[key];
    const value = initial ?? defaults.value.values[key] ?? domains.value[key].choices[0];
    if (key === stateKey.value) {
      for (const field of surface.value) {
        if (def.value.variantOverrides?.[field.key]?.source === source.value) delete def.value.variantOverrides[field.key];
      }
    }
    changeSource(draft.value, props.id, key, { op: 'unbind', value });
    if (initial === undefined && !props.product.definitions[props.id].bindings[key])
      changeSource(draft.value, props.id, key, { op: 'reset' });
    if (target.value === key) target.value = targets.value[0] ?? '';
  });
}
function pair(key: string, from: Value, to?: Value) {
  edit(() => {
    if (!axis.value || protect(key)) return;
    setPair(def.value.bindings[key], axis.value, from, to);
    selected.value = from;
    target.value = key;
  });
}
function fallback(key: string, value?: Value) {
  edit(() => {
    if (protect(key)) return;
    const b = def.value.bindings[key];
    if (value === undefined) delete b.fallback;
    else b.fallback = value;
  });
}
function expand(other: string) {
  edit(() => {
    const key = target.value;
    const combined = combine(draft.value, props.id, key, other);
    choose(combined, undefined, key);
    table.value = true;
  });
}
function raw(event: Event) {
  const select = event.target as HTMLSelectElement;
  const key = select.value;
  select.value = '';
  return key;
}
function apply() {
  if (issue.value || adding.value && name.value) return;
  const invalid = invalidRow(draft.value, props.context, def.value);
  if (invalid) {
    choose(invalid.key, invalid.value);
    error.value = invalid.reason;
    return;
  }
  emit('apply', copy(draft.value));
}
</script>

<template>
  <Dialog :open="true" title="Facet map" content-class="facet-map-dialog" @update:open="!$event && emit('close')">
    <div class="workbench">
      <aside>
        <label v-if="creating">Component name
          <input aria-label="Component name" v-model="def.name" />
        </label>
        <strong v-else>{{ def.name }}</strong>
        <div class="sample">
          <iframe ref="frame" :src="src" title="Component preview" tabindex="-1"
            v-show="!source || preview.values[source] === selected" />
          <small v-if="source && preview.values[source] !== selected">Preview unavailable for this value</small>
        </div>
        <button class="tool patterns-button" type="button" :aria-pressed="panel" @click="panel = !source || !panel; adding = false; error = ''">
          <svg viewBox="0 0 18 18" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5">
            <rect x="2" y="2" width="5.5" height="5.5" rx="1"/><rect x="10.5" y="2" width="5.5" height="5.5" rx="1"/>
            <rect x="2" y="10.5" width="5.5" height="5.5" rx="1"/><path d="M10 13.25h6.5M13.25 10v6.5"/>
          </svg>
          Patterns
        </button>
        <div class="row">
          <strong>Facets</strong>
          <button class="tool" type="button" aria-label="New facet" :aria-expanded="adding" @click="startFacet">＋ Custom</button>
        </div>
        <div v-if="sourceKeys.length" class="list">
          <button v-for="key in sourceKeys" class="tool source" type="button" :key="key" :aria-pressed="!panel && key === source"
            @click="choose(key)">
            <span>{{ display(key) }}<small>{{ def.facets[key]?.compute ? 'Computed' : def.facets[key]?.interactionPart ? 'Self state' : def.facets[key]?.state ? 'Host state' :
              def.facets[key] ? 'Public input' : 'Property' }}</small></span>
            <small>{{ preview.values[key] ?? '—' }}</small>
          </button>
        </div>
        <form v-if="adding" @submit.prevent="create">
          <input ref="nameField" aria-label="Facet name" placeholder="Facet name" v-model="name" required />
          <select v-model="state" aria-label="Input kind">
            <option :value="false">Public input</option>
            <option :value="true">Host state · boolean</option>
          </select>
          <select v-if="!state" aria-label="Copy values from" value="" @change="copyChoices(raw($event))">
            <option value="" disabled>Copy values from…</option>
            <option v-for="p in properties" :key="p.key" :value="p.key">{{ p.label }}</option>
          </select>
          <label v-if="!state">Values, separated by commas
            <input v-model="choices" aria-label="Facet values" placeholder="default, error, success" required />
          </label>
          <Button size="sm" type="submit" intent="action" treatment="subtle">Create facet</Button>
        </form>
      </aside>
      <div v-if="panel" class="pattern-picker">
        <div class="row">
          <strong>Choose a pattern</strong>
          <select aria-label="Pattern target" v-model="part" v-if="def.parts.length > 1">
            <option v-for="(p, i) in def.parts" :key="p.id" :value="p.id">{{ i + 1 }} · {{ p.name }}</option>
          </select>
          <small v-else>{{ def.parts[0]?.name }}</small>
        </div>
        <small>Each pattern creates a facet and connects the properties shown. Edit any link in the graph.</small>
        <div class="patterns">
          <button v-for="pattern in patterns" :key="pattern.name" type="button" class="tool pattern"
            :aria-label="pattern.label + ' pattern'" :disabled="!!pattern.unavailable" @click="usePattern(pattern)">
            <strong>{{ pattern.label }}<small v-if="pattern.interactionPart">Self states</small></strong>
            <span>{{ pattern.choices.join(' · ') }}</span>
            <small>{{ pattern.unavailable || '→ ' + pattern.routes.map(r => display(r.key)).join(' + ') }}</small>
          </button>
          <button type="button" class="tool pattern" aria-label="Custom pattern" @click="startFacet">
            <strong>Custom</strong>
            <span>Define values or copy a property.</span>
            <small>＋ New facet</small>
          </button>
        </div>
      </div>
      <div v-else-if="source && axis" class="workspace">
        <div class="row toolbar">
          <strong>{{ facet?.compute && dependencies.length ? dependencies.map(display).join(' × ') : display(source) }}</strong>
          <div class="switch" role="group" aria-label="Map view">
            <button type="button" class="tool" :aria-pressed="!table" @click="table = false">Nodes</button>
            <button type="button" class="tool" :aria-pressed="table" @click="table = true">Table</button>
          </div>
          <select aria-label="Connect property" value="" @change="connect(raw($event))">
            <option value="" disabled>＋ Connect property</option>
            <option v-for="p in properties" :key="p.key" :value="p.key" :disabled="!!p.reason">
              {{ p.label }}{{ p.reason ? ' · ' + p.reason : '' }}
            </option>
          </select>
        </div>
        <template v-if="target && binding && domains[target]">
          <div class="row connections">
            <button v-for="t in targets" :key="t" type="button" class="tool" :aria-pressed="t === target"
              @click="target = t">{{ display(t) }}</button>
          </div>
          <div class="plane" :class="{ dotted: !table }">
            <FacetConnections v-if="!table" :source="display(source)" :target="display(target)" :inputs="inputs" :modified="modified"
              :outputs="outputs" :selected="selected" :binding="binding" :locked="!!protect(target)"
              @select="selected = $event" @connect="(from, to) => pair(target, from, to)" />
            <table v-else>
              <thead><tr>
                <th scope="col">{{ display(source) }}</th>
                <th v-for="f in additional" :key="f.key" scope="col">{{ f.name }}</th>
                <th v-for="t in targets" :key="t" scope="col">{{ display(t) }}</th>
              </tr></thead>
              <tbody>
                <tr v-for="(v, i) in inputs" :key="i" :class="{ chosen: selected === v }">
                  <th scope="row"><button type="button" class="tool" :aria-pressed="selected === v" @click="selected = v">{{ v }}</button></th>
                  <td v-for="f in additional" :key="f.key">
                    <ValueSelect :axis="f.axis" :disabled="f.locked" :label="v + ' → ' + display(f.key)"
                      :model-value="override(f.key, v)" :placeholder="inherited(f.key, v)"
                      @change="setOverride(f.key, v, $event as Value)" />
                  </td>
                  <td v-for="t in targets" :key="t">
                    <ValueSelect :axis="domains[t]" :disabled="!!protect(t)" :label="v + ' → ' + display(t)"
                      :model-value="def.bindings[t].map ? def.bindings[t].map?.find(r => r.from === v)?.to : v"
                      :placeholder="def.bindings[t].fallback !== undefined ? 'Fallback · ' + def.bindings[t].fallback : undefined"
                      @change="pair(t, v, $event as Value)" />
                  </td>
                </tr>
                <tr>
                  <th scope="row" :colspan="1 + additional.length">Fallback</th>
                  <td v-for="t in targets" :key="t">
                    <ValueSelect :axis="domains[t]" :disabled="!!protect(t)" :label="'Fallback ' + display(t)"
                      :model-value="def.bindings[t].fallback" placeholder="None" @change="fallback(t, $event as Value)" />
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <div v-if="stateRoute && !table" class="recipe">
            <label v-for="f in surface" :key="f.key" :class="{ changed: override(f.key, selected) !== undefined }">
              {{ f.name }}
              <ValueSelect :axis="f.axis" :disabled="f.locked" :label="selected + ' → ' + display(f.key)"
                :model-value="override(f.key, selected)" :placeholder="inherited(f.key, selected)"
                @change="setOverride(f.key, selected, $event as Value)" />
            </label>
            <label :class="{ changed: nativeState !== result }">state
              <ValueSelect :axis="domains[target]" :disabled="!!protect(target)" :label="selected + ' → ' + display(target)"
                :model-value="result" @change="pair(target, selected, $event as Value)" />
            </label>
          </div>
          <div class="row status" role="status">
            <strong v-if="stateRoute">{{ selected }} → {{ path }}</strong>
            <strong v-else>{{ selected }} → {{ display(target) }} = {{ result ?? 'Unmapped' }}</strong>
            <button v-if="stateRoute" type="button" class="tool" :disabled="!modified.includes(selected) && nativeState === result"
              @click="resetState">Reset row</button>
            <small>{{ coverage }} / {{ inputs.length }} mapped</small>
          </div>
          <div class="row actions">
            <small v-if="protect(target)">{{ protect(target) }}</small>
            <template v-else>
              <select v-if="facet && !axis.range && !axis.dimension && others.length" aria-label="Combine with" value=""
                @change="expand(raw($event))">
                <option value="" disabled>Combine with…</option>
                <option v-for="[id, f] in others" :key="id" :value="id">{{ f.name }}</option>
              </select>
              <small v-if="stateRoute">↳ Inherit from the component. Changes affect only {{ selected }}.</small>
              <small v-else-if="facet?.interactionPart">Self state · Try hover, press and focus in Interact.</small>
              <small v-else-if="!table">Select a value on each side or drag to connect.</small>
              <button type="button" class="tool" :aria-label="'Disconnect ' + display(target)" @click="disconnect(target)">
                {{ stateRoute && modified.length ? 'Disconnect & clear overrides' : 'Disconnect' }}
              </button>
            </template>
          </div>
        </template>
        <div v-else class="empty dotted">
          <strong>Connect {{ display(source) }} to a property</strong>
          <small>Choose a target to map {{ inputs.join(' · ') }}.</small>
        </div>
      </div>
      <div v-else class="empty dotted">
        <strong>Add a facet to {{ def.name }}</strong>
        <small>Use a public input for choices like size, or a host state for a flag like busy.</small>
      </div>
    </div>
    <template #footer>
      <footer>
        <small v-if="error || issue" role="alert">{{ error || issue?.reason }}</small>
        <small v-else-if="adding && name">Create the facet first or close its form.</small>
        <small v-else>{{ creating ? 'Adds a component beside the original in this section.' : 'Changes apply to all instances of this component.' }}</small>
        <Button size="sm" intent="action" treatment="subtle" @click="emit('close')">Cancel</Button>
        <Button size="sm" intent="accent" :disabled="!!issue || adding && !!name" @click="apply">
          {{ creating ? 'Create component' : 'Apply changes' }}
        </Button>
      </footer>
    </template>
  </Dialog>
</template>

<style scoped lang="scss">
@use '../../../../../../../../packages/tokens/scss/prefix' as *;
:global(.#{$prefix}-dialog__content.facet-map-dialog) {
  --paper: var(--#{$prefix}-color-canvas-bg);
  --line: var(--#{$prefix}-color-separator-default-border);
  --focus: var(--#{$prefix}-color-palette-blue-500, var(--#{$prefix}-color-focus-border));
  --muted: var(--#{$prefix}-color-text-secondary-fg);
  --tint: color-mix(in srgb, var(--focus) 14%, transparent);
  --wash: color-mix(in srgb, var(--muted) 8%, var(--paper));
  --wire: color-mix(in srgb, var(--muted) 55%, var(--paper));
  display: grid; grid-template-columns: minmax(0, 1fr); gap: 18px;
  width: min(1000px, calc(100vw - 32px)); max-width: none; padding: 22px;
  max-height: calc(100dvh - 32px); overflow: auto;
  color: var(--#{$prefix}-color-text-primary-fg);
}
.workbench, footer { font-size: 13px; line-height: 1.4; }
.workbench {
  display: grid; grid-template-columns: 242px minmax(0, 1fr); min-height: 440px;
  border-radius: 12px; border: 1px solid var(--line); overflow: clip; background: var(--paper);
}
aside, form, label, .list { display: grid; align-content: start; min-width: 0; gap: 8px; }
aside { padding: 16px; gap: 14px; border-right: 1px solid var(--line); overflow-wrap: anywhere; }
.list { gap: 4px; max-height: 220px; overflow: auto; }
form { padding-top: 12px; border-top: 1px solid var(--line); }
label, small { font-size: 12px; color: var(--muted); }
strong { font-weight: 600; overflow-wrap: anywhere; }
.sample { display: grid; align-items: center; min-height: 100px; overflow: hidden; background: var(--wash); border: 1px solid var(--line); border-radius: 8px; }
.sample > * { min-width: 0; }
.sample > small { padding: 12px; }
.sample iframe { width: 100%; height: 118px; border: 0; }
.workspace { min-width: 0; display: flex; flex-direction: column; }
.pattern-picker { display: grid; align-content: start; gap: 12px; padding: 20px; }
.pattern-picker > .row strong { font-size: 16px; }
.patterns { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(235px, 100%), 1fr)); gap: 10px; }
.tool.patterns-button { border-color: var(--line); font-weight: 600; }
.patterns .pattern {
  display: grid; gap: 8px; grid-template-rows: auto 1fr auto; min-width: 0; align-items: start;
  justify-content: stretch; padding: 14px; text-align: start; border: 1px solid var(--line); border-radius: 9px;
  strong { display: flex; justify-content: space-between; font-size: 14px; }
  span, small { overflow-wrap: anywhere; }
  strong small { font-weight: 400; }
  &:enabled:hover { border-color: var(--focus); background: var(--tint); }
  &:disabled { color: var(--muted); background: var(--wash); cursor: default; }
}
.row, footer, .switch, .tool { display: flex; align-items: center; gap: 8px; }
.row, footer { flex-wrap: wrap; }
.row > strong, footer small { flex: 1; }
.tool, input, select, td :deep(select), .recipe :deep(select) {
  min-width: 0; max-width: 100%; padding: 6px 9px; border: 1px solid var(--line);
  font: inherit; color: var(--#{$prefix}-color-text-primary-fg); background: var(--paper); border-radius: 6px;
}
input { font-size: 13px; }
.tool, select { cursor: pointer; }
.tool { justify-content: center; border-color: transparent; }
.tool:hover, .switch { background: var(--wash); }
.tool[aria-pressed=true] { background: var(--tint); font-weight: 600; }
.tool:focus-visible, select:focus-visible, input:focus-visible { outline: 2px solid var(--focus); outline-offset: -2px; }
.source { justify-content: space-between; text-align: start; padding: 8px 10px; }
.source small { display: block; white-space: nowrap; font-weight: 400; }
.source > small { max-width: 50%; text-overflow: ellipsis; overflow: hidden; }
.switch { padding: 3px; gap: 2px; border-radius: 8px; }
.switch .tool { background: transparent; padding-block: 4px; }
.switch .tool[aria-pressed=true] { background: var(--paper); box-shadow: 0 1px 3px rgb(0 0 0 / 10%); }
.toolbar, .connections, .status, .actions { padding: 14px 16px; }
.toolbar > select { width: 176px; }
.connections { padding-top: 0; gap: 4px; }
.connections .tool { border-color: var(--line); padding-block: 4px; overflow-wrap: anywhere; }
.status { padding-bottom: 0; }
.status .tool:disabled { opacity: .5; cursor: default; }
.recipe {
  display: grid; grid-template-columns: repeat(auto-fit, minmax(min(128px, 100%), 1fr)); gap: 10px;
  padding: 14px 16px 0;
  label { gap: 4px; }
  :deep(select) { font-size: 13px; cursor: pointer; }
  .changed :deep(select) { border-color: var(--focus); background: var(--tint); }
}
.actions { padding-top: 8px; }
.actions .tool { color: var(--muted); margin-left: auto; }
.dotted {
  background-color: var(--wash);
  background-image: radial-gradient(var(--line) 1px, transparent 1px);
  background-size: 16px 16px;
}
.plane {
  flex: 1 1 auto; display: flex; align-items: flex-start; min-height: 215px; max-height: 44dvh;
  overflow: auto; border-block: 1px solid var(--line); overscroll-behavior: contain;
}
.empty { display: grid; flex: 1; align-content: center; justify-items: center; gap: 8px; text-align: center; padding: 24px; }
table { width: 100%; border-collapse: collapse; text-align: left; }
th, td { padding: 6px 10px; border-bottom: 1px solid var(--line); }
th { font-weight: 500; }
thead th, tbody th { position: sticky; z-index: 1; background: var(--paper); }
thead th { top: 0; z-index: 2; padding-block: 12px; }
tbody th { left: 0; }
.chosen td { background: var(--tint); }
td :deep(select) { width: 100%; min-width: 108px; }
footer small { min-width: 160px; overflow-wrap: anywhere; }
footer [role=alert] { color: var(--app-color-text-danger); }
@media (max-width: 760px) {
  :global(.#{$prefix}-dialog__content.facet-map-dialog) { padding: 12px; gap: 12px; width: calc(100vw - 16px); }
  .workbench { grid-template-columns: minmax(0, 1fr); }
  aside { border: none; border-bottom: 1px solid var(--line); padding: 10px; gap: 8px; }
  .sample { min-height: 60px; }
  .sample iframe { height: 80px; }
  .status > strong { flex-basis: 100%; }
  .status > small { margin-left: auto; }
  .actions > small { flex-basis: 100%; }
  .list { display: flex; max-height: 100px; }
  .source { flex-shrink: 0; }
  footer { justify-content: flex-end; }
  footer small { flex-basis: 100%; }
}
</style>
