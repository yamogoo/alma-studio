<script setup lang="ts">
import { computed, nextTick, ref } from 'vue';
import { Button, CopyIcon, CrossIcon, DeleteIcon, IconButton, PlusIcon, TextInput, Textarea } from '@alma-tokens/ds-vue';
import { intentLabel, type CatalogId } from '../catalog/entries';
import ContractInspector from './contracts/ContractInspector.vue';
import ValueSelect from './contracts/ValueSelect.vue';
import { copy, type Product, type Assignment, type Call, type Context } from './contracts/model';
import { brandLogoIds, brandTitle, type BrandLogo } from '@alma-tokens/ds-vue';
import LogoPicker from './LogoPicker.vue';
import ImageEditor from './ImageEditor.vue';
import ComponentSlots from './ComponentSlots.vue';
import SectionInspector from './SectionInspector.vue';
import { isSizingAxis } from './contentSizing';
import { useSizingOptions } from './useSizingOptions';
import { axesByComponent, type Axis } from './axes';
import { isPresentationAxis, liveItem, entries, groupTitle, sectionTitle, slotList, type CardPath, type BrandSheet, type BrandSection, type BrandGroup, setValues, variantCount, type AxisValue, type BrandItem } from './brand';

const props = defineProps<{ editTarget?: CatalogId; selectionLabel: string; product: Product; context: Context; call: Call; output?: string; sheet: BrandSheet; sheets: BrandSheet[]; item: BrandItem; section: BrandSection; group: BrandGroup }>();
const emit = defineEmits<{
  product: [p: Product, duplicate?:import('../../themeScopes').ScopeCopy]; trial: [call: Call]; compose: []; map: [];
  move: [id: string];
  section: [section: BrandSection, field?: string];
  group: [group: BrandGroup, field: string];
  edit: [item: BrandItem, field?: string];
  openComponent: [id: CatalogId];
  remove: [];
  whole: [];
  duplicate: [];
  close: [];
}>();
function setDefault(key: string, value?: Assignment) {
  const next = copy(props.product);
  const patch = next.defaults[props.item.component] ??= {};
  if (value === undefined) delete patch[key];
  else patch[key] = value;
  if (!Object.keys(patch).length) delete next.defaults[props.item.component];
  emit('product', next);
}
const defaultAxes = computed(() => Object.fromEntries(Object.entries(props.context.catalog[props.item.component]?.axes ?? {})
  .filter(([key, axis]) => isPresentationAxis(key) && !axis.range && !axis.recipeLocked)));
const annotation = ref<HTMLElement>();
const axes = computed(() => {
  if (props.item.component === 'almaBrand') return axesByComponent.get('almaBrand')!.filter(axis => axis.key !== 'logo');
  if (props.item.component !== 'field') return axesByComponent.get(props.item.component)!;
  const control = slotList(props.item.slots?.default)[0];
  const childAxes = axesByComponent.get(control?.component ?? 'input')!;
  return axesByComponent.get('input')!.filter(axis =>
    (axis.key === 'size' || axis.key === 'typography' || axis.key === 'iconSize' || (control?.component ?? 'input') === 'input' && axis.key in props.item.axes)
    && !Object.hasOwn(control?.props ?? {}, axis.key)
    && childAxes.some(child => child.key === axis.key && axis.choices.every(value => child.choices.includes(value))));
});
const expanded = ref('');
const count = computed(() => variantCount(liveItem(props.item).axes));
const debug = computed(() => props.item.axes.intent?.includes('debug') && ['button', 'iconButton'].includes(props.item.component));
const locked = (axis: Axis) => debug.value && axis.key === 'prominence';
const current = (key: string) => props.item.axes[key] ?? [];
function changeLogo(logo: BrandLogo) {
  const previous = brandLogoIds.find(id => id === current('logo')[0]);
  const item = setValues(props.item, 'logo', [logo]);
  if (item.name === 'AlmaBrand' || previous && item.name === brandTitle(previous)) item.name = brandTitle(logo);
  emit('edit', item);
}
function change(axis: Axis, values: AxisValue[]) {
  emit('edit', setValues(props.item, axis.key, values));
}
function toggle(axis: Axis, value: AxisValue) {
  const selected = new Set(current(axis.key));
  if (selected.has(value)) selected.delete(value);
  else selected.add(value);
  change(axis, axis.choices.filter(option => selected.has(option)));
}
function choose(axis: Axis, event: Event) {
  const index = Number((event.target as HTMLSelectElement).value);
  change(axis, index < 0 ? [] : [axis.choices[index]]);
}
const { options, optionLabel } = useSizingOptions();
const axisName = (key: string) => key === 'variant' && props.item.component === 'text' ? 'Typography' : intentLabel(key);
const groupFields = ref<HTMLDetailsElement>();
async function editTitle() {
  const fields = groupFields.value;
  if (!fields) return;
  fields.open = true;
  await nextTick();
  const input = fields.querySelector('input');
  input?.focus();
  input?.select();
}
const inspector = ref<HTMLElement>();
function showSlots(path: CardPath = []) {
  let editor: HTMLElement | undefined = inspector.value;
  for (const step of path) {
    const attr = 'child' in step ? 'data-child-editor' : 'data-slot-editor';
    const value = 'child' in step ? step.child : step.slot;
    if (!editor) break;
    const candidates = editor.querySelectorAll<HTMLDetailsElement>('[' + attr + '="' + CSS.escape(value) + '"]');
    const parent = editor === inspector.value ? null : editor;
    editor = [...candidates].find(row => (!('slot' in step) || row.dataset.slotItem === step.id) &&
      row.parentElement?.closest('[data-child-editor], [data-slot-editor]') === parent);
  }
  if (!editor || editor === inspector.value) {
    inspector.value?.scrollTo({ top: 0 });
    return;
  }
  for (let el: HTMLElement | null = editor; el && el !== inspector.value; el = el.parentElement) {
    if (el instanceof HTMLDetailsElement) el.open = true;
  }
  editor.querySelector('summary')?.scrollIntoView({ block: 'nearest' });
}
const contract = ref<InstanceType<typeof ContractInspector>>();
defineExpose({ contract, showSlots, editTitle, annotate: () => annotation.value?.querySelector('textarea')?.focus() });
</script>

