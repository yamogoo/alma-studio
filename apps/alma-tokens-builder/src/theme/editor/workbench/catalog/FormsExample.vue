<script setup lang="ts">
import { useSlotHosts } from './slotHosts';
import { computed, ref, useId, watch } from 'vue';
import {
  Button, Calendar, ColorInput, ColorPicker, ColorPickerSlider, DatePicker, Inline, Input, InputGroup, InputOTP, InputStepper, Label,
  LabeledCheckbox, LocaleSelector, NativeSelect, NumberInput, OpacityInput, PasswordInput, Questionnaire, RadioGroup,
  SearchField, SearchInput, SegmentedControl, Select, Slider, Switch, Text, TextInput, Textarea, ThemePicker,
  type QuestionnaireQuestion,
} from '@alma-tokens/ds-vue';
import { defaultSegments, type CatalogExampleProps } from './entries';

const props = defineProps<CatalogExampleProps>();
const kit = useSlotHosts(props, {
  Input, InputGroup, Label, LocaleSelector, NumberInput, PasswordInput, RadioGroup,
  SearchField, SearchInput, Select, TextInput,
});

const fieldId = useId();
const text = ref(props.variant?.readonly || props.variant?.success ? 'Workspace' : '');
const touched = ref(false);
const invalid = computed(() => props.variant?.invalid === true ||
  (touched.value && text.value.trim().length > 0 && text.value.trim().length < 3));
const number = ref<number | ''>(24);
const percent = ref(60);
const alpha = ref(0.6);
const checked = ref(props.variant?.modelValue === true);
const color = ref('#6854c5');
const format = ref('css');
const locale = ref('en');
const theme = ref<'light' | 'dark' | 'system'>('system');
watch(() => props.variant?.isSystemMode, enabled => {
  if (enabled === false && theme.value === 'system') theme.value = 'light';
}, { immediate: true });
const date = ref(['2026-06-12']);
const completed = ref(false);
const options = defaultSegments();
watch(() => props.segments, items => {
  if (items && !items.some(item => item.value === format.value && !item.disabled)) {
    format.value = items.find(item => !item.disabled)?.value ?? '';
  }
}, { immediate: true });
const locales = [{ value: 'en', label: 'English' }, { value: 'ru', label: 'Русский' }];
const questions: QuestionnaireQuestion[] = [
  { id: 'format', type: 'single', label: 'Export format', required: true, options },
  { id: 'description', type: 'text', label: 'Export notes' },
];
</script>

