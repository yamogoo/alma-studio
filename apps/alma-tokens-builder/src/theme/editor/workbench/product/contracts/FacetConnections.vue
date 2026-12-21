<script setup lang="ts">
import { computed, ref } from 'vue';
import { mapValue } from './binding';
import type { Binding, Value } from './model';

const props = defineProps<{
  source: string; target: string; inputs: Value[]; outputs: Value[]; binding: Binding;
  selected: Value; locked: boolean; modified: Value[];
}>();
const emit = defineEmits<{ select: [value: Value]; connect: [from: Value, to: Value] }>();
const active = computed(() => mapValue(props.binding, props.selected));
const rows = computed(() => Math.max(props.inputs.length, props.outputs.length));
const wires = computed(() => props.inputs.flatMap((value, i) => {
  const to = mapValue(props.binding, value);
  const j = to === undefined ? -1 : props.outputs.indexOf(to);
  if (j < 0) return [];
  const y = (rows.value - props.inputs.length + 1) / 2 + i;
  const end = (rows.value - props.outputs.length + 1) / 2 + j;
  const fallback = props.binding.map && !props.binding.map.some(r => r.from === value);
  return [{ i, active: props.selected === value, fallback, d: 'M0 ' + y + ' C50 ' + y + ' 50 ' + end + ' 100 ' + end }];
}).sort((a, b) => Number(a.active) - Number(b.active)));
const dragging = ref<Value>();
function start(event: DragEvent, value: Value) {
  if (!event.dataTransfer) return;
  event.dataTransfer.effectAllowed = 'link';
  event.dataTransfer.setData('text/plain', String(value));
  dragging.value = value;
  emit('select', value);
}
function drop(value: Value) {
  if (dragging.value !== undefined && !props.locked) emit('connect', dragging.value, value);
  dragging.value = undefined;
}
</script>

<template>
  <div class="graph">
    <section class="node from" aria-label="Source values">
      <header :title="source">{{ source }}</header>
      <button v-for="(value, i) in inputs" :key="i" type="button" :aria-pressed="value === selected"
        :title="String(value)" :draggable="!locked" @dragstart="start($event, value)" @dragend="dragging = undefined"
        @click="emit('select', value)">
        <span>{{ value }}</span><b v-if="modified.includes(value)" title="Property overrides" aria-hidden="true">◆</b><i />
      </button>
    </section>
    <svg aria-hidden="true" :viewBox="'0 0 100 ' + rows" preserveAspectRatio="none" :style="{ height: rows * 36 + 'px' }">
      <path v-for="wire in wires" :key="wire.i" :class="{ active: wire.active, fallback: wire.fallback }"
        :d="wire.d" vector-effect="non-scaling-stroke" />
    </svg>
    <section class="node to" aria-label="Target values">
      <header :title="target">{{ target }}</header>
      <button v-for="(value, i) in outputs" :key="i" type="button" :aria-pressed="value === active"
        :disabled="locked" :title="String(selected) + ' → ' + value" @click="emit('connect', selected, value)"
        @dragover.prevent @drop.prevent="drop(value)">
        <i /><span>{{ value }}</span><b v-if="value === active" aria-hidden="true">✓</b>
      </button>
    </section>
  </div>
</template>

<style scoped>
.graph {
  display: grid; align-items: center; grid-template-columns: minmax(0, 1fr) 24% minmax(0, 1fr);
  width: 100%; max-width: 660px; margin: auto; padding: 24px 28px;
}
.node {
  position: relative; z-index: 1; background: var(--paper); border-radius: 10px;
  box-shadow: 0 0 0 1px var(--line), 0 4px 14px rgb(0 0 0 / 6%);
}
header, span { text-overflow: ellipsis; white-space: nowrap; overflow: hidden; }
header {
  height: 40px; line-height: 40px; border-bottom: 1px solid var(--line);
  background: var(--wash); border-radius: 10px 10px 0 0; padding: 0 14px; font-weight: 600;
}
button {
  display: flex; align-items: center; width: 100%; height: 36px; padding: 0 14px;
  position: relative; font: inherit; color: inherit; border: 0; cursor: pointer;
  background: transparent; text-align: start;
}
.from button[draggable=true] { cursor: grab; }
button:last-child { border-radius: 0 0 10px 10px; }
button:disabled { cursor: default; }
button:enabled:hover { background: var(--wash); }
button[aria-pressed=true] { font-weight: 600; background: var(--tint); }
button:focus-visible { outline: 2px solid var(--focus); }
i {
  position: absolute; width: 10px; height: 10px; border-radius: 50%; background: var(--paper);
  border: 2px solid var(--wire);
}
.from i { right: -5px; }
.to i { left: -5px; }
[aria-pressed=true] i, button:enabled:hover i { background: var(--focus); border-color: var(--focus); }
b { margin-left: auto; color: var(--focus); }
.from b { font-size: 10px; }
svg { width: 100%; overflow: visible; margin-top: 40px; }
path { stroke: var(--wire); stroke-width: 1.5; fill: none; }
path.fallback { stroke-dasharray: 4 3; }
path.active { stroke: var(--focus); stroke-width: 2.5; }
@media (max-width: 640px) {
  .graph { padding: 16px 8px; grid-template-columns: minmax(0, 1fr) 16% minmax(0, 1fr); }
  button, header { padding: 0 9px; }
}
</style>
