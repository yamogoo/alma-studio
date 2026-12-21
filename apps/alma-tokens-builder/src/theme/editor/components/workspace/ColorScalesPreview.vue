<script setup lang="ts">
import { computed } from 'vue';
import { Code, PalettePreview, Text } from '@alma-tokens/ds-vue';
import { useThemeBuilderStore } from '../../store';
import { colorPrimitiveName, type ColorToken } from '../../domain';
import { isUnassignedColorRole } from '../../colorRole';
import { seedForeground } from '../../contrast';
import { colorScalesCss } from '../../dtcg/css';
import type { PreviewSelection } from './types';

const props = defineProps<{ selection?: PreviewSelection; pane?: string }>();
const emit = defineEmits<{ select: [path: string] }>();
const store = useThemeBuilderStore();

const groups = computed(() => {
  const selected = props.selection?.paths ? new Set(props.selection.paths) : undefined;
  const byPalette = new Map<string, ColorToken[]>();
  for (const color of store.generated.colors) {
    if (selected && !selected.has(color.name)) continue;
    const family = colorPrimitiveName(color.name.slice(0, color.name.lastIndexOf('/')));
    const colors = byPalette.get(family) ?? [];
    colors.push(color);
    byPalette.set(family, colors);
  }
  return store.config.colors.sources.flatMap(source => {
    const colors = byPalette.get(colorPrimitiveName(source.name));
    if (!colors?.length) return [];
    const role = isUnassignedColorRole(source.role) ? source.name : source.role.trim() || source.name;
    const label = role.charAt(0).toUpperCase() + role.slice(1);
    return [{
      id: source.id,
      label,
      colors: colors.sort((a, b) => a.step - b.step),
      items: colors.map(color => ({
        id: color.name, name: color.name, color: color.hex,
        label: String(color.step), foreground: seedForeground(color.hex),
      })),
    }];
  });
});

const code = computed(() => {
  if (props.pane !== 'code') return { source: '', error: '' };
  const colors = groups.value.flatMap(group => group.colors);
  const paths = new Set(colors.map(color => color.name));
  const roles = store.generated.colorRoles.filter(role => paths.has(role.sourceRef));
  try {
    return { source: colorScalesCss(colors, roles), error: '' };
  } catch (cause) {
    return { source: '', error: cause instanceof Error ? cause.message : String(cause) };
  }
});
</script>

<template>
  <section class="color-scales-preview" aria-label="Color scales">
    <template v-if="pane === 'code'">
      <Text v-if="code.error" as="p" variant="body-sm" color="error" role="alert">{{ code.error }}</Text>
      <Code v-else-if="groups.length" :code="code.source" title="Colors · CSS" language="css" :line-numbers="false" />
    </template>
    <template v-else>
      <section v-for="group in groups" :key="group.id" class="color-scale" :aria-label="group.label">
        <Text as="h3" variant="label-md">{{ group.label }}</Text>
        <PalettePreview :items="group.items" layout="scale" :aria-label="group.label + ' tonal scale'" @select="emit('select', $event.id)" />
      </section>
    </template>
    <Text v-if="!groups.length" as="p" variant="body-sm" color="secondary">No matching palettes</Text>
  </section>
</template>

<style scoped lang="scss">
@use '../../../../../../../packages/tokens/scss/prefix' as *;

.color-scales-preview {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
  min-width: 0;
  overflow: auto;
  overscroll-behavior: contain;
  padding: var(--#{$prefix}-sizing-spacing-6);
  gap: var(--#{$prefix}-sizing-spacing-8);
  background: var(--workspace-bg);
  color: var(--workspace-text);
}
.color-scale {
  display: grid;
  gap: calc(var(--#{$prefix}-sizing-spacing-6) + var(--#{$prefix}-sizing-spacing-2));
  min-width: 0;
  flex: none;
}
.color-scale h3, .color-scales-preview > p { margin: 0; }
</style>
