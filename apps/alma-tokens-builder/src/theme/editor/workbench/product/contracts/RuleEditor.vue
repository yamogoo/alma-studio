<script setup lang="ts">
import { computed } from 'vue';
import { copy, type Axis, type Call, type Context, type Definition, type Formula, type Instance, type Product } from './model';
import { dependencies, describe, operands } from './rules';
import { decisions } from './document';
import ConditionEditor from './ConditionEditor.vue';
import ValueSelect from './ValueSelect.vue';
const props = defineProps<{ product: Product; context: Context; def: Definition; facetId: string; tree: Instance; sources: Record<string, Axis> }>();
const emit = defineEmits<{ edit: [formula: Formula]; trial: [input: Call]; jump: [key: string] }>();
const facet = computed(() => props.def.facets[props.facetId]);
const rule = computed(() => facet.value.compute!);
const inputs = computed(() => Object.fromEntries(Object.entries(props.sources).filter(([id]) => id !== props.facetId)));
const table = computed(() => decisions(props.product, props.context, props.def, props.facetId));
const current = computed(() => props.tree.traces[props.facetId]);
const routeEnd = computed(() => rule.value.branches.findIndex(b => b.id === current.value?.branch));
const consumers = computed(() => dependencies(props.def, props.facetId));
function change(fn: (draft: Formula) => void) {
  const draft = copy(rule.value);
  fn(draft);
  emit('edit', draft);
}
function move(i: number, step: number) {
  change(d => d.branches.splice(i + step, 0, d.branches.splice(i, 1)[0]));
}
function add() {
  const key = Object.keys(inputs.value)[0];
  change(d => d.branches.push({ id: crypto.randomUUID(), if: { equals: [key, inputs.value[key].choices[0]] }, then: d.else }));
}
</script>
<template>
  <section aria-label="Compute facet">
    <strong>{{ facet.name }} = {{ current?.value }}</strong>
    <ol class="route" aria-label="Decision path">
      <li v-for="(b, i) in rule.branches" :key="b.id" :class="{ chosen: current?.branch === b.id }">
        <button v-for="[id] of operands(b.if)" :key="id" @click="emit('jump', id)">{{ sources[id]?.display ?? id }} · {{ tree.values[id] }}</button>
        <div>{{ describe(b.if) }} → Yes → {{ b.then }}</div>
        <small :class="{ chosen: routeEnd < 0 || i < routeEnd }">No ↓</small>
      </li>
      <li :class="{ chosen: current?.branch === 'else' }">Else → {{ rule.else }}</li>
    </ol>
    <div class="line wrap">→ <button v-for="id in consumers" :key="id" :aria-pressed="tree.active[id]" @click="emit('jump', id)">{{ def.parts.find(p => p.id === id)?.name ?? sources[id]?.display ?? id }}</button></div>
    <div v-for="(branch, i) in rule.branches" :key="branch.id" class="box">
      <div class="line"><strong>{{ i ? 'Else if' : 'If' }}</strong>
        <button aria-label="Move branch up" :disabled="!i" @click="move(i,-1)">↑</button>
        <button aria-label="Move branch down" :disabled="i === rule.branches.length - 1" @click="move(i,1)">↓</button>
        <button @click="change(d => d.branches.splice(i, 1))">Remove</button>
      </div>
      <small v-if="table.unreachable.includes(branch.id)">Unreachable · check duplicates, priority or contradictions.</small>
      <ConditionEditor :condition="branch.if" :sources="inputs" @change="v => change(d => d.branches[i].if = v)" />
      <label>Then<ValueSelect :axis="facet" :sources="inputs" :tokens="context.dimensions" :model-value="branch.then" label="Then"
        @change="v => change(d => d.branches[i].then = v!)" /></label>
    </div>
    <button :disabled="!Object.keys(inputs).length" @click="add">+ Else if</button>
    <label>Else<ValueSelect :axis="facet" :sources="inputs" :tokens="context.dimensions" :model-value="rule.else" label="Else"
      @change="v => change(d => d.else = v!)" /></label>
    <strong>Decision table · {{ table.complete ? 'all combinations' : 'examples only' }}</strong>
    <div class="scroll"><table>
      <thead><tr><th v-for="(_, id) in table.rows[0]?.args" :key="id">{{ id }}</th><th>Apply</th></tr></thead>
      <tbody><tr v-for="(row, i) in table.rows" :key="i" :class="{ chosen: Object.entries(row.args).every(([k,v]) => tree.values[k] === v) }">
        <td v-for="(value, key) in row.args" :key="key">{{ value }}</td>
        <td><button @click="emit('trial', { props: row.props, state: row.state })">{{ row.value }}</button></td>
      </tr></tbody>
    </table></div>
  </section>
</template>
