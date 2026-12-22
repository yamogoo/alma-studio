<script setup lang="ts">
import { computed, ref } from 'vue';
import { Button, Select, Input } from '@alma-tokens/ds-vue';
import { adaptiveSelect, inputs, validatePresentation, type Environment, type Pilot, type ProductRules, type Responsive } from '@alma-tokens/core-tokens/product';
import { webProduct } from '@alma-tokens/tokens/product';
import { copy, type Product } from './model';
import DependencyInspector from '../../../components/token-editor/DependencyInspector.vue';
import ConditionEditor from './ConditionEditor.vue';
import { describe } from './rules';

const props = defineProps<{ product: Product; rules: ProductRules; env: Environment; name: Pilot }>();
const emit = defineEmits<{ product: [product: Product]; preview: [env: Environment] }>();
const responsive = computed(() => props.product.responsive);
const templateRows = computed(() => {
  const doc = responsive.value;
  const rows = [];
  const seen = new Set<string>();
  let owner = doc?.select.extends;
  while (doc && owner && !seen.has(owner) && Object.hasOwn(doc.templates, owner)) {
    seen.add(owner);
    const template = doc.templates[owner];
    rows.push(...template.rules.map((branch, index) => ({ owner: owner!, branch, index })));
    owner = template.extends;
  }
  return rows;
});
const conflict = computed(() => {
  try { if (responsive.value) validatePresentation(responsive.value); }
  catch (error) { return String(error); }
});
const sources = Object.fromEntries(inputs.map(k => [k, { choices: [true,false] }]));
const chosen = ref('css');
const options = [{label:'CSS',value:'css'},{label:'JSON',value:'json'},{label:'SCSS',value:'scss'}];
const source = ref('');
const comparison = ref<Environment>();