<template>
  <aside ref="inspector" class="inspector" aria-label="Brand inspector">
    <div class="inspector-head">
      <header>
        <strong>{{ item.definitionId ? product.definitions[item.definitionId]?.name ?? item.name : entries.get(item.component)?.label }}</strong>
        <IconButton size="sm" :label="selectionLabel ? 'Duplicate selection' : 'Duplicate set'" :title="selectionLabel ? 'Duplicate selection' : 'Duplicate set'" @click="$emit('duplicate')"><CopyIcon /></IconButton>
        <IconButton size="sm" :label="selectionLabel ? 'Delete selection' : 'Delete set'" :title="selectionLabel ? 'Delete selection' : 'Delete set'" @click="$emit('remove')"><DeleteIcon /></IconButton>
        <IconButton size="sm" label="Close inspector" @click="$emit('close')"><CrossIcon /></IconButton>
      </header>
      <div v-if="selectionLabel" class="selection">
        <span>{{ selectionLabel }}</span>
        <button @click="emit('whole')">Select set</button>
      </div>
      <button v-if="editTarget" type="button" class="open-kit" @click="emit('openComponent', editTarget)">
        <span>Open {{ entries.get(editTarget)?.label }} in UI Kit</span><span aria-hidden="true">→</span>
      </button>
      <button type="button" class="map" @click="emit('map')">
        <svg aria-hidden="true" viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.5">
          <path d="M6 10c6 0 3-6 8-6M6 10c6 0 3 6 8 6"/><circle cx="4" cy="10" r="2.3"/>
          <circle cx="16" cy="4" r="2.3"/><circle cx="16" cy="16" r="2.3"/>
        </svg>
        {{ item.definitionId ? 'Facet map' : 'Make component' }}
      </button>
    </div>
    <slot name="runtime" />
    <ContractInspector :item-id="item.id" ref="contract" v-if="item.definitionId" :id="item.definitionId" :product="product" :context="context" :call="call" :output="output"
      @product="(p,duplicate)=>emit('product',p,duplicate)" @trial="emit('trial',$event)" />
    <template v-else>
      <section v-if="item.component === 'almaBrand'">
        <LogoPicker :logo="current('logo')[0]" @choose="changeLogo" />
      </section>
      <section v-else-if="item.component === 'image'">
        <ImageEditor :key="item.id" :image="item.image" @edit="(image, field) => emit('edit', { ...item, image }, field)" />
      </section>
      <ComponentSlots v-else :item="item" @edit="(patch, field) => emit('edit', { ...item, ...patch }, field)" />
      <details v-if="Object.keys(defaultAxes).length">
        <summary>Product defaults · {{ entries.get(item.component)?.name }}</summary>
        <section>
          <label v-for="(axis,key) in defaultAxes" :key="key">{{ key }}
            <ValueSelect :axis="axis" :sizing-key="isSizingAxis(key) ? key : undefined" :tokens="context.dimensions" :label="'Product default ' + key"
              :model-value="product.defaults[item.component]?.[key]" :placeholder="'Inherit · ' + (product.extends?.defaults[item.component]?.[key] ?? axis.initial ?? 'UIKit')"
              @change="setDefault(key, $event as Assignment)" />
          </label>
        </section>
      </details>
      <button type="button" class="promote" @click="emit('compose')">Create composition from first variant</button>
    </template>
    <details>
      <summary>Section · {{ sectionTitle(section) }}</summary>
      <SectionInspector embedded :section="section" :sheet="sheet" :sheets="sheets"
        @edit="(next, field) => emit('section', next, field)" @move="emit('move', $event)" />
    </details>
    <details ref="groupFields">
      <summary>Group · {{ groupTitle(group) }}</summary>
      <section>
        <label>Group title
          <TextInput size="sm" :model-value="group.title" aria-label="Group title"
            @update:model-value="$emit('group', { ...group, title: $event }, 'title')" />
        </label>
        <label>Group description
          <Textarea :model-value="group.description" aria-label="Group description" :rows="2"
            @update:model-value="$emit('group', { ...group, description: $event ?? '' }, 'description')" />
        </label>
      </section>
    </details>
    <section>
      <label>{{ item.component === 'field' && !item.definitionId ? 'Field label' : 'Brand name' }}
        <TextInput size="sm" :model-value="item.name" :aria-label="item.component === 'field' && !item.definitionId ? 'Field label' : 'Brand name'" :placeholder="entries.get(item.component)?.label"
          @update:model-value="$emit('edit', { ...item, name: $event }, 'name')" />
      </label>
      <label ref="annotation">Annotation
        <Textarea :model-value="item.annotation" aria-label="Annotation" :rows="3" placeholder="When and how to use this component…"
          @update:model-value="$emit('edit', { ...item, annotation: $event ?? '' }, 'annotation')" />
      </label>
    </section>
    <section v-if="!item.definitionId">
      <div class="axis-title">
        <strong>{{ item.component === 'field' ? 'Control variants' : 'UI Kit axes' }}</strong>
        <span aria-live="polite">{{ count }} {{ count === 1 ? 'variant' : 'variants' }}</span>
      </div>
      <p v-if="!axes.length">This example has no configurable visual axes.</p>
      <div v-for="axis in axes" :key="axis.key" class="axis" :data-axis="axis.key">
        <div class="axis-title">
          <label :for="'axis-' + axis.key">{{ axisName(axis.key) }}</label>
          <Button v-if="current(axis.key).length && !locked(axis)" size="sm" intent="action" treatment="transparent"
            :aria-label="'Reset ' + axisName(axis.key)" title="Reset to inherited value" @click="change(axis, [])">Reset</Button>
          <IconButton v-if="axis.key !== 'size' && axis.choices.length > 1" size="sm" :disabled="locked(axis)"
            :label="'Select multiple ' + axis.key + ' values'" :aria-expanded="expanded === axis.key"
            title="Select multiple values" @click="expanded = expanded === axis.key ? '' : axis.key">
            <CrossIcon v-if="expanded === axis.key" /><PlusIcon v-else />
          </IconButton>
        </div>
        <select v-if="axis.key !== 'size' && expanded !== axis.key" :id="'axis-' + axis.key"
          :disabled="locked(axis)" :value="current(axis.key).length > 1 ? -2 : axis.choices.indexOf(current(axis.key)[0])"
          @change="choose(axis, $event)">
          <option v-if="current(axis.key).length > 1" disabled :value="-2">{{ current(axis.key).join(', ') }}</option>
          <option :value="-1">Inherit</option>
          <option v-for="value in options(axis)" :key="String(value)" :value="axis.choices.indexOf(value)">{{ optionLabel(axis.key, value) }}</option>
        </select>
        <div v-else class="choices" :class="{ 'icon-sizes': ['icon', 'almaBrand'].includes(item.component) && axis.key === 'size' }"
          role="group" :aria-label="axisName(axis.key)">
          <button v-for="value in options(axis)" :key="String(value)" :disabled="locked(axis)" type="button"
            :class="{ fixed: typeof value === 'number' }" :aria-pressed="current(axis.key).includes(value)"
            @click="toggle(axis, value)">{{ optionLabel(axis.key, value) }}</button>
        </div>
        <small v-if="locked(axis)">Debug requires high prominence.</small>
        <small v-else-if="!current(axis.key).length && axis.key === 'size'">Inheriting the core size</small>
      </div>
    </section>
  </aside>
