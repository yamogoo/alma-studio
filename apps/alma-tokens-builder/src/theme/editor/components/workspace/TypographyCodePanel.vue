<script setup lang="ts">
import { computed } from 'vue';
import { CodeBlock, Text, dsPrefix } from '@alma-tokens/ds-vue';
import { useThemeBuilderStore } from '../../store';
import { generateTypography } from '../../domain';
import { resolveThemeAxes } from '../../theme-axes';
import { formatTokenValue } from '../../token-authoring';
import type { PreviewSelection } from './types';

const props = defineProps<{ selection?: PreviewSelection }>();
const store = useThemeBuilderStore();
const role = computed(() => props.selection?.label ?? 'display');
const rows = computed(() => store.generated.typography.filter(row => row.role === role.value));
const selected = computed(() => rows.value.find(row => row.id === props.selection?.path) ?? rows.value[0]);
const baseline = computed(() => {
  const axes = store.config.axes;
  const typography = axes
    ? resolveThemeAxes(store.config, { ...axes, selection: { ...axes.selection, appearance: store.previewAppearance } }, []).typography
    : store.config.typography;
  return generateTypography({ ...typography, calibration: {} }).find(row => row.id === selected.value?.id);
});
const code = computed(() => {
  const row = selected.value;
  if (!row) return '';
  const prefix = `--${dsPrefix}-typography-${row.id}`;
  return [`font-family: var(${prefix}-fontfamily);`, `font-size: var(${prefix}-fontsize);`, `line-height: var(${prefix}-lineheight);`, `font-weight: var(${prefix}-fontweight);`, `letter-spacing: var(${prefix}-letterspacing);`].join('\n');
});
</script>
<template>
  <section class="typography-code-panel">
    <Text as="h2" variant="title-md">Typography</Text>
    <CodeBlock v-if="selected" :code="code" language="css" :title="selected.id" :line-numbers="false" />
    <dl v-if="selected" class="typography-code-details">
      <dt>Weight source</dt><dd><Text as="code" variant="code-sm">{{ selected.weightAlias }}</Text></dd>
      <template v-if="baseline">
        <dt>Generated</dt><dd>{{ baseline.fontFamily }} · {{ formatTokenValue(baseline.fontSize, 'px') }} / {{ formatTokenValue(baseline.lineHeight, 'px') }} · {{ baseline.fontWeight }}</dd>
      </template>
    </dl>
  </section>
</template>
<style scoped lang="scss">
@use "../../../../../../../packages/tokens/scss/foundation/metrics/spacing.scss" as *;
.typography-code-panel { min-width: 0; display: grid; gap: $spacing-6; padding: $spacing-6; }
.typography-code-panel h2 { margin: 0; }
.typography-code-details {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: $spacing-3 $spacing-5;
  margin: 0;
}
.typography-code-details dt { color: var(--workspace-muted); }
.typography-code-details dd { margin: 0; overflow-wrap: anywhere; }
</style>
