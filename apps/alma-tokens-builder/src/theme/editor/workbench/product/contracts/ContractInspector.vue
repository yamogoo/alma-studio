<script setup lang="ts">
import { presets, spacing } from '@alma-tokens/tokens/layout';
import { computed, nextTick, ref } from 'vue';
import { axesFor, baseProperties, componentApi, copy, get, glyphs, mergeLayer, sources, validId, type Assignment, type Call, type Context,
  type Definition, type Facet, type Product, type Value } from './model';
import { part } from './examples';
import { extractPart, layouts, wrap, unwrap, movePart, duplicatePart, treeRows, nest } from './layoutTree';
import { appendPart } from './canvas';
import { dependencies, describe } from './rules';
import { availableOutlets, recursive, resolve } from './resolve';
import { changeSource, resetGroup } from './commands';
import { parseChoices } from './facetMap';
import { diagnostic } from './document';
import ImageEditor from '../ImageEditor.vue';
import ConditionEditor from './ConditionEditor.vue';
import RuleEditor from './RuleEditor.vue';
import FacetRow from './FacetRow.vue';
import SlotEditor from './SlotEditor.vue';
import ValueSelect from './ValueSelect.vue';
import PreviewValue from './PreviewValue.vue';
import { previewCall, previewGroups } from './componentApi';

import ThemeScopeRows from '../../../components/token-editor/ThemeScopeRows.vue';
import {useThemeBuilderStore} from '../../../store';
import {inject} from 'vue';
const store=useThemeBuilderStore();
const openTheme=inject<(id:string)=>void>('openThemeScope');
const props = defineProps<{ itemId?:string; product: Product; context: Context; id: string; call: Call; output?: string }>();
const emit = defineEmits<{ product: [p: Product, duplicate?:import('../../../themeScopes').ScopeCopy]; trial: [call: Call] }>();
const layer = computed(() => mergeLayer(props.product));
const def = computed(() => layer.value.definitions[props.id]);
const api = computed(() => componentApi(def.value, props.context));
const groups = computed(() => previewGroups(api.value));
const hidden = computed(() => Object.entries(api.value.facets).filter(([, f]) => f.private));
const managed = computed(() => baseProperties(def.value, props.context).filter(p => !p.owner && p.reason));
const inputs = computed(() => previewCall(api.value, props.call));
const tree = computed(() => resolve(props.product, props.context, props.id, inputs.value));
function canSave(f: Facet) {
  if (f.state || f.compute) return false;
  if (!f.automatic) return true;
  const [owner, key] = f.target!.split('.');
  const part = def.value.parts.find(p => p.id === owner);
  return !!part && !!props.context.catalog[part.component]?.axes[key];
}
const domains = computed(() => sources(def.value, layer.value, props.context));
const selected = ref(def.value.parts[0]?.id);
const current = computed(() => def.value.parts.find(row => row.id === selected.value));
const overrideKeys = computed(() => [...Object.keys(layer.value.overrides[props.id] ?? {}), ...Object.keys(def.value.variantOverrides ?? {})]);
const partOverrideCount = computed(() => overrideKeys.value.filter(key => key.startsWith(selected.value + '.')).length);
const slot = computed(() => def.value.slots.find(row => 'slot.' + row.id === selected.value));
const slotEditor = ref<InstanceType<typeof SlotEditor>>();
const pasteSlot = computed(() => slot.value && { id: slot.value.id, target: slotEditor.value?.target ?? 'content' });
defineExpose({ pasteSlot, jump });
const facet = computed(() => get(def.value.facets, selected.value));
const chosen = ref('');
const outlet = ref('');
const addition = ref('');
const newName = ref('');
const newDomain = ref('true,false');
const type = ref('Computed');
const newDimension = ref(false);
const error = ref('');
const raw = (e: Event) => (e.target as HTMLInputElement).value;
const catalog = computed(() => Object.entries(props.context.catalog).filter(([,row]) => !row.required.length));
const nested = computed(() => Object.values(layer.value.definitions).filter(d => !recursive(layer.value, def.value.id, d.id)));
const editableAxes = computed(() => current.value ? axesFor(layer.value, props.context, current.value.component) : {});
const skipped = computed(() => Object.keys(props.product.overrides[props.id] ?? {}).filter(k =>
  k.startsWith(selected.value + '.') && def.value.locks[k]).length);
const outlets = computed(() => Object.keys(availableOutlets(current.value?.component ?? '', layer.value, props.context))
  .filter(key => !def.value.slots.some(s => s.owner === selected.value && s.outlet === key)));
