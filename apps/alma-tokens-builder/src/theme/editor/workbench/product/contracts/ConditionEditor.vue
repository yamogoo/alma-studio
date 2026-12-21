<script setup lang="ts">
import { computed } from 'vue';
import type { Axis, Condition, Value } from './model';
import ValueSelect from './ValueSelect.vue';
const props = defineProps<{ condition: Condition; sources: Record<string, Axis> }>();
const emit = defineEmits<{ change: [next: Condition] }>();
const op = computed(() => Object.keys(props.condition)[0]);
const group = computed(() => 'all' in props.condition ? props.condition.all : 'any' in props.condition ? props.condition.any : []);
const leaf = computed(() => 'in' in props.condition ? props.condition.in : 'equals' in props.condition ?
  [props.condition.equals[0], [props.condition.equals[1]]] as [string, Value[]] : undefined);
function initial(key = Object.keys(props.sources)[0]): Condition {
  if (op.value === 'in') return { in: [key, [props.sources[key].choices[0]]] };
  return { equals: [key, props.sources[key]?.choices[0]] };
}
const select = (event: Event) => (event.target as HTMLSelectElement).value;
function operator(next: string) {
  const c = props.condition;
  const first = 'not' in c ? c.not : group.value[0] ?? c;
  if (next === 'not') emit('change', { not: c });
  else if (next === 'all' || next === 'any') {
    const list = group.value.length ? group.value : [c];
    emit('change', next === 'all' ? { all: list } : { any: list });
  } else if (next === 'equals') emit('change', 'in' in first ? { equals: [first.in[0], first.in[1][0]] } : first);
  else if ('equals' in first) emit('change', { in: [first.equals[0], [first.equals[1]]] });
  else emit('change', first);
}
function update(index: number, value?: Condition) {
  const next = [...group.value];
  if (value) next[index] = value;
  else next.splice(index, 1);
  emit('change', op.value === 'all' ? { all: next } : { any: next });
}
function toggle(key: string, selected: Value[], v: Value) {
  emit('change', { in: [key, selected.includes(v) ? selected.filter(x => x !== v) : [...selected, v]] });
}
</script>
<template>
  <div class="predicate">
    <div class="line">
      <select aria-label="Condition operator" :value="op" @change="operator(select($event))">
        <option v-for="name in ['equals','in','all','any','not']" :key="name">{{ name }}</option>
      </select>
      <select v-if="leaf" aria-label="If source" :value="leaf[0]" @change="emit('change', initial(select($event)))">
        <option v-for="(source, key) in sources" :key="key" :value="key">{{ source.display ?? key }}</option>
      </select>
    </div>
    <template v-if="leaf && sources[leaf[0]]">
      <ValueSelect v-if="op === 'equals'" :axis="sources[leaf[0]]" :model-value="leaf[1][0]" label="Equals value"
        @change="emit('change', { equals: [leaf![0], $event as Value] })" />
      <div v-else class="line wrap"><button v-for="v in sources[leaf[0]].choices" :key="String(v)" :aria-pressed="leaf[1].includes(v)"
        @click="toggle(leaf[0], leaf[1], v)">{{ v }}</button></div>
    </template>
    <template v-if="'not' in condition">
      <ConditionEditor :condition="condition.not" :sources="sources" @change="emit('change', { not: $event })" />
      <button @click="emit('change', condition.not)">Remove NOT</button>
    </template>
    <template v-for="(row, i) in group" :key="i">
      <ConditionEditor :condition="row" :sources="sources" @change="update(i, $event)" />
      <button v-if="group.length > 1" @click="update(i)">Remove check</button>
    </template>
    <button v-if="group.length" @click="update(group.length, initial())">+ Check</button>
  </div>
</template>
