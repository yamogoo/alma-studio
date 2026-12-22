<script setup lang="ts">
import { computed, inject, nextTick, ref } from 'vue';
import { ArrowDownIcon, ArrowTopIcon, ComponentIcon, CrossIcon, PlusIcon } from '@alma-tokens/ds-vue';
import { activeComponent } from './canvasSelection';
import CardBuilder from './CardBuilder.vue';
import SlotProperties from './SlotProperties.vue';
import SlotPicker from './SlotPicker.vue';
import { componentClipboard, pasteSlot } from './clipboard';
import { acceptsSlot, appendSlots, canAppend, isInitialControl, slotsByComponent } from './slots';
import type { CatalogId } from '../catalog/entries';
import { newFieldControl, newSlot } from './axes';
import { entries, fieldInput, setSlot, slotList, slotsOf, type Composition, type SlotComponent } from './brand';

const props = defineProps<{ item: Composition; nested?: boolean }>();
const emit = defineEmits<{ edit: [patch: Pick<Composition, 'slots' | 'parts'>, field?: string] }>();
const selectedChild = inject(activeComponent, undefined);
const clip = inject(componentClipboard, undefined);
const isControl = (key: string) => props.item.component === 'field' && key === 'default';
const available = computed(() => {
  const assignments = slotsOf(props.item);
  const source = clip?.value?.item;
  return slotsByComponent.get(props.item.component)!.map(slot => {
    const children = slotList(assignments?.[slot.key]);
    const paste = source && !source.definitionId && !slot.managed && canAppend(props.item, slot.key)
      && acceptsSlot(props.item.component, slot.key, source.component);
    return { ...slot, children, paste, initial: isInitialControl(props.item, slot.key) };
  });
});
type Row = typeof available.value[number];
const picker = ref<{ key: string; index?: number }>();
const selected = computed(() => available.value.find(slot => slot.key === picker.value?.key));
let opener: HTMLButtonElement | undefined;
function open(key: string, event: MouseEvent, index?: number) {
  opener = event.currentTarget as HTMLButtonElement;
  picker.value = { key, index };
}
function close() {
  picker.value = undefined;
  nextTick(() => opener?.focus({ preventScroll: true }));
}
const itemLabel = (row: Row, index: number) => row.label + (row.children.length > 1 ? ' ' + (index + 1) : '');
function update(row: Row, index: number, value: SlotComponent, field?: string) {
  const current = row.children[index];
  const children = row.children.map((child, i) => i === index ? { ...value, id: current.id } : child);
  emit('edit', { slots: setSlot(props.item.slots, row.key, children) },
    field && [row.key, current.id ?? 'first', field].join('/'));
}
function remove(row: Row, index: number, event: MouseEvent) {
  const container = (event.currentTarget as HTMLElement).closest('.slot-row');
  const children = isControl(row.key) ? [fieldInput()] : row.children.filter((_, i) => i !== index);
  emit('edit', { slots: setSlot(props.item.slots, row.key, children) });
  nextTick(() => container?.querySelector<HTMLButtonElement>('.choose')?.focus({ preventScroll: true }));
}
function move(row: Row, index: number, offset: number) {
  const children = [...row.children];
  const [child] = children.splice(index, 1);
  children.splice(index + offset, 0, child);
  emit('edit', { slots: setSlot(props.item.slots, row.key, children) });
}
function choose(ids: CatalogId[]) {
  const row = selected.value!;
  const index = picker.value?.index;
  const create = (id: CatalogId) => isControl(row.key) ? newFieldControl(id) : newSlot(id);
  if (index === undefined) {
    emit('edit', { slots: appendSlots(props.item, row.key, ids.map(create)) });
  } else if (row.children[index]?.component !== ids[0]) update(row, index, create(ids[0]));
  close();
}
</script>