const impact = computed(() => {
  const sites = dependencies(def.value, selected.value);
  for (const d of Object.values(layer.value.definitions)) {
    for (const part of d.parts) if (part.component === props.id) sites.push(d.name + '/' + part.name);
    for (const s of d.slots) if (s.accept.some(r => r.component === props.id)) sites.push(d.name + '/' + s.id);
  }
  return sites;
});
const editor = ref<HTMLElement>();
const presetName = ref('');
const presetBase = ref('panel');
const presetInset = ref('md');
function savePreset() {
  const id = presetName.value.trim();
  if (!validId(id) || !/^[a-z]/i.test(id) || Object.hasOwn(presets,id)) { error.value = 'Choose a new preset ID.'; return; }
  edit((d,p) => {
    (p.layoutPresets ??= {})[id] = { extends: presetBase.value, inset: presetInset.value as keyof typeof spacing };
    (d.parts.find(part => part.id === selected.value)!.settings ??= {}).preset = id;
  });
}
function replacePart(component: string) {
  restructure(d => {
    const current = d.parts.find(p => p.id === selected.value)!;
    current.component = component;
    current.name = props.context.catalog[component]?.name ?? layer.value.definitions[component].name;
    const axes = axesFor(layer.value,props.context,component);
    current.settings = Object.fromEntries(Object.entries(current.settings ?? {}).filter(([key]) => Object.hasOwn(axes,key)));
    const slot = d.slots.find(s => (s.content ?? s.fallback).includes(current.id));
    if (slot && !slot.accept.some(r => r.component === component)) slot.accept.push({ component, variants: 'all' });
    return current.id;
  });
}
function jump(key: string, focus = true) {
  selected.value = def.value.slots.some(s => s.id === key) ? 'slot.' + key : key.startsWith('slot.') ? key : key.split('.')[0];
  error.value = ''; outlet.value = ''; addition.value = '';
  nextTick(() => {
    const panel = editor.value?.querySelector<HTMLElement>(':scope > section');
    if (!panel) return;
    panel.setAttribute('tabindex', '-1');
    if (focus) panel.focus({ preventScroll: true });
    panel.scrollIntoView({ block: 'start' });
  });
}
function edit(fn: (d: Definition, p: Product) => void, parts?:Map<string,string>) {
  const p = copy(props.product);
  const d = p.definitions[props.id] ??= copy(def.value);
  error.value = '';
  try { fn(d, p); emit('product', p,parts?.size?{definition:d.id,parts}:undefined); } catch (e) { error.value = String(e); }
}
function editPart(fn: (row: Definition['parts'][number]) => void) {
  edit(d => fn(d.parts.find(p => p.id === selected.value)!));
}
function move(step: number) {
  edit(d => movePart(d,selected.value,step));
}
function restructure(fn: (d: Definition, p: Product, ids:Map<string,string>) => string) {
  const ids=new Map<string,string>();
  edit((d,p) => {
    const id = fn(d,p,ids);
    const issue = resolve(p,props.context,d.id).issues.find(i => !i.warning);
    if (issue) throw Error(diagnostic(issue));
    nextTick(() => jump(id));
  },ids);
}
function dropPart(e: DragEvent, owner: string) {
  const id = e.dataTransfer?.getData('application/x-alma-part');
  const component = e.dataTransfer?.getData('application/x-alma-component');
  restructure(d => {
    let node = d.parts.find(p => p.id === id);
    if (!node && component && props.context.catalog[component]) {
      node = part(crypto.randomUUID(), component, component === 'icon' ? undefined : props.context.catalog[component].name);
      node.name = props.context.catalog[component].name;
      appendPart(d,node);
    }
    if (!node) throw Error('Choose a component or part.');
    nest(d,node,owner);
    return node.id;
  });
}
function addPart() {
  const id = crypto.randomUUID();
  const name = props.context.catalog[chosen.value]?.name ?? layer.value.definitions[chosen.value].name;
  const node = part(id, chosen.value, chosen.value === 'icon' ? undefined : name);
  node.name = name;
  edit(d => appendPart(d, node));
  jump(id);
}
function addSlot() {
  const id = crypto.randomUUID();
  edit(d => d.slots.push({ id, owner: selected.value, outlet: outlet.value, name: outlet.value.replace(/-slot$/, ''),
    min: 0, max: 1, fallback: [], accept: [] }));
  jump('slot.' + id);
}
function addFacet() {
  const name = newName.value.trim();
  if (!validId(name) || Object.values(def.value.facets).some(f => f.name === name)) { error.value = 'Choose a unique name.'; return; }
  const key = crypto.randomUUID();
  const choices = type.value === 'State' ? [false, true] : parseChoices(newDomain.value);
  const f: Facet = { name, choices, ...(type.value !== 'State' && newDimension.value ? { dimension: true } : {}) };
  if (type.value === 'Computed') f.compute = { branches: [], else: choices[0] };
  else { f.initial = choices[0]; f.state = type.value === 'State'; }
  edit(d => d.facets[key] = f);
  jump(key); newName.value = '';
}
function trial(key: string, value?: Value) {
  const call = copy(inputs.value);
  const values = api.value.facets[key].state ? (call.state ??= {}) : (call.props ??= {});
  if (value === undefined) delete values[key];
  else values[key] = value;
  emit('trial', call);
}
function saveDefault(key: string, value: Assignment) {
  const f = api.value.facets[key];
  edit((d, p) => {
    if (f.target) changeSource(p, props.id, f.target, { op: 'set', value });
    else d.facets[key].initial = value;
  });
  trial(key);
}
function toggleWhen() {
  editPart(p => {
    if (p.when) delete p.when;
    else {
      const id = Object.keys(domains.value).find(k => !k.startsWith(p.id + '.'));
      if (!id) throw Error('Add an input or state first.');
      p.when = { equals: [id, domains.value[id].choices[0]] };
    }
  });
}
function deleteRoot() {
  edit((d,p) => {
    const id = selected.value;
    d.parts = d.parts.filter(row => row.id !== id);
    for (const bag of [p.overrides[d.id] ?? {}, d.bindings, d.variantOverrides ?? {}, d.locks]) {
      for (const key of Object.keys(bag)) if (key.startsWith(id + '.')) delete bag[key];
    }
    for (const [event, e] of Object.entries(d.events)) if (e.part === id) delete d.events[event];
    if (d.host?.input === id) delete d.host;
    jump(d.parts[0].id);
  });
}
const first = (p: string) => def.value.slots.find(s => [...s.content ?? [], ...s.fallback].includes(p));
function setEvent(value: string) {
  edit(d => {
    for (const [key, e] of Object.entries(d.events)) if (e.part === selected.value) delete d.events[key];
    if (value) {
      if (!validId(value) || d.events[value]) throw Error('Choose a unique event name.');
      d.events[value] = { part: selected.value, on: 'click' };
    }
  });
}
function removeFacet() {
  edit(d => {
    for (const [target, rule] of Object.entries(d.variantOverrides ?? {}))
      if (rule.source === selected.value) delete d.variantOverrides![target];
    delete d.facets[selected.value];
  });
  trial(selected.value);
  jump(def.value.parts[0].id);
}
function renameFacet(name: string) {
  if (!validId(name)) { error.value = 'Invalid public name'; return; }
  edit(d => d.facets[selected.value].name = name);
}
</script>
<template>
  <div ref="editor" class="contract-editor">
    <details open>
      <summary>Preview · this instance</summary>
      <div v-for="group in groups" :key="group.label" class="api-group" role="group" :aria-label="group.label">
        <strong>{{ group.label }}</strong>
        <div v-for="[key, f] in group.rows" :key="key" class="line">
          <span v-if="f.automatic" :title="f.description || f.target">{{ f.name }}</span>
          <button v-else @click="jump(key)">{{ f.label || f.name }}</button>
          <button v-if="f.compute" @click="jump(key)">Computed · {{ tree.values[key] }} →</button>
          <template v-else>
            <PreviewValue :facet="f" :label="'Preview ' + f.name" :value="(f.state ? inputs.state : inputs.props)?.[key]"
              :current="tree.values[key]" @change="trial(key, $event)" />
            <button v-if="canSave(f) && inputs.props?.[key] !== undefined" title="Save as ProductDS default"
              @click="saveDefault(key, inputs.props[key])">Save</button>
          </template>
        </div>
      </div>
      <details v-if="managed.length" class="api-group">
        <summary>Managed props · {{ managed.length }}</summary>
        <div v-for="row in managed" :key="row.id" class="line">
          <span :title="row.meta?.type">{{ row.name }}</span>
          <small>{{ row.reason }} · {{ tree.values[row.target] ?? row.meta?.default ?? row.meta?.type }}</small>
        </div>
      </details>
      <details v-if="hidden.length" class="api-group">
        <summary>Private · {{ hidden.length }}</summary>
        <div v-for="[id, f] in hidden" :key="id" class="line">
          <span v-if="f.automatic">{{ f.name }}</span>
          <button v-else @click="jump(id)">{{ f.name }}</button>
          <small>{{ tree.values[id] ?? f.hint ?? 'Default' }}</small>
        </div>
      </details>
      <small v-if="output" role="status">Event · {{ output }}</small>
      <button @click="emit('trial',{})">Reset preview</button>
    </details>
    <div v-for="(i,n) in tree.issues" :key="n" role="alert">
      {{ diagnostic(i) }}
      <div v-if="i.code === 'policy'" class="line wrap">
        <button @click="jump('slot.' + i.address.split('/').at(-2))">Replace</button>
        <button @click="jump(i.address.split('/').at(-1)!)">Edit Show when</button>
        <button @click="emit('trial', {})">Restore defaults</button>
      </div>
    </div>
    <div class="line wrap">
      <label>Validation<select :value="product.validation ?? 'extended'" @change="e => edit((_,p) => p.validation = raw(e) as Product['validation'])">
        <option value="strict">Strict</option><option value="extended">Extended</option>
      </select></label>
      <small>Overrides · {{ overrideKeys.length }}</small>
      <button :aria-pressed="!!def.pattern" @click="edit(d => d.pattern = !d.pattern)">{{ def.pattern ? 'Remove from patterns' : 'Save as pattern' }}</button>
    </div>
    <small v-if="overrideKeys.length" :role="product.validation === 'strict' ? 'alert' : 'status'">
      {{ product.validation === 'strict' ? 'Strict export blocked' : 'Local exceptions' }} · {{ overrideKeys.join(', ') }}
    </small>
    <label>Definition · all instances<input :value="def.name" @change="e => edit(d => d.name = raw(e))" /></label>
    <div class="line wrap">
      <button @click="addition = 'part'">+ Part</button>
      <button @click="addition = 'facet'">Add facet</button>
    </div>
    <div v-if="addition === 'part'" class="line">
      <select aria-label="New part" v-model="chosen">
        <option disabled value="">Choose…</option>
        <optgroup label="ProductDS"><option v-for="d in nested" :key="d.id" :value="d.id">{{ d.name }}</option></optgroup>
        <optgroup label="UIKit"><option v-for="[id, entry] in catalog" :key="id" :value="id">{{ entry.name }}</option></optgroup>
      </select>
      <button :disabled="!chosen" @click="addPart">Add part</button>
    </div>
    <div v-if="addition === 'facet'" class="box">
      <select v-model="type" aria-label="Facet kind"><option>Computed</option><option>Public</option><option>State</option></select>
      <input v-model="newName" aria-label="New facet name" placeholder="Name" />
      <template v-if="type !== 'State'">
        <select aria-label="Copy domain" @change="newDomain = domains[raw($event)].choices.join(','); newDimension = !!domains[raw($event)].dimension">
          <option disabled selected>Copy domain…</option><option v-for="(_, key) in domains" :key="key" :value="key">{{ key }}</option>
        </select>
        <label><input v-model="newDimension" type="checkbox" /> Accept dimensions and size tokens</label>
        <label>Values · comma separated<input v-model="newDomain" /></label>
      </template>
      <button @click="addFacet">Create facet</button>
    </div>
    <p v-if="error" role="alert">{{ error }}</p>
    <nav aria-label="Composition tree" class="stack">
      <template v-for="{ part: row, depth } in treeRows(def)" :key="row.id">
        <button draggable="true" @dragstart="$event.dataTransfer?.setData('application/x-alma-part',row.id)"
          @dragover.prevent @drop.stop.prevent="dropPart($event,row.id)" :style="{paddingInlineStart: (8 + depth * 8) + 'px'}"
          :aria-pressed="selected === row.id" :class="{ nested: !!first(row.id) }" @click="jump(row.id)">
          {{ first(row.id) ? '↳ ' : '' }}{{ row.name }} · {{ context.catalog[row.component]?.name ?? layer.definitions[row.component]?.name }}
          <small v-if="itemId&&store.config.themes.default?.scopes?.instances[itemId]?.[id+'/'+row.id]" title="Theme scope">◆</small>
          <small>{{ tree.active[row.id] ? '' : 'absent' }}</small>
        </button>
        <button class="nested" v-for="s in def.slots.filter(s => s.owner === row.id)" :key="s.id"
          :aria-pressed="selected === 'slot.' + s.id" @click="jump('slot.' + s.id)">◇ {{ s.name ?? s.outlet }} · Slot</button>
      </template>
    </nav>
    <ThemeScopeRows v-if="itemId && current?.component==='container'" :tree="tree" :item-id="itemId" :path="id+'/'+current.id" @open="openTheme?.($event)"/>
    <SlotEditor ref="slotEditor" v-if="slot" :key="slot.id" :product="product" :context="context" :sources="domains" :def="def" :tree="tree" :slot="slot" :call="call"
      @jump="jump" @product="emit('product',$event)" @trial="emit('trial',$event)" />
    <section v-else-if="facet" :key="selected">
      <strong>{{ facet.name }} · {{ facet.compute ? 'Computed' : facet.interactionPart ? 'Self state' : facet.state ? 'State' : facet.private ? 'Private' : facet.target ? 'Exposed' : 'Public' }}</strong>
      <small>Rename or removal affects callers and {{ impact.join(', ') || 'no internal references' }}</small>
      <label>API name<input :value="facet.name" @change="renameFacet(raw($event))" /></label>
      <label>UI label<input :value="facet.label" @change="e => edit(d => d.facets[selected].label = raw(e))" /></label>
      <small>{{ facet.description }} · {{ facet.choices.join(' | ') }}</small>
      <template v-if="facet.target">
        <button @click="jump(facet.target)">← {{ facet.target }}</button>
        <div class="line wrap"><button v-for="v in domains[facet.target]?.choices" :key="String(v)" :aria-pressed="facet.choices.includes(v)"
          @click="edit(d => { const f = d.facets[selected]; f.choices = f.choices.includes(v) ? f.choices.filter(x => x !== v) : [...f.choices,v] })">{{ v }}</button></div>
      </template>
      <RuleEditor v-if="facet.compute" :product="product" :context="context" :def="def" :facet-id="selected" :tree="tree" :sources="domains"
        @edit="v => edit(d => d.facets[selected].compute = v)" @trial="emit('trial',{ ...call, ...$event })" @jump="jump" />
      <ValueSelect v-else-if="!facet.target" label="Default" :tokens="context.dimensions" :axis="facet" :model-value="facet.initial" @change="v => edit(d => d.facets[selected].initial = v as Assignment)" />
      <button @click="removeFacet">{{ facet.target ? 'Remove Expose' : 'Remove facet' }}</button>
    </section>
    <section v-else-if="current" :key="current.id">
      <small>{{ current.name }} · Overrides {{ partOverrideCount }}</small>
      <div class="line"><input aria-label="Part name" :value="current.name" @change="e => editPart(p => p.name = raw(e))" />
        <button aria-label="Move part up" :disabled="current === def.parts[0]" @click="move(-1)">↑</button>
        <button aria-label="Move part down" :disabled="current === def.parts.at(-1)" @click="move(1)">↓</button>
      </div>
      <div class="line wrap">
        <button v-for="kind in layouts" :key="kind" @click="restructure(d => wrap(d,selected,kind))">Wrap in {{ kind }}</button>
        <button v-if="layouts.some(kind => kind === current?.component)" @click="restructure(d => unwrap(d,selected))">Unwrap</button>
        <button @click="restructure((d,p,ids) => duplicatePart(d,selected,p,ids))">Duplicate part</button>
        <button @click="restructure((d,p) => extractPart(d,selected,p))">Convert to component</button>
      </div>
      <details v-if="current.component === 'container'">
        <summary>Shared preset</summary>
        <label>Preset ID<input v-model="presetName" /></label>
        <label>Extends<select v-model="presetBase"><option v-for="(_,key) in presets" :key="key">{{ key }}</option></select></label>
        <label>Inset<select v-model="presetInset"><option v-for="(path,key) in spacing" :value="key" :key="key">{{ key }} · {{ path }}</option></select></label>
        <button @click="savePreset">Save and apply preset</button>
      </details>
      <label>Replace component<select :value="current.component" @change="replacePart(raw($event))">
        <option v-for="[key, entry] in catalog" :key="key" :value="key">{{ entry.name }}</option>
        <option v-for="d in nested" :key="d.id" :value="d.id">{{ d.name }}</option>
      </select></label>
      <ImageEditor v-if="current.component === 'image'" :image="current.image" @edit="image => editPart(p => p.image = image)" />
      <label v-else-if="current.component !== 'icon'">Accessible label<input :value="current.label" @change="e => editPart(p => p.label = raw(e))" /></label>
      <select v-if="current.glyph" aria-label="Glyph" :value="current.glyph" @change="e => editPart(p => p.glyph = raw(e))">
        <option v-for="g in glyphs" :key="g">{{ g }}</option>
      </select>
      <details v-if="current.component === 'input'"><summary>Input semantics</summary>
        <label><input type="checkbox" :checked="current.search" @change="editPart(p => p.search = !p.search)" /> Search</label>
        <label>Nonempty state<select :value="def.host?.hasValue" @change="e => edit(d => d.host = { input: selected, hasValue: raw(e), description: 'Own the value and update nonempty state.' })">
          <option disabled value="">Choose…</option><option v-for="(f,key) in def.facets" :key="key" :disabled="!f.state" :value="key">{{ f.name }}</option>
        </select></label>
      </details>
      <label v-if="['iconButton','button'].includes(current.component)">Emit on click<input :value="Object.keys(def.events).find(k => def.events[k].part === selected)" @change="setEvent(raw($event))" /></label>
      <details>
        <summary>Show when · {{ current.when ? describe(current.when) : 'always' }}</summary>
        <button @click="toggleWhen">{{ current.when ? 'Always present' : 'Add condition' }}</button>
        <ConditionEditor v-if="current.when" :sources="domains" :condition="current.when" @change="v => editPart(p => p.when = v)" />
      </details>
      <div v-if="outlets.length" class="line">
        <select aria-label="Insertion point" v-model="outlet"><option disabled value="">Insertion point…</option><option v-for="key in outlets" :key="key">{{ key }}</option></select>
        <button :disabled="!outlet" @click="addSlot">Add slot</button>
      </div>
      <div class="line"><strong>Facets</strong><button @click="edit((_, p) => resetGroup(p, id, selected))">Reset group · {{ skipped }} protected</button></div>
      <FacetRow v-for="(axis,key) in editableAxes" :key="key" :target="current.id + '.' + key" :axis="axis" :product="product" :def="def"
        :context="context" :sources="domains" :tree="tree" @product="emit('product',$event)" @jump="jump" />
      <button v-if="!first(selected) && def.parts.length > 1 && !def.slots.some(s => s.owner === selected)" @click="deleteRoot">Remove part</button>
    </section>
  </div>
