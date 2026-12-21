<script setup lang="ts">
import { computed, inject, nextTick, ref, useId } from 'vue';
import { ArrowDownIcon, ArrowTopIcon, CrossIcon, PlusIcon } from '@alma-tokens/ds-vue';
import type { CatalogId } from '../catalog/entries';
import { activeComponent } from './canvasSelection';
import { componentClipboard, pasteSlot } from './clipboard';
import { newCardChild } from './axes';
import { cardParts, entries, partLabel, partsOf, type CardChild, type CardPart, type CardParts, type Composition, type SlotComponent } from './brand';
import SlotPicker from './SlotPicker.vue';
import SlotProperties from './SlotProperties.vue';

const props = defineProps<{ item: Composition; nested?: boolean }>();
const emit = defineEmits<{ edit: [parts: CardParts, field?: string] }>();
const parts = computed(() => partsOf(props.item));
const builder = ref<HTMLElement>();
const group = useId();
const picker = ref<CardPart>();
let opener: HTMLButtonElement | undefined;

function setPart(part: CardPart, list?: CardChild[], field?: string) {
  const next = { ...parts.value };
  if (list) next[part] = list;
  else delete next[part];
  emit('edit', next, field);
}
function open(part: CardPart, event: MouseEvent) {
  opener = event.currentTarget as HTMLButtonElement;
  picker.value = part;
}
function close() {
  picker.value = undefined;
  nextTick(() => opener?.focus({ preventScroll: true }));
}
async function reveal(id: string) {
  await nextTick();
  const editor = builder.value?.querySelector<HTMLDetailsElement>('[data-child-editor="' + id + '"]');
  if (editor) {
    editor.open = true;
    editor.querySelector('summary')?.focus({ preventScroll: true });
    editor.scrollIntoView({ block: 'nearest' });
  }
}
const selectedChild = inject(activeComponent, undefined);
const clip = inject(componentClipboard, undefined);
function paste(part: CardPart) {
  if (!clip?.value || clip.value.item.definitionId) return;
  const child = { ...pasteSlot(clip.value), id: crypto.randomUUID() };
  setPart(part, [...parts.value[part] ?? [], child]);
  reveal(child.id);
}
function add(components: CatalogId[]) {
  const part = picker.value!;
  const children = components.map(component => newCardChild(component, part));
  setPart(part, [...parts.value[part]!, ...children]);
  close();
  reveal(children[0].id);
}
function change(part: CardPart, id: string, value: SlotComponent, field?: string) {
  const next = parts.value[part]!.map(child => child.id === id ? { ...value, id } : child);
  setPart(part, next, field && id + '/' + field);
}
function move(part: CardPart, index: number, destination: CardPart, offset = 0) {
  const source = [...parts.value[part]!];
  const [child] = source.splice(index, 1);
  if (destination === part) {
    source.splice(index + offset, 0, child);
    setPart(part, source);
  } else {
    emit('edit', { ...parts.value, [part]: source, [destination]: [...(parts.value[destination] ?? []), child] });
    reveal(child.id);
  }
}
</script>