<template>
  <Calendar v-if="name === 'Calendar'" v-model="date" label="Export calendar" locale="en-US" v-bind="variant" />
  <ColorInput v-else-if="name === 'ColorInput'" v-model="color" v-model:alpha="alpha" aria-label="Accent color" v-bind="variant" />
  <ColorPicker v-else-if="name === 'ColorPicker'" v-model="color" v-model:alpha="alpha" swatch-aria-label="Accent color" v-bind="variant" />
  <template v-else-if="name === 'ColorPickerSlider'">
    <ColorPickerSlider v-bind="variant" v-model="alpha" label="Opacity" />
    <output>{{ Math.round(alpha * 100) }}%</output>
  </template>
  <DatePicker v-else-if="name === 'DatePicker'" v-model="date" label="Choose a date" locale="en-US" v-bind="variant" />
  <template v-else-if="name === 'Input' && fieldLabel">
    <kit.Input v-model="text" :aria-label="fieldLabel" :placeholder="label" v-bind="variant" @focusout="touched = true"
      :invalid="invalid" :aria-describedby="invalid ? fieldId : undefined" />
    <Text v-if="invalid" :id="fieldId" variant="caption-md" color="error" role="alert">Enter at least three characters.</Text>
  </template>
  <template v-else-if="name === 'Input'">
    <kit.Input v-model="text" aria-label="Collection name" :placeholder="variant ? label : 'Workspace'" v-bind="variant" />
    <kit.Input v-if="!variant" v-model="text" size="md" aria-label="Collection name with action" placeholder="Workspace">
      <template #trailing-slot><Button size="sm" intent="action" treatment="subtle" radius-strategy="harmonic" @click="text = ''">Clear</Button></template>
    </kit.Input>
  </template>
  <kit.TextInput v-else-if="name === 'TextInput'" v-model="text" aria-label="Collection name" placeholder="Workspace" v-bind="variant" />
  <kit.PasswordInput v-else-if="name === 'PasswordInput'" v-model="text" aria-label="Password" placeholder="Password" show-label="Show password" hide-label="Hide password" v-bind="variant" />
  <kit.InputGroup v-else-if="name === 'InputGroup'" v-model="text" aria-label="Project URL" placeholder="example.com" v-bind="variant">
    <template #leading-slot><Text color="secondary">https://</Text></template>
  </kit.InputGroup>
  <InputOTP v-else-if="name === 'InputOTP'" label="Verification code" :length="4" v-bind="variant" />
  <Inline v-else-if="name === 'InputStepper'" align-items="center">
    <output aria-live="polite">{{ number }}</output>
    <InputStepper v-bind="variant" @step="number = Number(number) + $event" />
  </Inline>
  <template v-else-if="name === 'Label'">
    <kit.Label :for="fieldId" required v-bind="variant">Collection name</kit.Label>
    <kit.TextInput :id="fieldId" v-model="text" :required="variant?.required !== false" :disabled="variant?.disabled === true" placeholder="Workspace" />
  </template>
  <LabeledCheckbox v-else-if="name === 'LabeledCheckbox'" v-model="checked" v-bind="variant" label="Include references" />
  <kit.LocaleSelector v-else-if="name === 'LocaleSelector'" v-model="locale" :options="locales" label="Language" v-bind="variant" />
  <NativeSelect v-else-if="name === 'NativeSelect'" v-model="format" aria-label="Export format" v-bind="variant">
    <option v-for="option in options" :key="option.value" :value="option.value">{{ option.label }}</option>
  </NativeSelect>
  <kit.NumberInput v-else-if="name === 'NumberInput'" v-model="number" aria-label="Spacing" :min="0" :max="100" v-bind="variant" />
  <OpacityInput v-else-if="name === 'OpacityInput'" v-model="alpha" v-bind="variant" />
  <template v-else-if="name === 'Questionnaire'">
    <Questionnaire :questions="questions" @submit="completed = true" />
    <output v-if="completed">Export options saved.</output>
  </template>
  <kit.RadioGroup v-else-if="name === 'RadioGroup'" label="Export format" :model-value="format" :options="options" @update:model-value="format = $event ?? ''" v-bind="variant" />
  <kit.SearchField v-else-if="name === 'SearchField'" v-model="text" aria-label="Search collections" placeholder="Search collections" v-bind="variant" />
  <kit.SearchInput v-else-if="name === 'SearchInput'" v-model="text" aria-label="Search collections" placeholder="Search collections" v-bind="variant" />
  <SegmentedControl v-else-if="name === 'SegmentedControl'" v-model="format" label="Export format" :items="segments ?? options" v-bind="variant" />
  <kit.Select v-else-if="name === 'Select'" v-model="format" label="Export format" :items="options" searchable search-placeholder="Search formats" v-bind="variant" />
  <template v-else-if="name === 'Slider'">
    <Slider v-bind="variant" v-model="percent" label="Saturation" />
    <output>{{ percent }}%</output>
  </template>
  <Switch v-else-if="name === 'Switch'" v-model="checked" v-bind="variant" label="Enable notifications" />
  <Textarea v-else-if="name === 'Textarea'" v-model="text" aria-label="Export notes" placeholder="Add export notes" :rows="4" v-bind="variant" />
  <ThemePicker v-else-if="name === 'ThemePicker'" v-model="theme" v-bind="variant" />
</template>