</template>
<style lang="scss">
.contract-editor {
  padding: 14px;
  overflow-wrap: anywhere;
  &, section, details[open] > .stack, .box, .stack, .predicate { display: grid; grid-template-columns: minmax(0,1fr); gap: 8px; }
  .line { display: flex; align-items: center; gap: 5px; margin: 3px 0; }
  .api-group { margin: 10px 0; }
  .api-group > strong { display: block; font-size: 12px; margin-bottom: 6px; }
  .api-group .line > :first-child { width: 40%; text-align: left; font-size: 12px; }
  .api-group .line > small { flex: 1; }
  .wrap { flex-wrap: wrap; }
  .line > :is(select, input, strong) { flex: 1; }
  .line > * { min-width: 0; }
  .box, details { padding: 9px; border: 1px solid var(--workspace-border); border-radius: 8px; }
  .box details { padding: 5px; }
  .nested { margin-left: 15px; }
  .predicate, .route { border-left: 2px solid var(--workspace-border); padding-left: 8px; }
  .route { list-style: none; margin: 0; }
  .route li { padding: 6px; }
  section { scroll-margin-top: 12px; }
  button, input, select { border: 1px solid var(--workspace-border); padding: 5px 7px; font: inherit; font-size: 12px; color: inherit; background: var(--workspace-bg); border-radius: 6px; max-width: 100%; }
  select, input:not([type=checkbox]) { width: 100%; box-sizing: border-box; }
  button, summary { cursor: pointer; }
  button:hover, button:focus-visible { background: var(--workspace-hover); }
  button:disabled { cursor: default; opacity: .5; }
  button[aria-pressed=true], .chosen { background: var(--workspace-control); font-weight: 600; box-shadow: inset 3px 0 currentColor; }
  nav button, .results label { text-align: left; }
  .source, small { color: var(--workspace-muted); font-size: 11px; }
  .results, .scroll { max-height: 235px; overflow: auto; }
  .results label { display: block; }
  table { font-size: 11px; text-align: left; }
  [role=alert] { border-left: 3px solid #cd6430; padding: 6px; }
}
</style>