function preview(change: Partial<Environment>) { emit('preview', { ...props.env, ...change }); }
function edit(update: (r: Responsive) => void) {
  const next = copy(props.product);
  update(next.responsive ??= adaptiveSelect());
  emit('product',next);
}
function connect() {
  const next = copy(props.product);
  if (next.responsive) delete next.responsive;
  else next.responsive = adaptiveSelect();
  emit('product',next);
}
function inspect(env: Environment) {
  try { return { web: webProduct(props.rules, env, true) }; }
  catch (e) { return { error: String(e) }; }
}
const current = computed(() => inspect(props.env));
const part = computed(() => current.value.web?.result.components[props.name]);
const overlay = computed(() => current.value.web?.result.components.Select.overlay);
const diffs = computed(() => {
  function rows(env: Environment) {
    const { web, error } = inspect(env);
    if (!web) return { error };
    const c = web.result.components[props.name];
    return { ...Object.fromEntries(Object.entries(c.properties).map(([key, p]) => [key, p.value + ' px'])),
      slots: c.slots.join(', '), ...('overlay' in c ? { rule: c.overlay?.rule, view: c.presentation, fallback: c.overlay?.reason } :
        'minimum' in c ? { minimum: c.minimum } : { height: c.height }) };
  }
  if (!comparison.value) return [];
  const before: Record<string, unknown> = rows(comparison.value);
  return Object.entries(rows(props.env)).filter(([k,v]) => before[k] !== v).map(([k,v]) => k + ' · ' + before[k] + ' → ' + v);
});
const value = (event: Event) => (event.target as HTMLSelectElement).value;
function override(id: string, cell: string) {
  edit(r => {
    if (cell) r.select.overrides[id] = cell as 'Sheet'|'Popover'|'self';
    else delete r.select.overrides[id];
  });
}
</script>
<template>
  <details class="product-inspect">
    <summary>Runtime · {{ name }}.md · {{ env.profile ?? rules.profile }}</summary>
    <section>
      <strong>Preview only · {{ env.platform }} / {{ env.density }} / {{ env.appearance }}</strong>
      <label>Foundation
        <select aria-label="Preview foundation" :value="env.profile ?? ''" @change="preview({profile: value($event) as Environment['profile'] || undefined})">
          <option value="">Project · {{ rules.profile }}</option><option v-for="(_,id) in rules.profiles" :key="id">{{ id }}</option>
        </select>
      </label>
      <label>Container px <input type="number" min="1" :value="env.container" @change="preview({ container: Math.max(1,Number(value($event))) })" /></label>
      <label>Text scale
        <select :value="env.textScale ?? 1" @change="preview({ textScale: Number(value($event)) })">
          <option value="1">100%</option><option value="2">200%</option>
        </select>
      </label>
      <div class="inputs">
        <label v-for="key in (['touch','pointer','hover','keyboard'] as const)" :key="key"><input type="checkbox" :checked="env[key]" @change="preview({[key]: !env[key]})"/>{{ key }}</label>
        <label><input type="checkbox" :checked="env.supported?.includes('Sheet')" @change="preview({supported: env.supported?.includes('Sheet') ? ['Popover'] : ['Popover','Sheet']})"/>Sheet support</label>
      </div>
      <div v-if="current.web" v-bind="current.web.scope" class="sample">
        <Select v-if="name==='Select'" v-model="chosen" v-bind="current.web.select" label="Preview format" :items="options" />
        <Button v-else-if="name==='Button'" v-bind="current.web.button">Save</Button>
        <Input v-else v-bind="current.web.input" aria-label="Example input" default-value="Sample" />
      </div>
      <DependencyInspector v-if="source" :path="source" :mode="env.density ?? rules.density" @close="source=''" @navigate="source=$event" />
      <template v-if="name==='Select'">
        <output>{{ current.web?.result.components.Select.presentation }} · {{ overlay?.source ?? 'Select' }}</output>
        <small v-if="overlay">{{ overlay.rule }} · {{ overlay.width }} {{ overlay.facts.narrow ? '&lt;' : '≥' }} {{ overlay.threshold }} px · {{ overlay.reason ?? overlay.cell }}</small>
      </template>
      <small v-if="part && 'minimum' in part">Target · {{ part.minimumSource }} · {{ part.minimum }} px · reserve {{ part.layoutHeight }} px</small>
      <small v-if="part && 'height' in part">Input · {{ part.height }} px · {{ part.reason }}</small>
      <small v-for="reason in overlay?.overridden" v-if="name==='Select'" :key="reason">{{ reason }}</small>
      <Button size="sm" treatment="subtle" intent="action" @click="comparison=copy(env)">Compare from here</Button>
      <template v-if="comparison">
        <small>From {{ comparison.profile ?? rules.profile }} · {{ comparison.container }} px · touch {{ comparison.touch }}</small>
        <small v-for="line in diffs" :key="line">{{ line }}</small>
        <small v-if="!diffs.length">No change · {{ overlay?.source ?? rules.profileSource }}</small>
      </template>
      <details v-for="(p,key) of part?.properties" :key="key">
        <summary>{{ key }} · {{ p.value }} px · {{ p.chain?.at(-1) }}</summary>
        <button class="chain" @click="source=p.token.replace(/\/(font-size|line-height)$/, '')">{{ p.chain?.join(' → ') }}</button>
        <small>Source · {{ p.source }} · {{ current.web?.result.context.profileSource }} · {{ env.density }} · {{ p.raw }} px → {{ p.value }} px</small>
        <small v-for="ref in p.overridden" :key="ref">Overridden · {{ ref }}</small>
      </details>
      <template v-if="name==='Select'">
        <Button size="sm" treatment="subtle" intent="action" @click="connect">{{ responsive ? 'Disconnect rule' : 'Connect adaptive list' }}</Button>
        <details v-if="responsive" open>
          <summary><strong>Edit rule · Select.overlay</strong></summary>
          <label>Inherit from
            <select aria-label="Overlay template" :value="responsive.select.extends" @change="edit(r=>r.select.extends=value($event))">
              <option v-for="(_,id) in responsive.templates" :key="id">{{ id }}</option>
            </select>
          </label>
          <label>Breakpoint
            <select aria-label="List breakpoint" :value="responsive.select.breakpoint" @change="edit(r => r.select.breakpoint=value($event))">
              <option v-for="id in ['sm','md','lg','xl']" :key="id">breakpoint/{{ id }}</option>
            </select>
          </label>
          <label class="allow"><input type="checkbox" :checked="responsive.select.slot.accept.some(p=>p.component==='sheet')"
            @change="edit(r=>r.select.slot.accept=r.select.slot.accept.some(p=>p.component==='sheet') ? r.select.slot.accept.filter(p=>p.component!=='sheet') : adaptiveSelect().select.slot.accept)" />Allow Sheet · bottom</label>
          <small>Fallback · {{ responsive.select.fallback ?? 'none' }}</small>
          <div class="branch" v-for="{branch,index,owner} in templateRows" :key="branch.id">
            <strong>{{ owner }} / {{ branch.id }}</strong>
            <small v-if="conflict?.includes(branch.id)" role="alert">{{ conflict }}</small>
            <small>{{ describe(branch.if) }}</small>
            <label>Priority <input type="number" :value="branch.priority" @change="edit(r=>r.templates[owner].rules[index].priority=Number(value($event)))" /></label>
            <ConditionEditor :condition="branch.if" :sources="sources" @change="condition=>edit(r=>r.templates[owner].rules[index].if=condition)" />
            <label>Template
              <select aria-label="Template presentation" :value="branch.then" @change="edit(r=>r.templates[owner].rules[index].then=value($event) as 'Sheet'|'Popover')">
                <option>Sheet</option><option>Popover</option>
              </select>
            </label>
            <label>Local
              <select aria-label="Local presentation" :disabled="!!branch.lock" :value="responsive.select.overrides[branch.id] ?? ''" @change="override(branch.id,value($event))">
                <option value="">Inherit</option><option>self</option><option>Sheet</option><option>Popover</option>
              </select>
            </label>
            <small v-if="branch.lock">Locked by {{ branch.lock }}</small>
            <Button size="sm" treatment="subtle" intent="action" :disabled="!!branch.lock || !responsive.select.overrides[branch.id]" @click="override(branch.id,'')">Reset branch</Button>
          </div>
        </details>
      </template>
      <small v-if="current.error || conflict" role="alert">{{ conflict || current.error }}</small>
    </section>
  </details>
