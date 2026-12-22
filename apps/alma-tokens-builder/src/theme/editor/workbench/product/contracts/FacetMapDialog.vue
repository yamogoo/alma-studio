<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watchEffect } from 'vue';
import { Button, Dialog } from '@alma-tokens/ds-vue';
import type { CanvasSettings } from '../../catalog/canvasContract';
import { booleanDomain, capabilityFor, projectValue, removeProjection } from './projection';
import { inheritApi } from './publication';
import FacetOverview from './FacetOverview.vue';
import { previewCall, setDirect } from './componentApi';
import FacetConnections from './FacetConnections.vue';
import ValueSelect from './ValueSelect.vue';
import { mapValue } from './binding';
import { changeSource } from './commands';
import { decisionInputs, decisions, validate } from './document';
import { addInput, selectPattern, combine, invalidRow, link, overrideValue, patternsFor, protectedTarget, setPair, type Pattern } from './facetMap';
import { componentApi, copy, get, mergeLayer, sources, type Call, type Context, type Product, type Value } from './model';
import ThemeScopeRows from '../../../components/token-editor/ThemeScopeRows.vue';
import {assignTheme,emptyScopes,type Binding,type Domain,type ThemeScopes} from '../../../themeScopes';
import type {ScopeData} from '../../../scopeColors';
import {scopeInput} from './scopeContext';
import { resolve } from './resolve';

const props = defineProps<{
  product: Product; context: Context; id: string; creating: boolean; call: Call; pinned?: boolean;
  itemId?:string; scopeData?:ScopeData;
  src: string; styleSample: (document: Document) => boolean;
}>();
const emit = defineEmits<{ apply: [product: Product, scopes?:ThemeScopes]; close: [] }>();
const draft = ref(copy(props.product));
const layer = computed(() => mergeLayer(draft.value));
const def = computed(() => draft.value.definitions[props.id]);
const domains = computed(() => sources(def.value, layer.value, props.context));
const previewInputs = ref(copy(props.call));
const part = ref(def.value.parts[0]?.id ?? '');
const panel = ref(false);
const overview = ref(false);
const inspecting = ref('');
const inspected = computed(() => get(api.value.facets, inspecting.value));
const selectedRoutes = computed(() => Object.entries(def.value.projections ?? {}).filter(([, r]) => r.source === inspecting.value));
const enums = computed(() => Object.entries(domains.value).filter(([key, axis]) =>
  key.startsWith(part.value + '.') && axis.choices.length && !axis.range && !axis.dimension && !axis.scalar));
const capabilities = computed(() => enums.value.filter(([, axis]) => axis.capability &&
  (!booleanDomain(axis) || !enums.value.some(([, other]) => !booleanDomain(other) && other.capability?.id === axis.capability?.id))));
const booleanInputs = computed(() => Object.entries(api.value.facets).filter(([, f]) => !f.state && !f.compute && booleanDomain(f)));
const proposed = ref('');
const proposal = ref<{ key: string; value: Value }>();
const reuse = ref('');
const confirmed = ref(false);
function inspect(key: string) {
  inspecting.value = key;
  overview.value = panel.value = adding.value = false;
  proposal.value = undefined;
  error.value = '';
}
function propose(key: string, value: Value) {
  const found = Object.values(def.value.projections ?? {}).find(r => r.target === key && r.value === value);
  if (found) return inspect(found.source);
  inspect('');
  confirmed.value = false;
  proposal.value = { key, value };
  proposed.value = capabilityFor(domains.value[key], value)?.id ?? String(value).replace(/[^a-z0-9_-]/gi, '_');
  reuse.value = booleanInputs.value.find(([, f]) => f.name === proposed.value)?.[0] ?? '';
}
function project() {
  edit(() => {
    const { key, value } = proposal.value!;
    const edge = projectValue(draft.value, props.context, props.id, key, value,
      reuse.value ? api.value.facets[reuse.value].name : proposed.value.trim(), reuse.value);
    const id = def.value.projections![edge].source;
    visibility(id, true);
    inspect(id);
  });
}
function removeEdge(edge: string) {
  removeProjection(def.value, edge);
  if (!def.value.facets[inspecting.value]) overview.value = true;
}
function configure() {
  const f = inspected.value!;
  if (!f.automatic || !f.target) return;
  const axis = domains.value[f.target];
  if (!axis || !axis.choices.length) return;
  def.value.facets[inspecting.value] = { name: f.name, target: f.target, choices: [...axis.choices],
    description: f.description, private: f.private, required: f.required };
}
function updateChoice(value: Value) {
  configure();
  const f = def.value.facets[inspecting.value];
  f.choices = f.choices.includes(value) ? f.choices.filter(x => x !== value) : [...f.choices, value];
}
function resetApi() {
  const d = def.value;
  if (d.inheritedApi) {
    const parent = get(layer.value.definitions, d.inheritedApi);
    if (!parent) { error.value = 'Restore the parent API first.'; return; }
    inheritApi(draft.value, d, parent);
  }
  else if (props.product.extends?.definitions[d.id]) {
    draft.value.definitions[d.id] = copy(props.product.extends.definitions[d.id]);
    delete draft.value.overrides[d.id];
  }
  overview.value = true;
  previewInputs.value = {};
}

