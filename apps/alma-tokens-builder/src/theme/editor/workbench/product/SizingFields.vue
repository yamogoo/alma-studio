<script setup lang="ts">
import { computed } from 'vue';
import type { FoundationToken } from '../../domain';
import { Field, type SelectOption } from '@alma-tokens/ds-vue';
import EnumTokenCell from '../../components/token-editor/EnumTokenCell.vue';
import { intentLabel } from '../catalog/entries';
import type { SpecimenContext } from '../resolveSpecimen';
import type { Axis } from './axes';
import { useSizingOptions } from './useSizingOptions';

const props = defineProps<{ axes: Axis[]; iconTokens: FoundationToken[] }>();
const model = defineModel<Pick<SpecimenContext, 'typography' | 'iconSize'>>({ required: true });
const { options, optionLabel } = useSizingOptions();
function sizingItems(axis: Axis): SelectOption[] {
  const items: SelectOption[] = [{ value: 'inherit', label: 'Inherit' }];
  const choices = options(axis);
  for (const value of choices) {
    if (axis.key === 'iconSize' && typeof value === 'number') continue;
    items.push({ value: String(value), label: optionLabel(axis.key, value) });
  }
  if (axis.key !== 'iconSize') return items;

  props.iconTokens.forEach(({ name, value }, index) => {
    items.push({ value: name, label: name + ' · ' + value + 'px', dividerBefore: index === 0 });
  });
  // Product variants may carry a fixed size even if the profile has a matching token.
  const fixed = choices.filter(value => typeof value === 'number' &&
    (value === model.value.iconSize || !props.iconTokens.some(token => token.value === value)));
  fixed.forEach((value, index) => {
    items.push({ value: String(value), label: 'Fixed · ' + value + 'px', dividerBefore: index === 0 });
  });
  return items;
}
const rows = computed(() => props.axes.map(axis => ({
  axis, label: intentLabel(axis.key),
  value: String((axis.key === 'typography' ? model.value.typography : model.value.iconSize) ?? 'inherit'),
  items: sizingItems(axis),
})));
function select(axis: Axis, key: string) {
  const value = axis.key === 'iconSize' && props.iconTokens.some(token => token.name === key)
    ? key : axis.choices.find(choice => String(choice) === key);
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
