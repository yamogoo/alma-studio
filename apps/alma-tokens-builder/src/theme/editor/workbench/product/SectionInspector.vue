<script setup lang="ts">
import { ref } from 'vue';
import { Button, CrossIcon, IconButton, Textarea, TextInput } from '@alma-tokens/ds-vue';
import type { BrandSection, BrandSheet } from './brand';
import { automaticWidth, frameWidth, minSectionSize, validSectionSize } from './grid';

const props = defineProps<{ section: BrandSection; sheets: BrandSheet[]; sheet: BrandSheet; embedded?: boolean }>();
const emit = defineEmits<{
  edit: [section: BrandSection, field?: string];
  move: [id: string];
  close: [];
}>();
const title = ref<InstanceType<typeof TextInput>>();
defineExpose({ editTitle: () => { title.value?.focus(); title.value?.select(); } });

function resize(key: 'width' | 'height', event: Event) {
  const input = event.target as HTMLInputElement;
  const next = { ...props.section };
  if (!input.value) delete next[key];
  else next[key] = Math.max(minSectionSize[key], Math.round(input.valueAsNumber));
  if (key === 'width' && next.width === automaticWidth(next)) delete next.width;
  const value = validSectionSize(next) ? next : props.section;
  input.value = String(value[key] ?? (key === 'width' ? automaticWidth(value) : ''));
  if (value.width !== props.section.width || value.height !== props.section.height) emit('edit', value);
}
function resetSize(resetWidth: boolean) {
  const next = { ...props.section };
  delete next.height;
  if (resetWidth) delete next.width;
  emit('edit', next);
}
</script>

<template>
  <component :is="embedded ? 'div' : 'aside'" :class="embedded ? 'embedded' : 'inspector'" :aria-label="embedded ? undefined : 'Section inspector'">
    <header v-if="!embedded">
      <strong>Section</strong>
      <IconButton size="sm" label="Close inspector" @click="emit('close')"><CrossIcon /></IconButton>
    </header>
    <section>
      <label>Section title
        <TextInput ref="title" size="sm" :model-value="section.title" aria-label="Section title"
          @update:model-value="emit('edit', { ...section, title: $event }, 'title')" />
      </label>
      <div class="dimensions">
        <label>Width (px)
          <input type="number" aria-label="Section width" :min="minSectionSize.width" :value="frameWidth(section)"
            @change="resize('width', $event)" @keydown.enter.prevent="($event.target as HTMLInputElement).blur()" />
        </label>
        <label>Height (px)
          <input type="number" aria-label="Section height" :min="minSectionSize.height" :value="section.height ?? ''" placeholder="Auto"
            @change="resize('height', $event)" @keydown.enter.prevent="($event.target as HTMLInputElement).blur()" />
        </label>
      </div>
      <div class="actions">
        <Button size="sm" intent="action" treatment="subtle" :disabled="section.height === undefined"
          @click="resetSize(false)">Auto height</Button>
        <Button size="sm" intent="action" treatment="transparent" :disabled="section.height === undefined && section.width === undefined"
          @click="resetSize(true)">Reset size</Button>
      </div>
    </section>
    <section>
      <label>Section description
        <Textarea :model-value="section.description" aria-label="Section description" :rows="3"
          @update:model-value="emit('edit', { ...section, description: $event ?? '' }, 'description')" />
      </label>
      <label>Move to sheet
        <select aria-label="Move to sheet" :value="sheet.id" @change="emit('move', ($event.target as HTMLSelectElement).value)">
          <option v-for="row in sheets" :key="row.id" :value="row.id">{{ row.title }}</option>
        </select>
      </label>
    </section>
  </component>
</template>

<style scoped>
.inspector { background: var(--workspace-bg); overflow-y: auto; border-left: 1px solid var(--workspace-border); font: var(--shell-font); }
header, section { border-bottom: 1px solid var(--workspace-border); }
header { display: flex; align-items: center; justify-content: space-between; padding: 8px 12px; }
section { display: grid; gap: 12px; padding: 16px; }
label { display: grid; min-width: 0; gap: 5px; color: var(--workspace-muted); font-size: inherit; font-weight: 500; }
label :deep(textarea) { width: 100%; min-height: 74px; color: var(--workspace-text); }
select, input {
  box-sizing: border-box; width: 100%; min-width: 0; height: var(--shell-height); padding: 0 8px;
  border: 1px solid var(--workspace-border); background: var(--workspace-bg); color: var(--workspace-text);
  border-radius: var(--shell-radius); font: var(--shell-font); font-variant-numeric: tabular-nums;
}
.dimensions { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.actions { display: flex; align-items: center; gap: 4px; flex-wrap: wrap; }
</style>