const api = computed(() => componentApi(def.value, props.context));
function visibility(key: string, enabled: boolean) {
  error.value = '';
  const facet = api.value.facets[key];
  if (facet.automatic) setDirect(def.value, facet.target!, enabled);
  else if (enabled) delete def.value.facets[key].private;
  else def.value.facets[key].private = true;
  if (!enabled) delete previewInputs.value[facet.state ? 'state' : 'props']?.[key];
}
function tryValue(key: string, value?: Value) {
  const bag = api.value.facets[key].state ? 'state' : 'props';
  if (value === undefined) delete previewInputs.value[bag]?.[key];
  else (previewInputs.value[bag] ??= {})[key] = value;
}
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
  const call = previewCall(api.value, copy(previewInputs.value));
  if (overview.value || inspecting.value || proposal.value || panel.value) return call;
  const f = facet.value;
  if (f?.compute) {
    const row = decision.value?.rows.find(r => r.value === value);
    if (row) {
      call.props = { ...call.props, ...row.props };
      call.state = { ...call.state, ...row.state };
    }
  } else if (f && !f.private) {
    const bag = f.state ? 'state' : 'props';
    call[bag] = { ...call[bag], [source.value]: value };
  }
  return call;
}
const trial = computed(() => callFor(selected.value));
const staged = ref<ThemeScopes>();
const pendingThemes = computed(()=>staged.value??props.scopeData?.scopes??emptyScopes());
const targetEntry = computed(()=>props.context.catalog[def.value.parts.find(p=>p.id===part.value)?.component??'']);
function bindTheme(domain:Domain,binding:Binding) {
  if(!props.itemId||!targetEntry.value?.passesThemes)return;
  const next=copy(pendingThemes.value);
  assignTheme(next,props.itemId,props.id+'/'+part.value,domain,binding);
  staged.value=next;
}
const preview = computed(() => {
  const input=props.itemId && props.scopeData
    ? scopeInput({...props.scopeData,scopes:pendingThemes.value},props.itemId) : undefined;
  return resolve(draft.value, props.context, props.id, trial.value,input);
});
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
const ready = shallowRef<Window>();
function receive(event: MessageEvent) {
  if (event.origin === location.origin && event.source === frame.value?.contentWindow && event.data?.type === 'alma:canvas-ready')
    ready.value = event.source as Window;
}
onMounted(() => window.addEventListener('message', receive));
onBeforeUnmount(() => window.removeEventListener('message', receive));
watchEffect(() => {
  const el = frame.value;
  if (!el?.contentDocument || ready.value !== el.contentWindow || !props.styleSample(el.contentDocument)) return;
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
  inspecting.value = '';
  proposal.value = undefined;
  if (source.value) previewInputs.value = trial.value;
  overview.value = false;
  source.value = key;
  target.value = destination ?? stateKey.value ?? bound(key)[0] ?? '';
  selected.value = preferred ?? resolve(draft.value, props.context, props.id, previewInputs.value).values[key] ?? inputs.value[0];
  error.value = '';
  adding.value = panel.value = false;
}
choose(Object.entries(def.value.bindings).find(([key]) => key.endsWith('.state'))?.[1].source ||
  Object.values(def.value.bindings)[0]?.source || sourceKeys.value[0] || '');
panel.value = !source.value;
overview.value = true;
const pending = new Map<string, () => boolean>();
const rows = computed(() => {
  const list = patterns.value.map(pattern => {
    const key = pattern.source;
    return { id: 'pattern-' + pattern.name, key, pattern, label: key ? display(key) : pattern.label,
      reason: key ? '' : pattern.unavailable };
  });
  const mapped = new Set(list.map(row => row.key));
  const other = sourceKeys.value.filter(key => !mapped.has(key)).map(key => ({
    id: 'source-' + key, key, label: display(key), pattern: undefined, reason: '',
  }));
  return [...list, ...other];
});
function caption(key?: string, pattern?: Pattern) {
  if (!key) return pattern?.unavailable || pattern?.routes.map(r => display(r.key)).join(' + ');
  const field = def.value.facets[key];
  if (field.private) return 'Private';
  const kind = field.interactionPart ? 'Self state' : field.state ? 'Host state' : 'Public input';
  const value = preview.value.values[key];
  return value === undefined ? kind : kind + ' · ' + value;
}
function toggle(key: string | undefined, pattern?: Pattern) {
  edit(() => {
    if (!key && pattern) {
      const choice = selectPattern(draft.value, props.context, props.id, part.value, pattern, defaults.value.values);
      pending.set(choice.source, choice.undo);
    } else if (key) {
      const field = def.value.facets[key];
      if (!field.private && pending.get(key)?.()) {
        pending.delete(key);
        delete previewInputs.value[field.state ? 'state' : 'props']?.[key];
        if (source.value === key) {
          source.value = target.value = '';
          if (!panel.value) overview.value = true;
        }
      } else visibility(key, !!field.private);
    }
  });
}
function editMapping(key: string, pattern?: Pattern) {
  const useError = pending.has(key) && (pattern?.name === 'status' || pattern?.name === 'validation');
  choose(key, useError ? 'error' : undefined);
}
function edit(fn: () => void) {
  error.value = '';
  try { fn(); }
  catch (e) { error.value = e instanceof Error ? e.message : String(e); }
}
function startFacet() {
  overview.value = false;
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
  if (props.pinned || issue.value || adding.value && name.value) return;
  const invalid = invalidRow(draft.value, props.context, def.value);
  if (invalid) {
    choose(invalid.key, invalid.value);
    error.value = invalid.reason;
    return;
  }
  // Changing visibility must not silently break a saved caller.
  const original = validate(props.product, props.context);
  const caller = validate(draft.value, props.context).find(i => !i.warning && !original.some(old =>
    old.address === i.address && old.code === i.code && old.reason === i.reason));
  if (caller) {
    error.value = caller.address + ' · ' + caller.reason;
    return;
  }
  emit('apply', copy(draft.value), staged.value && copy(staged.value));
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
        <div v-if="!overview" class="sample">
          <iframe ref="frame" :src="src" title="Component preview" tabindex="-1"
            v-show="inspecting || proposal || !source || preview.values[source] === selected" />
          <small v-if="!inspecting && !proposal && source && preview.values[source] !== selected">Preview unavailable for this value</small>
        </div>
        <button class="tool patterns-button" type="button" :aria-pressed="overview"
          @click="overview = true; adding = false; error = ''">Component API</button>
        <button class="tool patterns-button" type="button" :aria-pressed="!overview && panel"
          @click="overview = false; panel = true; adding = false; error = ''">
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
        <select aria-label="Pattern target" v-model="part" v-if="def.parts.length > 1">
          <option v-for="(p, i) in def.parts" :key="p.id" :value="p.id">{{ i + 1 }} · {{ p.name }}</option>
        </select>
        <details v-if="itemId && !pinned" class="enum">
          <summary>Theme sources</summary>
          <small v-if="!targetEntry?.passesThemes">{{targetEntry?.themeDomains?.includes('syntax')?'UI and Syntax':'UI'}} inherited. Select a Container to assign themes for this instance.</small>
          <small v-else-if="!scopeData">Resolving themes…</small>
          <ThemeScopeRows v-else :key="part" :tree="preview" :item-id="itemId" :path="id+'/'+part" :draft="pendingThemes" @change="bindTheme"/>
        </details>
        <button v-if="def.inheritedApi" class="tool" type="button" @click="delete def.inheritedApi">Detach from {{ layer.definitions[def.inheritedApi]?.name }}</button>
        <button v-if="def.inheritedApi || product.extends?.definitions[id]" class="tool" type="button" @click="resetApi">Reset to inherited</button>
        <div class="list">
          <details v-for="[key, field] in enums" :key="key" class="enum">
            <summary>{{ display(key) }}</summary>
            <label v-for="[prop, f] in Object.entries(api.facets).filter(([,f]) => f.target === key)" :key="prop" class="row">
              <input type="checkbox" :checked="!f.private" @change="visibility(prop, !!f.private)" />Expose entire facet
            </label>
            <button v-for="value in field.choices" :key="String(value)" type="button" class="tool"
              :aria-label="'Inspect ' + display(key) + '.' + value" @click="propose(key, value)">
              {{ value }} <small>{{ Object.values(def.projections ?? {}).some(r => r.target === key && r.value === value) ? 'Projected' : 'Project…' }}</small>
            </button>
          </details>
          <div v-for="{ id, key, pattern, label, reason } in rows" :key="id" class="source"
            :class="{ editing: key && !overview && !panel && key === source }">
            <button v-if="key && (!def.facets[key] || def.facets[key].compute)" class="tool derived" type="button"
              :aria-label="'Edit mapping ' + label" @click="choose(key)">
              <span>{{ label }}<small>{{ def.facets[key] ? 'Computed' : 'Property' }}</small></span> ↗
            </button>
            <template v-else>
              <label class="choice" :class="{ mapped: key }" :title="reason">
                <span>{{ label }}<small>{{ caption(key, pattern) }}</small></span>
                <input type="checkbox" :aria-label="'Expose ' + (pattern?.label ?? label)"
                  :checked="!!key && !def.facets[key].private" :disabled="!!reason" @change="toggle(key, pattern)" />
              </label>
              <button v-if="key" type="button" class="tool edit-map" :aria-label="'Edit mapping ' + label"
                title="Edit mapping" @click="editMapping(key, pattern)">↗</button>
            </template>
          </div>
        </div>
        <small v-if="overview">Check facets to publish them. Use ↗ to edit connections. Direct props appear in Component API.</small>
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
      <FacetOverview v-if="overview" class="dotted" :def="def" :api="api" :context="context" :values="preview.values" :call="trial"
        @choose="choose" @inspect="inspect" @visibility="visibility" @trial="tryValue" @reset="previewInputs = {}">
        <iframe ref="frame" :src="src" title="Component preview" tabindex="-1" />
      </FacetOverview>
      <div v-else-if="panel" class="pattern-picker">
        <div class="row">
          <strong>Choose facets</strong>
          <small>{{ def.parts.find(p => p.id === part)?.name }}</small>
        </div>
        <small>Select any number of patterns. Each one publishes a facet and connects the properties shown.</small>
        <div class="patterns">
          <label v-for="pattern in patterns" :key="pattern.name" class="pattern choice">
            <strong>{{ pattern.label }}<small v-if="pattern.interactionPart">Self states</small>
              <input type="checkbox" :aria-label="pattern.label + ' pattern'"
                :checked="!!pattern.source && !def.facets[pattern.source].private"
                :disabled="!pattern.source && !!pattern.unavailable" @change="toggle(pattern.source, pattern)" />
            </strong>
            <span>{{ pattern.choices.join(' · ') }}</span>
            <small>{{ !pattern.source && pattern.unavailable || '→ ' + pattern.routes.map(r => display(r.key)).join(' + ') }}</small>
          </label>
          <button v-for="[key, axis] in capabilities" :key="key" type="button" class="tool pattern"
            @click="propose(key, axis.capability!.value)">
            <strong>{{ axis.capability!.id }} · Boolean</strong>
            <span>Project {{ display(key) }} · {{ axis.capability!.value }}</span>
          </button>
          <button type="button" class="tool pattern" aria-label="Custom pattern" @click="startFacet">
            <strong>Custom</strong>
            <span>Define values or copy a property.</span>
            <small>＋ New facet</small>
          </button>
        </div>
      </div>
      <div v-else-if="proposal" class="pattern-picker">
        <strong>{{ display(proposal.key) }} · {{ proposal.value }}</strong>
        <label>Boolean source<select v-model="reuse">
          <option value="">New property</option>
          <option v-for="[key, f] in booleanInputs" :key="key" :value="key">{{ f.name }}</option>
        </select></label>
        <label v-if="!reuse">Property name<input v-model="proposed" /></label>
        <small>True applies {{ proposal.value }}. False releases this connection.</small>
        <small>Behavior · {{ capabilityFor(domains[proposal.key], proposal.value)?.id ?? 'Visual only' }}</small>
        <label v-if="!capabilityFor(domains[proposal.key], proposal.value)">
          <input v-model="confirmed" type="checkbox" /> I checked that no additional behavior is required
        </label>
        <Button size="sm" intent="accent" :disabled="!confirmed && !capabilityFor(domains[proposal.key], proposal.value)" @click="project">Expose as boolean</Button>
      </div>
      <div v-else-if="inspected" class="pattern-picker">
        <div class="row">
          <strong>{{ inspected.name }} · {{ selectedRoutes.length ? 'Projected' : inspected.target || 'Input' }}</strong>
          <button v-if="!inspected.automatic" type="button" class="tool" @click="choose(inspecting)">Edit bindings</button>
          <button v-if="inspected.automatic && inspected.target && domains[inspected.target]?.initial !== undefined"
            type="button" class="tool" @click="configure">Customize</button>
        </div>
        <div class="row">
          <label><input type="checkbox" :checked="!inspected.private" @change="visibility(inspecting, !!inspected.private)" />Public</label>
          <template v-if="!inspected.automatic">
            <label>Property name<input v-model="inspected.name" /></label>
            <label>Display label<input v-model="inspected.label" /></label>
            <label>Group<input v-model="inspected.group" /></label>
            <label>Order<input type="number" v-model.number="inspected.order" /></label>
            <label><input type="checkbox" v-model="inspected.required" />Required</label>
          </template>
        </div>
        <label v-if="!inspected.automatic">Description<input v-model="inspected.description" /></label>
        <template v-if="inspected.target && domains[inspected.target] && !inspected.range && !inspected.dimension">
          <div class="row" v-if="!inspected.automatic">
            <small>Allowed values</small>
            <button v-for="v in domains[inspected.target].choices" :key="String(v)" type="button" class="tool"
              :aria-pressed="inspected.choices.includes(v)" @click="updateChoice(v)">{{ v }}</button>
          </div>
          <div class="row">
            <label>Default value<ValueSelect :axis="inspected" label="Default value" :model-value="defaults.values[inspected.target]"
              @change="v => edit(() => changeSource(draft, id, inspected!.target!, { op: 'set', value: v as Value }))" /></label>
            <button v-if="inspected.automatic && defaults.values[inspected.target] !== undefined" type="button" class="tool"
              @click="edit(() => { changeSource(draft, id, inspected!.target!, { op: 'lock', inherited: defaults.values[inspected!.target!] }); overview = true })">Lock value</button>
          </div>
        </template>
        <label v-else-if="!inspected.automatic && !inspected.compute">Default value
          <ValueSelect :axis="inspected" label="Default value" :model-value="inspected.initial" @change="v => inspected!.initial = v as Value" />
        </label>
        <section v-for="[edge, route] in selectedRoutes" :key="edge">
          <div class="row">
            <strong>Project · {{ display(route.target) }} · {{ route.behavior || 'Visual only' }}</strong>
            <label>Priority<input type="number" :value="route.priority" @change="e => route.priority = raw(e) ? Number(raw(e)) : undefined" /></label>
            <button class="tool" type="button" @click="removeEdge(edge)">Remove projection</button>
          </div>
          <FacetConnections :source="inspected.name" :target="display(route.target)" :inputs="[false,true]"
            :outputs="domains[route.target]?.choices ?? []" :selected="!!preview.values[inspecting]"
            :modified="[]" :binding="{source: inspecting, map:[{ from: true, to: route.value }]}" :locked="false"
            @select="v => tryValue(inspecting, v)" @connect="(from, v) => {
              if (from === true) { route.value = v; route.behavior = capabilityFor(domains[route.target], v)?.id }
              else error = 'False always releases. Select true to edit the active value.'
            }" />
          <small>False · Release · Resolved {{ preview.values[route.target] ?? 'Automatic' }}</small>
        </section>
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
        <small v-if="error || issue" role="alert">{{ error || [issue?.address, issue?.reason, issue?.fix].join(' · ') }}</small>
        <small v-else-if="adding && name">Create the facet first or close its form.</small>
        <small v-else-if="pinned">Inherited from {{ product.base.id }} · Preview changes only</small>
        <small v-else>{{ creating ? 'Adds a component beside the original in this section.' : 'Changes apply to all instances of this component.' }}</small>
        <Button size="sm" intent="action" treatment="subtle" @click="emit('close')">{{ pinned ? 'Close' : 'Cancel' }}</Button>
        <Button v-if="!pinned" size="sm" intent="accent" :disabled="!!issue || adding && !!name" @click="apply">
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
.enum { padding: 4px 8px; }
.enum summary { cursor: pointer; }
.enum .tool { width: 100%; justify-content: space-between; }
.pattern-picker { max-height: 65dvh; overflow: auto; }
.pattern-picker input[type=number] { width: 76px; }
.list { gap: 4px; max-height: 340px; overflow: auto; }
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
.choice {
  cursor: pointer; font: inherit; color: inherit; border: 1px solid transparent; border-radius: 7px;
  &:has(:checked) { background: var(--tint); }
  &:has(:disabled) { color: var(--muted); background: var(--wash); cursor: default; }
  &:hover:has(:enabled), &:has(:focus-visible) { border-color: var(--focus); }
  input { width: 16px; height: 16px; margin: 0; cursor: inherit; accent-color: var(--focus); }
}
.tool.patterns-button { border-color: var(--line); font-weight: 600; }
.patterns .pattern {
  display: grid; gap: 8px; grid-template-rows: auto 1fr auto; min-width: 0; align-items: start;
  justify-content: stretch; padding: 14px; text-align: start; border: 1px solid var(--line); border-radius: 9px;
  strong { display: flex; align-items: center; gap: 8px; font-size: 14px; }
  input { margin-left: auto; }
  span, small { overflow-wrap: anywhere; }
  strong small { font-weight: 400; }
  &:enabled:hover { border-color: var(--focus); background: var(--tint); }
  &:disabled { color: var(--muted); background: var(--wash); cursor: default; }
}
.row, footer, .switch, .tool { display: flex; align-items: center; gap: 8px; }
.row, footer { flex-wrap: wrap; }
.row > strong, footer small { flex: 1; }
.tool, input:not([type=checkbox]), select, td :deep(select), .recipe :deep(select) {
  min-width: 0; max-width: 100%; padding: 6px 9px; border: 1px solid var(--line);
  font: inherit; color: var(--#{$prefix}-color-text-primary-fg); background: var(--paper); border-radius: 6px;
}
input { font-size: 13px; }
.tool, select { cursor: pointer; }
.tool { justify-content: center; border-color: transparent; }
.tool:hover, .switch { background: var(--wash); }
.tool[aria-pressed=true] { background: var(--tint); font-weight: 600; }
.tool:focus-visible, select:focus-visible, input:focus-visible { outline: 2px solid var(--focus); outline-offset: -2px; }
.source {
  position: relative;
  .choice, .derived {
    display: flex; width: 100%; align-items: center; justify-content: space-between; text-align: start; padding: 6px 10px;
  }
  span { min-width: 0; }
  .mapped span { padding-right: 30px; }
  .mapped small { white-space: nowrap; text-overflow: ellipsis; overflow: hidden; }
  small { display: block; font-weight: 400; }
  input { flex-shrink: 0; }
  .edit-map {
    position: absolute; top: 50%; right: 32px; transform: translateY(-50%);
    width: 28px; height: 28px; padding: 0; background: transparent; font-size: 16px;
    &:hover { background: var(--wash); }
  }
  &.editing > :first-child { border-color: var(--focus); }
}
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
  .list { grid-template-columns: repeat(auto-fit, minmax(156px, 1fr)); max-height: 180px; }
  footer { justify-content: flex-end; }
  footer small { flex-basis: 100%; }
}
</style>
