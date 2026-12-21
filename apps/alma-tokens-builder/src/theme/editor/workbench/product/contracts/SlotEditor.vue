<script setup lang="ts">
import { computed, ref } from 'vue';
import { axesFor, copy, mergeLayer, type Axis, type Call, type Context, type Definition,
  type Group, type Instance, type Item, type Policy, type Product, type Slot, type Value, type Values } from './model';
import { availableOutlets, recursive, resolve } from './resolve';
import { choices, groups, describe, summary, test } from './rules';
import { part } from './examples';
import { appendPart } from './canvas';
import ConditionEditor from './ConditionEditor.vue';
import ValueSelect from './ValueSelect.vue';
const props = defineProps<{ product: Product; context: Context; def: Definition; tree: Instance; sources: Record<string, Axis>; slot: Slot; call: Call }>();
const emit = defineEmits<{ product: [p: Product]; jump: [id: string]; trial: [call: Call] }>();
const layer = computed(() => mergeLayer(props.product));
const host = computed(() => props.def.parts.find(p => p.id === props.slot.owner));
const allowed = computed(() => availableOutlets(host.value?.component ?? '', layer.value, props.context)[props.slot.outlet] ?? []);
const query = ref('');
const pending = ref<string[]>([]);
const picker = ref(false);
const axes = (id: string) => axesFor(layer.value, props.context, id);
const label = (id: string) => props.context.catalog[id]?.name ?? layer.value.definitions[id]?.name ?? id;
const candidates = computed(() => allowed.value.filter(id =>
  !props.slot.accept.some(rule => rule.component === id) && !recursive(layer.value, props.def.id, id) &&
  !props.context.catalog[id]?.required.length &&
  [label(id), props.context.catalog[id]?.group, props.context.catalog[id] ? 'UIKit' : 'ProductDS'].join(' ').toLowerCase().includes(query.value.toLowerCase())));