<template>
  <section ref="builder" class="builder" :class="{ nested }" aria-label="Card structure">
    <strong>Card structure</strong>
    <div v-for="part in cardParts" :key="part" class="part">
      <button v-if="!parts[part]" type="button" class="create" :aria-label="'Add ' + partLabel(part)" @click="setPart(part, [])">
        <PlusIcon />{{ partLabel(part) }}
      </button>
      <template v-else>
        <div class="heading">
          <strong>{{ partLabel(part) }}</strong>
          <button v-if="clip && !clip.item.definitionId" type="button" :aria-label="'Paste into ' + partLabel(part)"
            :title="'Paste ' + clip.item.name" @click="paste(part)">Paste</button>
          <button type="button" title="Add component" :aria-label="'Add to ' + partLabel(part)"
            aria-haspopup="dialog" :aria-expanded="picker === part" @click="open(part, $event)"><PlusIcon /></button>
          <button type="button" title="Remove part" :aria-label="'Remove ' + partLabel(part)" @click="setPart(part)"><CrossIcon /></button>
        </div>
        <button v-if="!parts[part]?.length" type="button" class="empty" aria-haspopup="dialog"
          :aria-label="'Choose component for ' + partLabel(part)" @click="open(part, $event)">Add component</button>
        <div v-for="(child, index) in parts[part]" :key="child.id" class="child">
          <details :name="group" :data-child-editor="child.id">
            <summary :aria-current="child === selectedChild || undefined" :class="{ multiple: parts[part]!.length > 1 }" :title="child.name">
              {{ child.name.trim() || entries.get(child.component)!.label }}
            </summary>
            <div class="editor">
              <label>{{ entries.get(child.component)!.label }} · Move to
                <select :value="part" :aria-label="'Move ' + child.name + ' to part'"
                  @change="move(part, index, ($event.target as HTMLSelectElement).value as CardPart)">
                  <option v-for="target in cardParts" :key="target" :value="target">{{ partLabel(target) }}</option>
                </select>
              </label>
              <SlotProperties :label="partLabel(part) + ' ' + entries.get(child.component)!.label" :slot="child"
                @edit="(value, field) => change(part, child.id, value, field)" />
            </div>
          </details>
          <div class="tools">
            <template v-if="parts[part]!.length > 1">
              <button type="button" :disabled="index === 0" :aria-label="'Move ' + child.name + ' up'" title="Move up" @click="move(part, index, part, -1)"><ArrowTopIcon /></button>
              <button type="button" :disabled="index === parts[part]!.length - 1" :aria-label="'Move ' + child.name + ' down'" title="Move down" @click="move(part, index, part, 1)"><ArrowDownIcon /></button>
            </template>
            <button type="button" :aria-label="'Remove ' + child.name + ' from ' + partLabel(part)" title="Remove component"
              @click="setPart(part, parts[part]!.filter(row => row.id !== child.id))"><CrossIcon /></button>
          </div>
        </div>
      </template>
    </div>
    <SlotPicker v-if="picker" owner="card" side="default" :label="partLabel(picker)" :part="picker" multiple @insert="add" @close="close" />
  </section>
</template>

<style scoped lang="scss">
@use '../../../../../../../packages/tokens/scss/prefix' as *;
summary[aria-current=true] { background: color-mix(in srgb, var(--#{$prefix}-color-focus-border) 12%, var(--workspace-bg)); }
.builder { display: grid; gap: 10px; grid-template-columns: minmax(0, 1fr); padding: 16px; border-bottom: 1px solid var(--workspace-border); }
.builder.nested { padding: 6px 0; border-bottom: 0; }
.part, .child { min-width: 0; position: relative; }
strong { flex: 1; font-weight: 600; }
.heading, .tools, button { display: flex; align-items: center; }
.heading { min-height: 30px; }
.tools { position: absolute; inset: 3px 0 auto auto; }
button, summary { cursor: pointer; font: inherit; color: var(--workspace-text); border-radius: 6px; }
button { border: none; padding: 4px; background: transparent; min-height: 24px; justify-content: center; }
button:disabled { opacity: .3; cursor: default; }
button:hover:enabled, summary:hover { background: var(--workspace-hover); }
button :deep(svg) { width: 16px; height: 16px; color: var(--workspace-muted); flex: none; }
.create, .empty { width: 100%; border: 1px solid var(--workspace-border); gap: 6px; justify-content: flex-start; padding: 6px 8px; }
.empty { border-style: dashed; color: var(--workspace-muted); justify-content: center; font-size: 12px; }
summary { padding: 6px 28px 6px 6px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
summary.multiple { padding-right: 76px; }
details[open] > summary { background: var(--workspace-control); }
.editor { border-inline-start: 1px solid var(--workspace-border); margin: 6px 0 10px; padding-inline-start: 8px; }
label { display: grid; gap: 4px; color: var(--workspace-muted); font-size: 12px; }
select { min-width: 0; width: 100%; padding: 5px 8px; font-size: 13px; border-radius: 6px; background: var(--workspace-bg); border: 1px solid var(--workspace-border); color: var(--workspace-text); }
</style>