<template>
  <CardBuilder v-if="item.component === 'card'" :item="item" :nested="nested"
    @edit="(parts, field) => emit('edit', { parts, slots: undefined }, field)" />
  <section v-else class="slots" :class="{ nested }" aria-label="Component slots">
    <strong>Slots</strong>
    <small v-if="!available.length">No slots for this component.</small>
    <div v-for="row in available" :key="row.key" class="slot-row">
      <div class="heading">
        <span :title="row.description">{{ row.label }}<template v-if="row.children.length > 1"> · {{ row.children.length }}</template></span>
        <button v-if="row.paste && clip" type="button" :aria-label="'Paste into ' + row.label + ' slot'"
          :title="'Paste ' + clip.item.name" @click="emit('edit', { slots: appendSlots(item, row.key, [pasteSlot(clip)]) })">Paste</button>
        <button v-if="row.multiple && row.children.length" type="button" :aria-label="'Add to ' + row.label + ' slot'"
          title="Add component" aria-haspopup="dialog" :aria-expanded="picker?.key === row.key && picker.index === undefined"
          @click="open(row.key, $event)"><PlusIcon /></button>
      </div>
      <button v-if="row.managed" disabled>Managed by {{ entries.get(item.component)?.label }}</button>
      <button v-else-if="!row.children.length" type="button" class="choose" :aria-label="row.label + ' slot'"
        aria-haspopup="dialog" :aria-expanded="picker?.key === row.key" @click="open(row.key, $event)">
        <PlusIcon /><span>{{ row.key === 'default' ? 'Default content' : 'Choose component' }}</span>
      </button>
      <div v-for="(child, index) in row.children" :key="child.id ?? ''" class="assigned">
        <div class="controls">
          <button class="choose" type="button" :aria-label="itemLabel(row, index) + ' slot'" aria-haspopup="dialog"
            :aria-current="child === selectedChild || undefined" :aria-description="entries.get(child.component)?.label" :title="'Replace ' + child.name"
            :aria-expanded="picker?.key === row.key && picker.index === index" @click="open(row.key, $event, index)">
            <ComponentIcon /><span>{{ child.outlet ? child.name : entries.get(child.component)?.label }}</span>
          </button>
          <template v-if="row.children.length > 1">
            <button type="button" :disabled="!index" :aria-label="'Move ' + itemLabel(row, index) + ' up'"
              title="Move up" @click="move(row, index, -1)"><ArrowTopIcon /></button>
            <button type="button" :disabled="index === row.children.length - 1" :aria-label="'Move ' + itemLabel(row, index) + ' down'"
              title="Move down" @click="move(row, index, 1)"><ArrowDownIcon /></button>
          </template>
          <button v-if="!row.initial" type="button"
            :aria-label="row.children.length === 1 ? 'Clear ' + row.label + ' slot' : 'Remove ' + itemLabel(row, index)"
            :title="isControl(row.key) ? 'Restore Input' : 'Remove ' + child.name" @click="remove(row, index, $event)"><CrossIcon /></button>
        </div>
        <details :key="child.component" :data-slot-editor="row.key" :data-slot-item="child.id"
          :open="child.outlet || ['icon', 'almaBrand'].includes(child.component)">
          <summary>{{ itemLabel(row, index) }} properties</summary>
          <SlotProperties :slot="child" :label="itemLabel(row, index)" @edit="(value, field) => update(row, index, value, field)" />
        </details>
      </div>
    </div>
    <SlotPicker v-if="selected && picker" :side="selected.key" :label="selected.label" :owner="item.component"
      :multiple="selected.multiple && picker.index === undefined"
      :current="picker.index === undefined ? undefined : selected.children[picker.index]?.component"
      @insert="choose" @close="close" />
  </section>
</template>

<style scoped lang="scss">
@use '../../../../../../../packages/tokens/scss/prefix' as *;
.slots { display: grid; grid-template-columns: minmax(0, 1fr); padding: 16px; gap: 12px; border-bottom: 1px solid var(--workspace-border); }
.slots.nested { padding: 8px 0 0; border: 0; gap: 8px; }
.slot-row, .assigned { display: grid; grid-template-columns: minmax(0, 1fr); gap: 5px; }
.assigned + .assigned { margin-top: 4px; }
.heading, small { color: var(--workspace-muted); font-size: var(--shell-font-size); }
.heading, .controls { display: flex; align-items: center; min-width: 0; gap: 3px; }
.heading > span { flex: 1; overflow-wrap: anywhere; }
button {
  display: flex; align-items: center; justify-content: center; gap: 6px;
  border-radius: var(--shell-radius); border: 1px solid var(--workspace-border); background: var(--workspace-bg);
  color: var(--workspace-text); font: inherit; padding: 3px; min-width: 0; min-height: var(--shell-height);
}
.heading button { border: 0; padding: 3px 5px; }
.choose { justify-content: flex-start; flex: 1; padding-inline: 8px; }
.choose[aria-current=true] {
  border-color: var(--#{$prefix}-color-focus-border);
  background: color-mix(in srgb, var(--#{$prefix}-color-focus-border) 12%, var(--workspace-bg));
}
.choose span { white-space: nowrap; text-overflow: ellipsis; overflow: hidden; }
button :deep(svg) { flex: none; width: 15px; height: 15px; color: var(--workspace-muted); }
button:disabled { opacity: .45; }
button:hover:not(:disabled) { background: var(--workspace-hover); cursor: pointer; }
details { padding-left: 8px; border-left: 1px solid var(--workspace-border); }
summary { cursor: pointer; color: var(--workspace-muted); font-size: var(--shell-font-size); }
</style>