const named = (id: string) => Object.entries(props.context.variants).filter(([, v]) => v.component === id);
const available = (policy: Policy) => !policy.when || test(policy.when, k => props.tree.values[k]);
const choose = (e: Event) => (e.target as HTMLInputElement).value;
const error = ref('');
const isProtected = (id: string) => Object.keys(props.def.locks).some(k => k.startsWith(id + '.'));
function edit(fn: (s: Slot, d: Definition, p: Product) => void) {
  const p = copy(props.product);
  const d = p.definitions[props.def.id] ??= copy(props.def);
  error.value = '';
  try { fn(d.slots.find(s => s.id === props.slot.id)!, d, p); }
  catch (e) { error.value = String(e); return; }
  emit('product', p);
}
function toggleWhen(index?: number) {
  edit(s => {
    const target = index === undefined ? s : s.accept[index];
    if (target.when) delete target.when;
    else {
      const id = Object.keys(props.sources)[0];
      target.when = { equals: [id, props.sources[id].choices[0]] };
    }
  });
}
function addAllowed() {
  edit(s => s.accept.push(...pending.value.map(component => ({ component, variants: 'all' as const }))));
  pending.value = [];
  picker.value = false;
}
function group(index: number, fn: (rows: Group[]) => void) {
  edit(s => {
    const policy = s.accept[index];
    if (policy.variants === 'all') policy.variants = [];
    fn(policy.variants);
  });
}
function selectValue(i: number, row: number, key: string, value: Value) {
  group(i, list => {
    const domain = list[row][key] ?? [];
    const next = domain.includes(value) ? domain.filter(v => v !== value) : [...domain, value];
    if (next.length) list[row][key] = next;
    else delete list[row][key];
  });
}
const target = ref<'content' | 'fallback' | 'preview'>('content');
defineExpose({ target });
const list = computed(() => target.value === 'preview' ? props.call.slots?.[props.slot.id]?.map(i => i.id) ?? [] : props.slot[target.value] ?? []);
const replace = ref('');
const selected = ref('');
const partial = ref<Values>({});
const policy = computed(() => props.slot.accept.find(r => r.component === selected.value));
const options = computed(() => policy.value ? choices(policy.value, props.context, layer.value, partial.value) : []);
const proposal = computed(() => options.value[0]);
function pick(id: string) {
  selected.value = id;
  partial.value = {};
}
function selectAxis(key: string, v?: Value) {
  const next = { ...partial.value };
  if (v === undefined) delete next[key];
  else next[key] = v;
  partial.value = next;
}
function possible(key: string, v: Value) {
  return policy.value && choices(policy.value, props.context, layer.value, { ...partial.value, [key]: v }).length > 0;
}
function preview(content?: Item[]) {
  const call = copy(props.call);
  const slots = call.slots ??= {};
  if (content === undefined) delete slots[props.slot.id];
  else slots[props.slot.id] = content;
  emit('trial', call);
}
function move(index: number, step?: number) {
  const reorder = <T,>(items: T[]) => {
    const [item] = items.splice(index, 1);
    if (step) items.splice(index + step, 0, item);
    return items;
  };
  const targetKey = target.value;
  if (targetKey === 'preview') preview(reorder(copy(props.call.slots![props.slot.id])));
  else edit((s, d, p) => {
    const id = s[targetKey]![index];
    reorder(s[targetKey]!);
    if (!step) removePart(d, p, id);
  });
  replace.value = '';
}
function removePart(d: Definition, p: Product, id: string) {
  if (isProtected(id)) throw Error('Unlock the protected part before replacing or removing it.');
  if (d.slots.some(s => s.owner === id)) throw Error('Remove owned slots before removing this part.');
  for (const [name,e] of Object.entries(d.events)) if (e.part === id) delete d.events[name];
  if (d.host?.input === id) delete d.host;
  d.parts = d.parts.filter(part => part.id !== id);
  for (const obj of [p.overrides[d.id] ?? {}, d.bindings, d.locks])
    for (const k of Object.keys(obj)) if (k.startsWith(id + '.')) delete obj[k];
}
const existing = computed(() => props.def.parts.filter(p => p.id !== props.slot.owner &&
  !props.def.slots.some(s => s.content?.includes(p.id) || s.fallback.includes(p.id)) &&
  props.slot.accept.some(r => r.component === p.component && available(r))));
