<template>
  <div class="wcag-strict-control">
    <div class="wcag-strict-group" title="Adjust generated colors to meet the selected contrast level. Off still checks AA contrast.">
      <span>WCAG strict</span>
      <SegmentedControl :model-value="store.strictMode" :items="levels" size="md" label="WCAG strict mode" @update:model-value="selectLevel"/>
    </div>
    <div v-if="store.strictMode !== 'off'" class="wcag-strict-group" :title="selected.hint">
      <span>Adjust</span>
      <Select class="wcag-target" :model-value="selected.value" :items="targets" label="WCAG contrast adjustment" @update:model-value="selectTarget"/>
    </div>
  </div>
</template>
<script setup lang="ts">
import { computed } from 'vue';
import { Select, SegmentedControl } from '@alma-tokens/ds-vue';
import type { StrictContrastTarget } from '../../contrast';
import { useThemeBuilderStore } from '../../store';

const store = useThemeBuilderStore();
const levels = [{value:'off', label:'Off'}, {value:'AA', label:'AA'}, {value:'AAA', label:'AAA'}];
const targets = [
  { value: 'auto', label: 'Auto', hint: 'Adjust the foreground first, then the background if needed.' },
  { value: 'foreground', label: 'Foreground only', hint: 'Keep backgrounds and adjust generated foregrounds.' },
  { value: 'background', label: 'Background only', hint: 'Keep foregrounds and adjust local backgrounds within their palettes.' },
  { value: 'solid-white', label: 'White on Solid', hint: 'Use white on Solid surfaces and adjust their backgrounds. Other treatments use Auto. Authored colors and opacity are preserved.' },
] satisfies Array<{value: StrictContrastTarget; label: string; hint: string}>;
const selected = computed(() => targets.find(item => item.value === store.config.themes.strictContrastTarget) ?? targets[0]);

function selectLevel(value: string) {
  if ((value !== 'off' && value !== 'AA' && value !== 'AAA') || store.strictMode === value) return;
  store.editTokens(() => { store.config.themes.strictContrast = value; });
}

function selectTarget(value: string) {
  const target = targets.find(item => item.value === value);
  if (!target || target === selected.value) return;
  store.editTokens(() => { store.config.themes.strictContrastTarget = target.value; });
}
</script>
<style scoped lang="scss">
@use "../../../../../../../packages/tokens/scss/prefix" as *;
.wcag-strict-control {
  display: flex; flex-wrap: wrap; align-items: center; gap: 12px; color: var(--workspace-muted); font-size: 12px;
  .wcag-strict-group { display: flex; align-items: center; gap: 6px; }
  .wcag-target { width: 166px; }
  :deep(.#{$prefix}-segmented-control) { flex-wrap: nowrap; height: 32px; padding: 2px; background: var(--workspace-control); }
  :deep(.#{$prefix}-segmented-control__item) { min-height: 28px; height: 28px; padding-inline: 9px; font-size: 13px; }
  :deep(.#{$prefix}-segmented-control__indicator) { background: var(--workspace-bg); }
}
</style>
