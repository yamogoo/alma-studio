<script setup lang="ts">
import { computed, inject } from 'vue';
import { activeVariant } from './canvasSelection';
import { selectedSizes, setSlotSize } from './slotSize';
import { intentLabel } from '../catalog/entries';
import { axesByComponent, type Axis } from './axes';
import { useSizingOptions } from './useSizingOptions';
import { slotIcons, type SlotComponent } from './brand';
import { slotsByComponent } from './slots';
import { brandTitle } from '@alma-tokens/ds-vue';
import LogoPicker from './LogoPicker.vue';
import ImageEditor from './ImageEditor.vue';
import ComponentSlots from './ComponentSlots.vue';

const props = defineProps<{ slot: SlotComponent; label: string }>();
const emit = defineEmits<{ edit: [value: SlotComponent, field?: string] }>();
const { options, optionLabel } = useSizingOptions();
const variant = inject(activeVariant, undefined);
const sizes = computed(() => selectedSizes(props.slot, variant?.value));
function choice(axis: Axis) {
  if (axis.key === 'size') return sizes.value.length > 1 ? -2 : axis.choices.indexOf(sizes.value[0] ?? '');
  return axis.choices.indexOf(props.slot.props[axis.key]);
}
const axes = computed(() => props.slot.outlet ? [] : axesByComponent.get(props.slot.component)!
  .filter(axis => !['icon', 'almaBrand'].includes(props.slot.component) || axis.key === 'size'));
const hasChildren = computed(() => props.slot.component === 'card'
  || (props.slot.component !== 'icon' && slotsByComponent.get(props.slot.component)?.some(slot => !slot.managed)));

function setAxis(axis: Axis, index: number) {
  if (axis.key === 'size') {
    emit('edit', setSlotSize(props.slot, variant?.value, axis.choices[index]));
    return;
  }
  const values = { ...props.slot.props };
  if (index < 0) delete values[axis.key];
  else values[axis.key] = axis.choices[index];
  if (values.intent === 'debug') values.prominence = 'high';
  emit('edit', { ...props.slot, props: values });
}
</script>

<template>
  <div class="properties">
    <LogoPicker v-if="slot.component === 'almaBrand'" :logo="slot.props.logo"
      @choose="logo => emit('edit', { ...slot, name: brandTitle(logo), props: { ...slot.props, logo } })" />
    <ImageEditor v-else-if="slot.component === 'image'" :image="slot.image"
      @edit="(image, field) => emit('edit', { ...slot, image }, field)" />
    <label v-else-if="slot.component === 'icon'">Icon
      <select :aria-label="label + ' icon'" :value="slot.name"
        @change="emit('edit', { ...slot, name: ($event.target as HTMLSelectElement).value })">
        <option v-for="name in slotIcons" :key="name" :value="name">{{ name }}</option>
      </select>
    </label>
    <label v-else-if="slot.component !== 'card'">{{ slot.outlet ? 'Slot name' : slot.component === 'text' ? 'Text' : slot.component === 'input' ? 'Placeholder' : 'Label' }}
      <textarea v-if="slot.component === 'text'" rows="2" :aria-label="label + ' label'" :value="slot.name"
        @input="emit('edit', { ...slot, name: ($event.target as HTMLTextAreaElement).value }, 'name')" />
      <input v-else :aria-label="label + (slot.component === 'input' ? ' placeholder' : ' label')" :value="slot.name"
        @input="emit('edit', { ...slot, name: ($event.target as HTMLInputElement).value }, 'name')" />
    </label>
    <label v-for="axis in axes" :key="axis.key">{{ slot.component === 'text' && axis.key === 'variant' ? 'Typography' : intentLabel(axis.key) }}
      <select :aria-label="label + ' ' + axis.key" :value="choice(axis)"
        :disabled="axis.key === 'prominence' && slot.props.intent === 'debug'"
        @change="setAxis(axis, Number(($event.target as HTMLSelectElement).value))">
        <option v-if="axis.key === 'size' && sizes.length > 1" :value="-2" disabled>Mixed</option>
        <option :value="-1">Inherit</option>
        <option v-for="value in options(axis)" :key="String(value)" :value="axis.choices.indexOf(value)">{{ optionLabel(axis.key, value) }}</option>
      </select>
    </label>
    <ComponentSlots v-if="hasChildren" :item="slot" nested
      @edit="(change, field) => emit('edit', { ...slot, ...change }, field)" />
  </div>
</template>

<style scoped>
.properties, label { display: grid; min-width: 0; gap: 6px; }
.properties { margin-top: 6px; grid-template-columns: minmax(0, 1fr); }
label { gap: 4px; color: var(--workspace-muted); font-size: var(--shell-font-size); }
input, textarea, select {
  box-sizing: border-box; min-width: 0; width: 100%; padding: 3px 8px; font: var(--shell-font); min-height: var(--shell-height);
  border-radius: 6px; background: var(--workspace-bg); border: 1px solid var(--workspace-border); color: var(--workspace-text);
}
textarea { resize: vertical; }
</style>
