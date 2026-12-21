<script setup lang="ts">
import { computed } from 'vue';
import { Field } from '@alma-tokens/ds-vue';
import EnumTokenCell from '../../components/token-editor/EnumTokenCell.vue';
import { intentLabel } from '../catalog/entries';
import type { SpecimenContext } from '../resolveSpecimen';
import type { Axis } from './axes';
import { useSizingOptions } from './useSizingOptions';

const props = defineProps<{ axes: Axis[] }>();
const model = defineModel<Pick<SpecimenContext, 'typography' | 'iconSize'>>({ required: true });
const { options, optionLabel } = useSizingOptions();
const rows = computed(() => props.axes.map(axis => ({
  axis, label: intentLabel(axis.key),
  value: String((axis.key === 'typography' ? model.value.typography : model.value.iconSize) ?? 'inherit'),
  items: [{ value: 'inherit', label: 'Inherit' }, ...options(axis).map(value => ({
    value: String(value), label: optionLabel(axis.key, value),
  }))],
})));
function select(axis: Axis, key: string) {
  const value = axis.choices.find(choice => String(choice) === key);
  model.value = { ...model.value, [axis.key]: value };
}
</script>

<template>
  <div v-if="rows.length" class="workbench-fields">
    <Field v-for="row in rows" :key="row.axis.key" :label="row.label">
      <EnumTokenCell :label="'Specimen ' + row.axis.key" :model-value="row.value" :options="row.items"
        @update:model-value="select(row.axis, $event)" />
    </Field>
  </div>
</template>
