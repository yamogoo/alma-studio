<script setup lang="ts">
import { computed, ref } from 'vue';
import { Button, Field, Select, Text, TextInput } from '@alma-tokens/ds-vue';
import NumericTokenCell from '../token-editor/NumericTokenCell.vue';
import { useFontCatalog } from '../../fontCatalog';
import FontCatalogControls from './FontCatalogControls.vue';
import WorkspaceDialog from './WorkspaceDialog.vue';
import { useThemeBuilderStore } from '../../store';
import { useTypographyWorkspace } from '../../typographyWorkspace';
import { typographyPresets, type TypographyPresetId } from '../../domain';

const store = useThemeBuilderStore();
const editor = useTypographyWorkspace();
const typography = computed(() => store.config.typography);
const requestedPreset = ref<TypographyPresetId>();
const presets = typographyPresets.map(({ id, name }) => ({ value: id, label: name }));
const catalog = useFontCatalog();
const fonts = [{ key: 'displayFont', label: 'Display' }, { key: 'headingFont', label: 'Heading' }, { key: 'sansFont', label: 'Body' }, { key: 'monoFont', label: 'Mono' }] as const;
const lineHeights = [{ value: 'normal', label: 'Normal' }, { value: 'grid-4', label: 'Grid 4' }, { value: 'grid-8', label: 'Grid 8' }, { value: 'optical', label: 'Optical' }];
const baseSizes = computed(() => [...new Set([12, 13, 14, 15, 16, 18, 20, 24, typography.value.baseSize])].sort((a,b) => a-b).map(value => ({ value: String(value), label: `${value}px` })));
const scales = computed(() => [...new Set([1.125, 1.2, 1.25, 1.3, 1.333, 1.414, 1.5, typography.value.scale])].sort((a,b) => a-b).map(value => ({value: String(value), label: String(value)})));

function setNumber(key: 'baseSize' | 'scale', value: string | number) {
  const number = Number(value);
  if (String(value).trim() && Number.isFinite(number) && number > 0) typography.value[key] = number;
}
function applyPreset() {
  if (requestedPreset.value) void store.applyProjectEdit({kind:'typography',id:requestedPreset.value});
  requestedPreset.value = undefined;
}
</script>

<template>
  <section class="typography-setup" aria-label="Typography setup">
    <header class="typography-setup__heading"><Text as="h2" variant="label-md">Typography</Text></header>
    <section class="typography-setup__group typography-setup__defaults" aria-label="Typography defaults">
      <Field label="Preset"><Select :model-value="typography.presetId ?? 'alma'" :items="presets" aria-label="Typography preset" @update:model-value="requestedPreset = $event as TypographyPresetId" /></Field>
      <Field label="Base size"><Select :model-value="String(typography.baseSize)" :items="baseSizes" searchable creatable aria-label="Typography base size" @update:model-value="setNumber('baseSize', $event)" /></Field>
      <Field label="Scale"><Select :model-value="String(typography.scale)" :items="scales" searchable creatable aria-label="Typography scale" @update:model-value="setNumber('scale', $event)" /></Field>
      <Field label="Line height mode"><Select v-model="typography.lineHeightMode" :items="lineHeights" aria-label="Line height mode" /></Field>
    </section>
    <section class="typography-setup__group" aria-label="Font roles">
      <FontCatalogControls><Text as="h3" variant="label-sm">Fonts</Text></FontCatalogControls>
      <Field v-for="font in fonts" :key="font.key" :label="font.label">
        <Select :model-value="typography[font.key] ?? typography.sansFont" :items="catalog.options" searchable virtualized creatable search-placeholder="Search fonts" :aria-label="font.label + ' foundation font'" @update:model-value="typography[font.key] = String($event)" />
      </Field>
    </section>
    <section class="typography-setup__group" aria-label="Font weights">
      <Text as="h3" variant="label-sm">Weights</Text>
      <Field v-for="weight in editor.weightRows" :key="weight.key" :label="weight.label">
        <NumericTokenCell :model-value="weight.value" :min="1" :max="1000" :aria-label="weight.label + ' foundation weight'" @update:model-value="typography.weights[weight.key] = $event" />
      </Field>
    </section>
    <section class="typography-setup__group" aria-label="Letter spacing">
      <Text as="h3" variant="label-sm">Letter spacing</Text>
      <Field label="Tracking"><NumericTokenCell :model-value="editor.tracking" unit="em" aria-label="Global tracking" title="Apply tracking to all typography styles" @update:model-value="editor.setTracking" /></Field>
      <div class="typography-setup__separator" />
      <Field v-for="(value, key) in editor.trackingPresets" :key="key" :label="key.charAt(0).toUpperCase() + key.slice(1)">
        <NumericTokenCell :model-value="value" unit="em" :aria-label="key + ' tracking preset'" @update:model-value="editor.setTrackingPreset(key, $event)" />
      </Field>
    </section>
    <section class="typography-setup__group" aria-label="Specimen">
      <Text as="h3" variant="label-sm">Specimen</Text>
      <Field label="Text"><TextInput v-model="editor.specimenText" placeholder="Style name" aria-label="Typography specimen text" /></Field>
    </section>
    <Teleport v-if="requestedPreset" to="body">
      <WorkspaceDialog title="Apply typography preset" @close="requestedPreset = undefined">
        <p>Apply {{ requestedPreset }} and replace typography defaults and local style calibration?</p>
        <div class="matrix-tools">
          <Button size="sm" @click="applyPreset">Apply typography preset</Button>
          <Button size="sm" intent="action" treatment="transparent" @click="requestedPreset = undefined">Cancel</Button>
        </div>
      </WorkspaceDialog>
    </Teleport>
  </section>
</template>

<style scoped lang="scss">
@use "../../../../../../../packages/tokens/scss/prefix" as *;
@use "../../../../../../../packages/tokens/scss/foundation/metrics/spacing.scss" as *;
@use "../../../../../../../packages/tokens/scss/foundation/typography/metrics.scss" as type;
@use "./typographyControls" as controls;

.typography-setup {
  @include controls.compact-controls;
  width: 100%;
  color: var(--workspace-text);
  background: var(--workspace-bg);
  min-width: 0;
}
.typography-setup__heading { padding: $spacing-5 $spacing-6; min-height: $spacing-11; display: flex; align-items: center; }
.typography-setup__heading h2, .typography-setup__group h3 { margin: 0; }
.typography-setup__group {
  padding: $spacing-6 $spacing-6 $spacing-5;
  display: grid;
  gap: $spacing-2;
  border-top: var(--#{$prefix}-sizing-strokewidth-2) solid var(--workspace-border);
}
.typography-setup__defaults { padding-block: $spacing-9 + $spacing-2 $spacing-10 + $spacing-2; gap: $spacing-5; border-top: 0; }
.typography-setup__group[aria-label="Font roles"] { padding-block: $spacing-4 $spacing-5; }
.typography-setup__group:is([aria-label="Font weights"], [aria-label="Letter spacing"]) h3 { padding-bottom: $spacing-5; }
.typography-setup__group > h3 { padding-bottom: $spacing-4; }
.typography-setup__group h3 { font-size: type.$font-size-2; line-height: type.$line-height-2; }
.typography-setup__group :deep(.#{$prefix}-field) {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.96fr);
  align-items: center;
  gap: $spacing-4;
  padding-block: $spacing-2;
  min-height: $spacing-9;
}
.typography-setup__separator { block-size: var(--#{$prefix}-sizing-strokewidth-2); background: var(--workspace-border); margin-block: $spacing-2; }
</style>
