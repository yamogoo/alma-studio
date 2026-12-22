<script setup lang="ts">
import { Button, Field, TextInput, type IconName, type SegmentedControlItem } from '@alma-tokens/ds-vue';
import BooleanTokenCell from '../../components/token-editor/BooleanTokenCell.vue';
import EnumTokenCell from '../../components/token-editor/EnumTokenCell.vue';
import { intentLabel } from './entries';

const segments = defineModel<SegmentedControlItem[]>({ required: true });
const icons: IconName[] = ['check', 'console', 'function', 'eye', 'play', 'sun', 'moon', 'menu', 'lamp', 'help'];
const iconOptions = [{ value: '', label: 'None' }, ...icons.map(value => ({ value, label: intentLabel(value) }))];

function update(index: number, patch: Partial<SegmentedControlItem>) {
  segments.value = segments.value.map((item, i) => i === index ? { ...item, ...patch } : item);
}
function add() {
  let next = segments.value.length + 1;
  while (segments.value.some(item => item.value === 'segment-' + next)) next++;
  segments.value = [...segments.value, { value: 'segment-' + next, label: 'Option ' + next }];
}
</script>

<template>
  <section v-for="(item, i) in segments" :key="item.value" class="workbench-fields" :aria-label="'Segment ' + (i + 1)">
    <Field :label="'Segment ' + (i + 1)">
      <TextInput size="sm" treatment="subtle" :model-value="item.label" :aria-label="'Segment ' + (i + 1) + ' label'"
        @update:model-value="update(i, { label: $event })" />
    </Field>
    <Field label="Icon">
      <EnumTokenCell :label="'Segment ' + (i + 1) + ' icon'" :model-value="item.icon ?? ''" :options="iconOptions"
        @update:model-value="update(i, { icon: icons.find(name => name === $event) })" />
    </Field>
    <div class="segment-actions">
      <BooleanTokenCell label="Disabled" :model-value="!!item.disabled" @update:model-value="update(i, { disabled: $event })" />
      <Button size="sm" intent="action" treatment="transparent" :aria-label="'Remove segment ' + (i + 1)"
        :disabled="segments.length === 1" @click="segments = segments.filter(segment => segment !== item)">Remove</Button>
    </div>
  </section>
  <Button size="sm" intent="action" treatment="subtle" @click="add">Add segment</Button>
</template>

<style scoped lang="scss">
.segment-actions { display: flex; justify-content: space-between; align-items: center; }
section { border-bottom: 1px solid var(--workspace-border); padding-bottom: .5rem; }
</style>
