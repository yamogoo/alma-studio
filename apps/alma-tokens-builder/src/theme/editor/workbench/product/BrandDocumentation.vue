<script setup lang="ts">
import { computed, ref } from 'vue';
import { Button, SearchInput, Text } from '@alma-tokens/ds-vue';
import type { ProductScene, CanvasAction } from '../catalog/canvasContract';
import { compositionRows, entries, sectionTitle, groupTitle, sectionItems, orderedSections, itemName, variantCount, sizeLabel, logoLabel } from './brand';
import CompositionPreview from './CompositionPreview.vue';
import VariantSamples from './VariantSamples.vue';

const props = defineProps<{ scene: ProductScene }>();
defineEmits<{ action: [action: CanvasAction] }>();
const query = ref('');
const sheets = computed(() => {
  const words = query.value.trim().toLowerCase().split(/\s+/);
  if (!words[0]) return props.scene.sheets;
  return props.scene.sheets.map(sheet => ({
    ...sheet,
    sections: sheet.sections.filter(section => {
      const text = [sheet.title, sectionTitle(section), section.description, ...section.groups.flatMap(group => [
        groupTitle(group), group.description, ...group.items.flatMap(item => [
          itemName(item), entries.get(item.component)?.name, item.annotation, ...Object.values(item.axes).flat(),
          ...compositionRows(item).flatMap(({ label, child }) => [label, child?.name, child?.component]),
        ]),
      ])].join(' ').toLowerCase();
      return words.every(word => text.includes(word));
    }),
  })).filter(sheet => sheet.sections.length);
});
const sections = computed(() => sheets.value.flatMap(sheet => sheet.sections));
function jump(id: string) {
  document.getElementById('docs-' + id)?.scrollIntoView();
}
</script>

<template>
  <main class="brand-documentation">
    <header>
      <Text as="h1" variant="title-lg">{{ scene.title }}</Text>
      <Text color="secondary">Product DS · {{ sheets.length }} sheets · {{ sections.length }} sections · {{ sections.flatMap(sectionItems).length }} sets</Text>
      <div class="search"><SearchInput v-model="query" aria-label="Search brand documentation" placeholder="Find a component, variant or annotation" /></div>
      <nav aria-label="Document sheets">
        <button v-for="sheet in sheets" :key="sheet.id" @click="jump(sheet.id)">{{ sheet.title }}</button>
      </nav>
    </header>
    <p v-if="!sections.length && query.trim()" role="status">No matching sections.</p>
    <p v-else-if="!sections.length">Insert a component on the canvas to start your brand documentation.</p>
    <div v-for="sheet in sheets" :id="'docs-' + sheet.id" :key="sheet.id" class="doc-sheet">
      <Text as="h2" variant="title-lg">{{ sheet.title }}</Text>
      <section v-for="section in orderedSections(sheet.sections)" :key="section.id">
        <Text as="h3" variant="title-md">{{ sectionTitle(section) }}</Text>
        <Text v-if="section.description.trim()" as="p" variant="body-sm">{{ section.description }}</Text>
        <div v-for="group in section.groups" :key="group.id" class="doc-group">
          <Text as="h4" variant="title-sm">{{ groupTitle(group) }}</Text>
          <Text v-if="group.description.trim()" as="p" variant="body-sm">{{ group.description }}</Text>
          <article v-for="item in group.items" :key="item.id">
            <div>
              <Text as="h5" variant="label-md">{{ itemName(item) }}</Text>
              <Text v-if="item.annotation.trim()" as="p" variant="body-md">{{ item.annotation }}</Text>
              <details v-if="item.definitionId && scene.instructions?.[item.definitionId]">
                <summary>Agent instructions</summary>
                <pre style="white-space:pre-wrap;overflow-wrap:anywhere">{{ scene.instructions[item.definitionId] }}</pre>
              </details>
              <Text as="dl" variant="caption-md">
                <template v-for="(values, key) in item.axes" :key="key">
                  <dt>{{ key }}</dt><dd>{{ (key === 'size' ? values.map(sizeLabel) : key === 'logo' ? values.map(logoLabel) : values).join(', ') }}</dd>
                </template>
                <template v-for="({ depth, label, child }, index) in compositionRows(item)" :key="index">
                  <dt :style="{ paddingInlineStart: depth * 8 + 'px' }">{{ label }}</dt>
                  <dd v-if="child">{{ entries.get(child.component)?.label === label ? '' : entries.get(child.component)?.label + ' · ' }}{{ child.name }}<template v-if="child.props.size != null"> · {{ sizeLabel(child.props.size) }}</template></dd>
                  <dd v-else></dd>
                </template>
              </Text>
              <Button size="sm" intent="action" treatment="subtle" @click="$emit('action', { kind: 'edit', id: item.id })">
                {{ item.annotation.trim() ? 'Edit on canvas' : 'Add annotation' }}
              </Button>
            </div>
            <div>
              <Text color="secondary" variant="label-sm">{{ variantCount(item.axes) }} {{ variantCount(item.axes) === 1 ? 'variant' : 'variants' }}</Text>
              <div class="doc-preview"><CompositionPreview v-if="item.definitionId && scene.instances?.[item.id]" :tree="scene.instances[item.id]" :item-id="item.id" :definitions="scene.definitions!" />
              <VariantSamples v-else :defaults="scene.defaults?.[item.component]" :item="item" :colors="scene.colors" /></div>
            </div>
          </article>
        </div>
      </section>
    </div>
  </main>
</template>

<style scoped lang="scss">
@use '../../../../../../../packages/tokens/scss/prefix' as *;
.brand-documentation {
  background: var(--#{$prefix}-color-canvas-bg);
  color: var(--#{$prefix}-color-text-primary-fg);
  font: 14px/1.6 var(--#{$prefix}-typography-sans-fontfamily);
  padding: clamp(16px, 5vw, 72px);
  min-height: 100dvh;
  box-sizing: border-box;
  overflow-wrap: anywhere;
}
.search { max-width: 420px; margin-top: 18px; }
.doc-group { margin-top: 24px; }
nav { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 16px; }
nav button { border: 0; background: none; padding: 0; text-decoration: underline; text-underline-offset: 3px; color: inherit; font: inherit; }
.doc-sheet { max-width: 1080px; margin: 48px auto; scroll-margin: 24px; }
h1, h2, h3, h4, h5 { margin: 0; }
section, header { max-width: 1080px; margin: auto; }
section { margin-top: 40px; }
article {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
  gap: 32px;
  border-top: 1px solid var(--#{$prefix}-color-separator-default-border);
  margin-top: 16px;
  padding-block: 24px;
}
p { white-space: pre-wrap; }
dl { display: grid; grid-template-columns: auto 1fr; gap: 6px 16px; }
dt { color: var(--#{$prefix}-color-text-secondary-fg); }
dd { margin: 0; }
.doc-preview { margin-top: 8px; background: var(--#{$prefix}-color-page-bg); border-radius: 8px; }
@media (max-width: 780px) { article { grid-template-columns: minmax(0, 1fr); gap: 18px; } }
</style>
