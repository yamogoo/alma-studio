<template>
  <span class="elevation-sample" aria-hidden="true" :style="{backgroundColor, boxShadow}"/>
</template>

<script setup lang="ts">
import {effectReference,elevationEffect} from '../metaEffects';
import {useEffectPreview} from '../useEffectPreview';
import {computed} from 'vue';
import type {ThemeMode} from '../domain';
import {ELEVATION_DEPTH_REFERENCES, elevationDepthPath, elevationOpacityStep, elevationShadow} from '../elevation';
import {useThemeBuilderStore} from '../store';
import {useTokenAuthoring} from '../useTokenAuthoring';
import {appearancePreviewRole} from '../workbench/appearancePalette';

const props = defineProps<{
  foundation?: string;
  level?: string;
  mode?: ThemeMode;
  product?: string;
  density?: string;
}>();
const store = useThemeBuilderStore();
const catalog = useTokenAuthoring();
const {preview}=useEffectPreview();
const mode = computed(() => props.mode ?? store.previewMode);
const density = computed(() => props.density ?? store.config.axes!.selection.density);
const role = (path: string) => appearancePreviewRole(catalog.resolved, mode.value, props.product ?? 'default', path);
const backgroundColor = computed(() => role('panel/background'));
const boxShadow = computed(() => {
  if (props.level && (!props.product || props.product==='default')) {
    const key=effectReference(store.config.themes.default?.elevationEffects?.[props.level],'default',mode.value,elevationEffect(props.level));
    return preview(key,mode.value,density.value).boxShadow??'none';
  }
  const path = props.foundation ?? (props.level && elevationDepthPath(props.level));
  if (!path) return 'none';
  const depth = catalog.resolved(path, density.value);
  if (typeof depth !== 'number' || depth <= 0) return 'none';
  // The Foundation preview follows the active reference, including density overrides.
  const level = props.level ?? Object.keys(ELEVATION_DEPTH_REFERENCES).find(name => {
    const refs = catalog.index.value.get(elevationDepthPath(name))?.references;
    return (refs?.[density.value] ?? refs?.reference) === props.foundation;
  });
  const color = level && role(`elevation/${level}/background`);
  const step = elevationOpacityStep(store.config.foundations.alphaSteps);
  return elevationShadow(depth, color ?? `color-mix(in srgb, var(--workspace-text) ${step}%, transparent)`);
});
</script>

<style scoped>
.elevation-sample {
  display: inline-block;
  flex: none;
  width: 64px;
  height: 36px;
  box-sizing: border-box;
  border: 1px solid var(--workspace-border);
  border-radius: 6px;
  background: var(--workspace-panel);
}
</style>