function attach(id: string) {
  const where = target.value;
  if (where !== 'preview') edit(s => (s[where] ??= []).push(id));
}
function insert() {
  const where = target.value;
  const id = replace.value || crypto.randomUUID();
  const child = part(id, selected.value, selected.value === 'icon' ? undefined : label(selected.value));
  child.name = label(selected.value);
  const attrs = { ...proposal.value };
  const i = list.value.indexOf(id);
  error.value = '';
  if (where === 'preview') {
    const items = copy(props.call.slots?.[props.slot.id] ?? []);
    items.splice(i < 0 ? items.length : i, i < 0 ? 0 : 1, { ...child, props: attrs });
    const issues = resolve(props.product, props.context, props.def.id, {
      ...props.call, slots: { ...props.call.slots, [props.slot.id]: items },
    }).issues.filter(issue => issue.address.includes(id));
    if (issues.length) { error.value = issues.map(i => i.reason).join(', '); return; }
    preview(items);
  } else edit((s, d, p) => {
    const previous = d.parts.find(row => row.id === id);
    if (previous?.when) Object.assign(child, { when: previous.when });
    if (i >= 0) removePart(d, p, id);
    else (s[where] ??= []).push(id);
    appendPart(d, child);
    for (const [axis, v] of Object.entries(attrs)) (p.overrides[d.id] ??= {})[id + '.' + axis] = v;
  });
  replace.value = '';
}
function snapshot(id: string): Group {
  const first = [...props.slot.content ?? [], ...props.slot.fallback].find(pid => props.def.parts.find(p => p.id === pid)?.component === id);
  const trial = props.call.slots?.[props.slot.id]?.find(item => item.component === id);
  const result: Group = {};
  for (const k of Object.keys(axes(id))) {
    const v = trial?.props?.[k] ?? (first && props.tree.values[first + '.' + k]) ?? (id === selected.value ? proposal.value?.[k] : undefined);
    if (v !== undefined) result[k] = [v];
  }
  return result;
}
</script>
<template>
  <section aria-label="Slot inspector">
    <strong>Slot · {{ host?.name ?? slot.owner }} / {{ slot.outlet }}</strong>
    <label>Public slot name · blank for private<input :value="slot.name" @change="e => edit(s => s.name = choose(e) || undefined)" /></label>
    <div class="line">
      <label>Min<input type="number" min="0" :value="slot.min" @change="e => edit(s => s.min = Number(choose(e)))" /></label>
      <label>Max<input type="number" min="0" :value="slot.max" @change="e => edit(s => s.max = Number(choose(e)))" /></label>
      <small>{{ slot.min ? 'Required' : 'Optional' }}</small>
    </div>
    <button @click="toggleWhen()">{{ slot.when ? 'Remove condition' : 'Show when' }}</button>
    <ConditionEditor v-if="slot.when" :condition="slot.when" :sources="sources" @change="v => edit(s => s.when = v)" />
    <strong>Allowed components</strong>
    <details v-for="(rule, i) in slot.accept" :key="rule.component">
      <summary>{{ label(rule.component) }} · {{ rule.variants === 'all' ? 'All' : groups(rule,context).length + ' groups' }}
        <small v-if="rule.when"> · {{ describe(rule.when) }} · {{ available(rule) ? 'available' : 'unavailable' }}</small>
      </summary>
      <div class="stack">
        <div class="line"><button :aria-pressed="rule.variants === 'all'" @click="edit(s => { s.accept[i].variants = 'all'; delete s.accept[i].named })">All valid variants</button>
          <button :aria-pressed="rule.variants !== 'all'" @click="group(i, () => {})">Specific variants</button></div>
        <template v-if="rule.variants !== 'all'">
          <small v-if="!groups(rule,context).length">No variants allowed</small>
          <details v-for="(g,j) in rule.variants" :key="j">
            <summary>{{ Object.keys(g).length ? summary(g) : 'Choose axes' }}</summary>
            <div v-for="(axis,key) in axes(rule.component)" :key="key">
              <div>{{ key }} · {{ g[key]?.join(', ') ?? 'Any' }}</div>
              <div class="line wrap">
                <button v-for="v in axis.choices" :key="String(v)" :aria-pressed="g[key]?.includes(v) ?? false"
                  @click="selectValue(i,j,key,v)">{{ v }}</button>
                <button v-if="g[key]" @click="group(i, rows => delete rows[j][key])">Any</button>
              </div>
            </div>
            <button @click="group(i, rows => rows.push(copy(g)))">Duplicate group</button>
            <button @click="group(i, rows => rows.splice(j,1))">Remove group</button>
          </details>
          <button @click="group(i, rows => rows.push({}))">+ Group</button>
          <details v-if="named(rule.component).length"><summary>Named variants</summary>
            <button v-for="[id, item] in named(rule.component)" :key="id" :aria-pressed="rule.named?.includes(id) ?? false"
              @click="edit(s => s.accept[i].named = rule.named?.includes(id) ? rule.named.filter(n => n !== id) : [...rule.named ?? [],id])">
              {{ item.name }} · {{ summary(item.axes) }}</button>
          </details>
        </template>
        <details><summary>Use current variant</summary>
          <div v-for="(values, k) in snapshot(rule.component)" :key="k">{{ k }} · {{ values.join(', ') }}</div>
          <button :disabled="!Object.keys(snapshot(rule.component)).length" @click="group(i, rows => rows.push(snapshot(rule.component)))">Save group</button>
        </details>
        <button @click="toggleWhen(i)">{{ rule.when ? 'Always available' : 'Available when' }}</button>
        <ConditionEditor v-if="rule.when" :condition="rule.when" :sources="sources" @change="v => edit(s => s.accept[i].when = v)" />
        <button v-if="rule.preferred" @click="edit(s => delete s.accept[i].preferred)">Clear preference · {{ rule.preferred }}</button>
        <button @click="edit(s => s.accept.splice(i,1))">Disallow {{ label(rule.component) }}</button>
      </div>
    </details>
    <button @click="picker = !picker">Add component</button>
    <div v-if="picker" class="stack">
      <input v-model="query" type="search" placeholder="Name, category, UIKit or ProductDS" aria-label="Find allowed components" />
      <div class="results"><label v-for="id in candidates" :key="id"><input type="checkbox" v-model="pending" :value="id" />{{ label(id) }}</label></div>
      <button :disabled="!pending.length" @click="addAllowed">Allow selected · {{ pending.length }}</button>
    </div>
    <strong>Content</strong>
    <div class="line">
      <select v-model="target" aria-label="Slot content layer" @change="replace = ''">
        <option value="content">Content · {{ slot.content?.length ?? 0 }}</option>
        <option value="fallback">Fallback · {{ slot.fallback.length }}</option>
        <option v-if="slot.name" value="preview">Preview only</option>
      </select>
      <button v-if="target === 'preview'" @click="preview()">Omit</button>
      <button v-if="target === 'preview' && !slot.min" @click="preview([])">Empty</button>
      <button v-if="target === 'content' && slot.content !== undefined" @click="edit((s,d,p) => { s.content?.forEach(id => removePart(d,p,id)); delete s.content })">Use fallback</button>
    </div>
    <div v-for="(id,i) in list" :key="id" class="line wrap">
      <button :disabled="target === 'preview'" @click="emit('jump',id)">{{ def.parts.find(p => p.id === id)?.name ?? call.slots?.[slot.id]?.[i]?.component }}</button>
      <button :disabled="!i" aria-label="Move up" @click="move(i,-1)">↑</button>
      <button :disabled="i === list.length-1" aria-label="Move down" @click="move(i,1)">↓</button>
      <button :aria-pressed="replace === id" @click="replace = replace === id ? '' : id">Replace</button>
      <button :disabled="list.length <= slot.min" aria-label="Remove item" @click="move(i)">×</button>
    </div>
    <div v-if="target !== 'preview' && existing.length && list.length < slot.max" class="line wrap">
      <button v-for="p in existing" :key="p.id" @click="attach(p.id)">Move {{ p.name }} here</button>
    </div>
    <select aria-label="Insert component" :value="selected" @change="pick(choose($event))">
      <option value="">Choose a component…</option>
      <option v-for="r in slot.accept" :key="r.component" :value="r.component" :disabled="!available(r) || !choices(r,context,layer).length">
        {{ label(r.component) }} {{ available(r) ? '' : '· condition false' }}
      </option>
    </select>
    <template v-if="policy && available(policy)">
      <div class="line wrap">
        <button v-for="(g,i) in groups(policy, context)" :key="i" @click="partial = choices({ ...policy, variants: [g], named: [] }, context, layer)[0] ?? {}">{{ summary(g) }}</button>
        <button @click="partial = {}">Clear choices</button>
      </div>
      <label v-for="(axis,key) in axes(selected)" :key="key">{{ key }}
        <ValueSelect :axis="{ choices: axis.choices.filter(v => possible(key, v)) }" :label="'Insert ' + key" :model-value="partial[key]"
          placeholder="Any" @change="selectAxis(key, $event as Value)" />
      </label>
      <small>Allowed completion · {{ proposal }}</small>
      <div class="line"><button :disabled="!proposal" @click="edit(s => s.accept.find(r => r.component === selected)!.preferred = proposal)">Prefer this variant</button>
        <button :disabled="!proposal || (!replace && list.length >= slot.max)" @click="insert">{{ replace ? 'Apply replacement' : 'Insert' }}</button></div>
    </template>
    <button v-if="!slot.content?.length && !slot.fallback.length" @click="edit((s,d) => d.slots.splice(d.slots.indexOf(s),1)); emit('jump',slot.owner)">Remove slot</button>
    <p v-if="error"  role="alert">{{ error }}</p>
  </section>
</template>