</template>
<style scoped>
.product-inspect { overflow-wrap:anywhere; font-size:12px; line-height:16px; border-bottom:1px solid var(--workspace-border); }
.product-inspect section, .product-inspect details[open], .branch { display:grid; gap:7px; min-width:0; }
.product-inspect section { padding:6px 14px 14px; }
.product-inspect summary { cursor:pointer; padding-block:4px; }
.product-inspect > summary { padding:10px 14px; font-weight:600; }
summary:hover { background:var(--workspace-hover); }
.branch { border-top:1px solid var(--workspace-border); padding-top:8px; }
label, .inputs { display:flex; align-items:center; gap:4px; flex-wrap:wrap; }
label { justify-content:space-between; }
.allow { justify-content:flex-start; }
.inputs { column-gap:10px; }
input[type=checkbox] { accent-color:var(--focus); margin:0; }
input[type=number], .product-inspect :deep(select), .product-inspect :deep(.predicate button), .chain {
  max-width:100%; min-width:0; min-height:25px; border-radius:6px; font:inherit;
  border:1px solid var(--workspace-border); background:var(--workspace-control); color:inherit; padding:3px 6px;
}
input[type=number] { width:72px; }
.sample { min-width:0; padding:10px 6px; border-block:1px solid var(--workspace-border); }
.chain { text-align:left; overflow-wrap:anywhere; white-space:normal; }
small { display:block; font-size:11px; color:var(--workspace-muted); }
[role=alert] { color:var(--app-color-text-danger); }
.product-inspect :deep(.line), .product-inspect :deep(.predicate) { display:flex; flex-wrap:wrap; gap:4px; min-width:0; }
.product-inspect :deep(.predicate .predicate) { border-inline-start:2px solid var(--workspace-border); padding-inline-start:6px; }
.product-inspect :deep(.predicate button[aria-pressed=true]) { color:var(--focus); border-color:currentColor; }
</style>
