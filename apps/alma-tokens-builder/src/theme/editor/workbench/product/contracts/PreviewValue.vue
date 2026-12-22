<script setup lang="ts">
import { computed } from 'vue';
import type { Facet, Value } from './model';

const props = defineProps<{ facet: Facet; label: string; value?: Value; current?: Value; interactive?: boolean }>();
const emit = defineEmits<{ change: [value?: Value] }>();
const fallback = computed(() => {
  const kind = props.interactive ? (props.facet.state ? 'Auto' : 'Preview') : (props.facet.state ? 'State' : 'Default');
  const value = props.current ?? props.facet.hint;
  return props.value !== undefined || value === undefined ? kind : kind + ' · ' + (String(value) || '""');
});
function enter(input: HTMLInputElement) {
  if (!input.reportValidity()) return;
  if (input.type === 'number') emit('change', input.value === '' ? undefined : input.valueAsNumber);
  else emit('change', input.value);
}
</script>

<template>
  <div v-if="facet.projectionInput" class="entry">
    <input type="checkbox" :aria-label="label" :checked="(value ?? current) === true"
      @change="emit('change', ($event.target as HTMLInputElement).checked)" />
    <button v-if="value !== undefined" type="button" :aria-label="'Reset ' + label" @click="emit('change')">↺</button>
  </div>
  <div v-else-if="facet.scalar || facet.range" class="entry">
    <input :aria-label="label" :type="facet.range || facet.scalar === 'number' ? 'number' : 'text'"
      :min="facet.range?.min" :max="facet.range?.max" step="any" :value="value ?? ''" :placeholder="fallback"
      @change="enter($event.target as HTMLInputElement)" />
    <button v-if="value !== undefined" type="button" :aria-label="'Reset ' + label" @click="emit('change')">↺</button>
  </div>
  <select v-else :aria-label="label" :value="facet.choices.findIndex(v => v === value)"
    @change="emit('change', facet.choices[Number(($event.target as HTMLSelectElement).value)])">
    <option value="-1">{{ fallback }}</option>
    <option v-for="(option, i) in facet.choices" :key="i" :value="i">{{ String(option) || '""' }}</option>
  </select>
</template>

<style scoped>
.entry { display: flex; gap: 4px; flex: 1; min-width: 0; }
input { min-width: 0; flex: 1; }
</style>