</template>

<style scoped lang="scss">
@use '../../../../../../../packages/tokens/scss/prefix' as *;
.promote { margin: 10px; font: inherit; color: inherit; border: 0; border-radius: var(--shell-radius); padding: 4px 8px; background: var(--shell-fill); }
.open-kit {
  display: flex; align-items: center; justify-content: space-between; gap: 8px;
  width: calc(100% - 28px); margin: 8px 14px; padding: 3px 8px; min-height: var(--shell-height);
  background: var(--workspace-control); border: 1px solid var(--workspace-border); border-radius: 7px;
  font: inherit; font-weight: 500; text-align: start; overflow-wrap: anywhere;
  span { color: var(--workspace-text); }
  &:hover { background: var(--workspace-hover); }
}
.map {
  --focus: var(--#{$prefix}-color-palette-blue-500, var(--#{$prefix}-color-focus-border));
  display: flex; align-items: center; justify-content: center; gap: 8px; cursor: pointer;
  width: calc(100% - 28px); margin: 8px 14px; border-radius: var(--shell-radius); padding: 2px 8px; min-height: var(--shell-height);
  color: inherit; font: inherit; font-weight: 600;
  border: 1px solid color-mix(in srgb, var(--focus) 45%, transparent);
  background: color-mix(in srgb, var(--focus) 10%, var(--workspace-bg));
  svg { color: var(--focus); width: 16px; height: 16px; }
  &:hover { background: var(--workspace-hover); }
}
.inspector {
  background: var(--workspace-bg);
  overflow-y: auto;
  scroll-padding-top: 96px;
  border-left: 1px solid var(--workspace-border);
  font: var(--shell-font);
}
header, .axis-title { display: flex; align-items: center; gap: 4px; }
.inspector-head { position: sticky; top: 0; z-index: 1; background: var(--workspace-bg); }
.selection {
  display: flex; align-items: center; gap: 8px; padding: 8px 16px;
  border-bottom: 1px solid var(--workspace-border);
  span { flex: 1; overflow-wrap: anywhere; }
  button { border: 0; border-radius: 5px; padding: 4px 8px; font: inherit; color: inherit; background: var(--workspace-control); }
}
header { padding: 8px 12px; border-bottom: 1px solid var(--workspace-border); }
header strong { min-width: 0; overflow-wrap: anywhere; }
summary { cursor: pointer; padding: 10px 16px; overflow-wrap: anywhere; border-bottom: 1px solid var(--workspace-border); }
summary:hover { background: var(--workspace-hover); }
strong { flex: 1; font-weight: 600; }
section { display: grid; gap: 12px; padding: 16px; border-bottom: 1px solid var(--workspace-border); }
label, .axis { display: grid; min-width: 0; gap: 5px; }
label, span, p, small { color: var(--workspace-muted); }
label { font-size: inherit; font-weight: 500; }
label :deep(textarea) { width: 100%; min-height: 74px; color: var(--workspace-text); }
.axis-title label { flex: 1; overflow-wrap: anywhere; }
.axis-title :deep(.#{$prefix}-icon-button) { height: 24px; width: 24px; }
select, .choices button {
  appearance: auto;
  min-width: 0;
  border: 1px solid var(--workspace-border);
  background: var(--workspace-bg);
  color: var(--workspace-text);
  padding: 0 8px;
  border-radius: var(--shell-radius);
  font: var(--shell-font);
  height: var(--shell-height);
  cursor: pointer;
  &:hover:not(:disabled) { background: var(--workspace-hover); }
  &:disabled { opacity: .7; }
}
select { width: 100%; }
.choices {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  button { flex: 1 0 auto; }
  &.icon-sizes {
    display: grid;
    grid-template-columns: repeat(12, minmax(0, 1fr));
    button { grid-column: span 4; }
    button.fixed { grid-column: span 3; padding-inline: 2px; }
  }
  button[aria-pressed=true] {
    border-color: var(--#{$prefix}-color-focus-border);
    background: color-mix(in srgb, var(--#{$prefix}-color-focus-border) 12%, var(--workspace-bg));
  }
}
</style>
