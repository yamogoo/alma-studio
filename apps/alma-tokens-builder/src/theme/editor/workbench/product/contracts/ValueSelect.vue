<script setup lang="ts">
import { computed } from 'vue';
import { useSizingOptions } from '../useSizingOptions';
import { logoLabel } from '../brand';
import { compatible, type Domain, type Result } from './model';
const props = defineProps<{
  axis: Domain; label: string; sizingKey?: string; modelValue?: Result; placeholder?: string;
  tokens?: Record<string, number>; sources?: Record<string, Domain>; disabled?: boolean;
}>();
const emit = defineEmits<{ change: [value: Result | undefined] }>();
const { options: sizingOptions, optionLabel } = useSizingOptions();
const options = computed(() => [
  ...sizingOptions({ key: props.sizingKey ?? '', choices: props.axis.choices }).map(value => ({
    value: value as Result,
    text: props.sizingKey ? optionLabel(props.sizingKey, value)
      : typeof value === 'string' && /_(mark|standard)_(default|monochrome)$/.test(value) ? logoLabel(value) : String(value) || '""',
  })),
  ...(!props.axis.dimension ? [] : Object.entries(props.tokens ?? {}).map(([token, size]) =>
    ({ value: { token } as Result, text: '↗ ' + token.split('/').slice(-3).join('/') + ' · ' + size + 'px' }))),
  ...Object.entries(props.sources ?? {}).filter(([, source]) => compatible(source, props.axis))
    .map(([ref]) => ({ value: { ref } as Result, text: '← ' + ref })),
]);
const index = computed(() => options.value.findIndex(o => JSON.stringify(o.value) === JSON.stringify(props.modelValue)));
</script>
<template>
  <select :aria-label="label" :disabled="disabled" :value="index" @change="emit('change', options[Number(($event.target as HTMLSelectElement).value)]?.value)">
    <option v-if="placeholder || index < 0" :disabled="!placeholder" value="-1">{{ modelValue !== undefined && index < 0 ? JSON.stringify(modelValue) : placeholder ?? 'Choose…' }}</option>
    <option v-for="(o, i) in options" :key="i" :value="i">{{ o.text }}</option>
  </select>
</template>
