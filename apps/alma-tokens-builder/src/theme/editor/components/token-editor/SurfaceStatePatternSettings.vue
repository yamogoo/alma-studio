<template>
  <section class="surface-state-pattern" :aria-label="`${humanize(treatment)} Surface state ${matrixView==='opacity'?'opacity':'tone offsets'}`">
    <div class="surface-state-pattern__header">
      <Text as="h3" variant="label-md">Interactive state pattern · {{ humanize(treatment) }}</Text>
      <div class="surface-state-pattern__controls">
        <SegmentedControl v-model="matrixView" :items="matrixViews" :label="`${humanize(treatment)} state pattern view`" size="md"/>
        <Field label="Generation">
          <EnumTokenCell v-model="strategy" :options="strategies" label="Surface state color strategy"/>
        </Field>
      </div>
    </div>
    <div class="surface-state-pattern__scroll">
      <table class="surface-state-pattern__tones">
        <thead>
          <tr>
            <th scope="col">Channel</th>
            <th scope="col">Default</th>
            <th v-for="state in states" :key="state" scope="col">{{ humanize(state) }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="channel in channels" :key="channel">
            <th scope="row">
              {{ humanize(channel) }}
              <Button v-if="matrixView==='tones' && channel !== 'background' && hasChannelOverrides(channel)" size="sm" intent="action" treatment="transparent" :aria-label="`Reset ${channel} to Background pattern`" @click="resetChannel(channel)">Inherit</Button>
            </th>
            <template v-if="matrixView==='opacity'">
              <td v-for="state in opacityStates" :key="state">
                <EnumTokenCell
                  :model-value="opacityReference(channel,state)"
                  :options="opacityOptionsFor(channel,state)"
                  :label="`${humanize(treatment)} ${humanize(channel)} ${humanize(state)} global opacity`"
                  @update:model-value="writeOpacity(channel,state,$event)"
                />
              </td>
            </template>
            <template v-else>
              <td>
                <NumericTokenCell
                  v-if="channel==='border'"
                  :model-value="defaultBorderOffset"
                  type="number"
                  size="sm"
                  :status="treatmentPattern.borderToneOffset===undefined?'inherited':'direct'"
                  :validate="validateTone"
                  aria-label="Border default tone offset"
                  increment-label="Increase border default tone offset"
                  decrement-label="Decrease border default tone offset"
                  title="Default Border offset for this treatment, measured from Background"
                  @update:model-value="writeDefaultBorder"
                >
                  <template v-if="defaultBorderOffset>0" #leading-slot><span aria-hidden="true">+</span></template>
                </NumericTokenCell>
                <NumericTokenCell v-else :model-value="0" type="number" size="sm" readonly :aria-label="`${humanize(channel)} default tone offset`"/>
              </td>
              <td v-for="state in states" :key="state">
                <NumericTokenCell
                  :model-value="displayTone(channel,state)"
                  type="number"
                  size="sm"
                  :status="isInherited(channel, state) ? 'inherited' : 'direct'"
                  :validate="validateTone"
                  :aria-label="`${humanize(channel)} ${state} tone offset`"
                  :increment-label="`Increase ${channel} ${state} tone offset`"
                  :decrement-label="`Decrease ${channel} ${state} tone offset`"
                  @update:model-value="write(channel,state,$event)"
                >
                  <template v-if="displayTone(channel,state)>0" #leading-slot><span aria-hidden="true">+</span></template>
                </NumericTokenCell>
              </td>
            </template>
          </tr>
        </tbody>
      </table>
    </div>
    <div v-if="matrixView==='tones' && modified" class="surface-state-pattern__footer">
      <Button size="sm" intent="action" treatment="transparent" @click="reset">Reset pattern</Button>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { Button, Field, SegmentedControl, Text } from '@alma-tokens/ds-vue';
import EnumTokenCell from './EnumTokenCell.vue';
import NumericTokenCell from './NumericTokenCell.vue';
import { useThemeBuilderStore } from '../../store';
import { defaultSurfaceTreatmentPattern, effectiveSurfaceStateTones, effectiveSurfaceTreatmentPattern, effectiveSurfaceBorderToneOffset, type SurfaceStateChannel, type SurfaceStateToneOffsets } from '../../surface-model';
import { surfaceOpacityRoleId } from '../../token-architecture';
import type { ColorTreatment, InteractionState, StateColorStrategy } from '../../domain';

const props = defineProps<{ treatment: ColorTreatment }>();
const store = useThemeBuilderStore();
const states = ['hover', 'pressed', 'focused', 'selected', 'disabled'] as const;
const opacityStates = ['default', ...states] as const;
const channels = ['background', 'foreground', 'border'] as const;
const matrixView = ref('tones');
const matrixViews = [{ value: 'tones', label: 'Tone offsets' }, { value: 'opacity', label: 'Opacity' }];
const opacityRoles = computed(() => new Map(store.config.opacity.map(role => [role.id, role])));
const opacityOptions = computed(() => store.generated.foundations
  .filter(token => token.kind === 'opacity')
  .sort((a,b) => b.value - a.value)
  .map(token => ({ value: token.name, label: token.name })));

function opacityReference(channel: SurfaceStateChannel, state: InteractionState): string {
  return opacityRoles.value.get(surfaceOpacityRoleId(props.treatment,state,channel))?.reference ?? '';
}
function opacityOptionsFor(channel: SurfaceStateChannel, state: InteractionState) {
  const reference = opacityReference(channel,state);
  if (reference && !opacityOptions.value.some(option => option.value === reference)) {
    return [{ value: reference, label: `${reference} (missing)`, disabled: true }, ...opacityOptions.value];
  }
  return opacityOptions.value;
}
function writeOpacity(channel: SurfaceStateChannel, state: InteractionState, reference: string) {
  if (store.isContrastAppearance || !opacityOptions.value.some(option => option.value === reference)) return;
  const id = surfaceOpacityRoleId(props.treatment,state,channel);
  store.editTokens(() => {
    const role = opacityRoles.value.get(id);
    if (role) role.reference = reference;
    else store.config.opacity.push({ id, reference });
  });
}
const strategies = [
  { value: 'auto', label: 'Auto' },
  { value: 'tone-shift', label: 'Tone shift' },
  { value: 'alpha-overlay', label: 'Opacity' },
];
const pattern = computed(() => store.config.themes.statePattern);
const transparency = computed(() => store.config.themes.transparency);
const treatmentPattern = computed(() => effectiveSurfaceTreatmentPattern(pattern.value, props.treatment, transparency.value));
const defaultBorderOffset = computed(() => effectiveSurfaceBorderToneOffset(store.config.themes.surfaceModel, pattern.value, props.treatment));
const tones = computed(() => ({
  background: treatmentPattern.value.toneOffsets,
  foreground: effectiveSurfaceStateTones(pattern.value, transparency.value, 'foreground', props.treatment),
  border: effectiveSurfaceStateTones(pattern.value, transparency.value, 'border', props.treatment),
}));
const hasChannelOverrides = (channel: Exclude<SurfaceStateChannel, 'background'>) => (channel==='border' && treatmentPattern.value.borderToneOffset !== undefined) || states.some(state => treatmentPattern.value.channelToneOffsets?.[channel]?.[state] !== undefined);
const isInherited = (channel: SurfaceStateChannel, state: keyof SurfaceStateToneOffsets) => channel !== 'background' && treatmentPattern.value.channelToneOffsets?.[channel]?.[state] === undefined;
const displayTone = (channel: SurfaceStateChannel, state: keyof SurfaceStateToneOffsets) => channel==='border' && isInherited(channel,state) ? defaultBorderOffset.value + tones.value.background[state] : tones.value[channel][state];
const defaults = computed(() => defaultSurfaceTreatmentPattern(props.treatment));
const modified = computed(() => treatmentPattern.value.borderToneOffset !== defaults.value.borderToneOffset || states.some(state =>
  tones.value.background[state] !== defaults.value.toneOffsets[state] ||
  treatmentPattern.value.channelToneOffsets?.foreground?.[state] !== defaults.value.channelToneOffsets?.foreground?.[state] ||
  treatmentPattern.value.channelToneOffsets?.border?.[state] !== defaults.value.channelToneOffsets?.border?.[state],
));
const strategy = computed({
  get: () => treatmentPattern.value.strategy,
  set: (value: string) => {
    if (strategies.some(option => option.value === value)) {
      store.editTokens(() => { editablePattern().strategy = value as StateColorStrategy; });
    }
  },
});
const humanize = (state: string) => state.charAt(0).toUpperCase() + state.slice(1);
const validateTone = (value: number) => Number.isSafeInteger(value) ? undefined : 'Enter a whole number of tones.';
function editablePattern() {
  pattern.value.treatmentPatterns ??= {};
  return pattern.value.treatmentPatterns[props.treatment] ??= effectiveSurfaceTreatmentPattern(pattern.value, props.treatment, transparency.value);
}
function write(channel: SurfaceStateChannel, state: keyof SurfaceStateToneOffsets, value: number) {
  if (!validateTone(value)) {
    store.editTokens(() => {
      const current = editablePattern();
      if (channel === 'background') current.toneOffsets = { ...tones.value.background, [state]: value };
      else {
        current.channelToneOffsets ??= {};
        current.channelToneOffsets[channel] = { ...current.channelToneOffsets[channel], [state]: value };
      }
    });
  }
}
function writeDefaultBorder(value: number) {
  if (!validateTone(value)) store.editTokens(() => { editablePattern().borderToneOffset = value; });
}
function resetChannel(channel: Exclude<SurfaceStateChannel, 'background'>) {
  store.editTokens(() => {
    const current = editablePattern();
    delete current.channelToneOffsets?.[channel];
    if (channel==='border') delete current.borderToneOffset;
  });
}
function reset() {
  store.editTokens(() => {
    const current = editablePattern();
    const initial = defaultSurfaceTreatmentPattern(props.treatment);
    current.toneOffsets = initial.toneOffsets;
    if (initial.channelToneOffsets) current.channelToneOffsets = initial.channelToneOffsets;
    else delete current.channelToneOffsets;
    if (initial.borderToneOffset !== undefined) current.borderToneOffset = initial.borderToneOffset;
    else delete current.borderToneOffset;
  });
}
</script>

<style scoped lang="scss">
@use "../../../../../../../packages/tokens/scss/prefix" as *;
@use "../../../../../../../packages/tokens/scss/foundation/metrics/spacing.scss" as *;
@use "../../../../../../../packages/tokens/scss/foundation/typography/metrics.scss" as type;
@use "../workspace/typographyControls" as controls;

.surface-state-pattern {
  @include controls.compact-controls;
  display: grid;
  gap: $spacing-5;
  padding-block: $spacing-8 $spacing-5;
  border-top: var(--#{$prefix}-sizing-strokewidth-2) solid var(--workspace-border);
}
.surface-state-pattern__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: $spacing-5;
}
.surface-state-pattern__header h3 { margin: 0; }
.surface-state-pattern__controls {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: $spacing-4;
}
.surface-state-pattern__header :deep(.#{$prefix}-field) {
  display: flex; align-items: center; gap: $spacing-4; width: auto;
}
.surface-state-pattern__header :deep(.#{$prefix}-field__control) { min-width: $spacing-12 + $spacing-9; }
.surface-state-pattern__scroll { min-width: 0; overflow-x: auto; }
.surface-state-pattern__tones {
  width: 100%;
  min-width: $spacing-12 * 7 + $spacing-11;
  table-layout: fixed;
  border-collapse: separate;
  border-spacing: $spacing-3 $spacing-4;
  text-align: left;
  font-size: type.$font-size-2;
  line-height: type.$line-height-2;
}
.surface-state-pattern__tones th { font-weight: inherit; vertical-align: middle; }
.surface-state-pattern__tones thead th { color: var(--workspace-muted); }
.surface-state-pattern__tones th:first-child { width: $spacing-12 + $spacing-9; }
.surface-state-pattern__tones th[scope="row"] > .#{$prefix}-button { display: block; width: auto; }
.surface-state-pattern__tones :deep(.#{$prefix}-input) {
  --input-height: var(--#{$prefix}-sizing-size-4);
  gap: 0;
  padding-inline: $spacing-4 $spacing-3;
}
.surface-state-pattern__tones :deep(.#{$prefix}-input__leading-slot) { color: inherit; font: inherit; }
.surface-state-pattern__tones :deep(.#{$prefix}-input__number-stepper .#{$prefix}-icon-button) {
  --#{$prefix}-button-surface-height: #{$spacing-5};
  --#{$prefix}-button-surface-padding-inline: 0;
  color: inherit;
}
.surface-state-pattern__tones :deep(.#{$prefix}-input__number-stepper .#{$prefix}-icon) { width: $spacing-4; height: $spacing-4; }
.surface-state-pattern__footer {
  display: flex;
  justify-content: flex-end;
}
.surface-state-pattern__footer > .#{$prefix}-button { width: auto; flex: none; }
</style>
