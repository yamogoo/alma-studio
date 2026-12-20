<script setup lang="ts">
import { ref } from 'vue';
import {
  Calendar, Checkbox, ColorInput, ColorPicker, ColorPickerSlider, DatePicker, InputGroup, InputOTP, Label,
  LabeledCheckbox, LocaleSelector, NativeSelect, NumberInput, OpacityInput, Questionnaire, RadioGroup,
  SearchField, SearchInput, SegmentedControl, Select, Slider, Switch, Text, TextInput, Textarea, ThemePicker,
  type QuestionnaireQuestion,
} from '@alma-tokens/ds-vue';
import type { ComponentName } from './entries';

defineProps<{ name: ComponentName }>();

const text = ref('');
const number = ref<number | ''>(24);
const percent = ref(60);
const alpha = ref(0.6);
const checked = ref(false);
const color = ref('#6854c5');
const format = ref('css');
const locale = ref('en');
const theme = ref<'light' | 'dark' | 'system'>('system');
const date = ref(['2026-06-12']);
const completed = ref(false);
const options = [{ value: 'css', label: 'CSS' }, { value: 'json', label: 'JSON' }, { value: 'scss', label: 'SCSS' }];
const locales = [{ value: 'en', label: 'English' }, { value: 'ru', label: 'Русский' }];
const questions: QuestionnaireQuestion[] = [
  { id: 'format', type: 'single', label: 'Export format', required: true, options },
  { id: 'description', type: 'text', label: 'Export notes' },
];
</script>

<template>
  <Calendar v-if="name === 'Calendar'" v-model="date" label="Export calendar" locale="en-US" />
  <label v-else-if="name === 'Checkbox'" class="example-row"><Checkbox v-model="checked" /> Include references</label>
  <ColorInput v-else-if="name === 'ColorInput'" v-model="color" v-model:alpha="alpha" aria-label="Accent color" />
  <ColorPicker v-else-if="name === 'ColorPicker'" v-model="color" v-model:alpha="alpha" swatch-aria-label="Accent color" />
  <template v-else-if="name === 'ColorPickerSlider'">
    <ColorPickerSlider v-model="alpha" label="Opacity" />
    <output>{{ Math.round(alpha * 100) }}%</output>
  </template>
  <DatePicker v-else-if="name === 'DatePicker'" v-model="date" label="Choose a date" locale="en-US" />
  <InputGroup v-else-if="name === 'InputGroup'" v-model="text" aria-label="Project URL" placeholder="example.com">
    <template #leading-slot><Text color="secondary">https://</Text></template>
  </InputGroup>
  <InputOTP v-else-if="name === 'InputOTP'" label="Verification code" :length="4" />
  <template v-else-if="name === 'Label'">
    <Label for="preview-collection" required>Collection name</Label>
    <TextInput id="preview-collection" v-model="text" required placeholder="Workspace" />
  </template>
  <LabeledCheckbox v-else-if="name === 'LabeledCheckbox'" v-model="checked" label="Include references" />
  <LocaleSelector v-else-if="name === 'LocaleSelector'" v-model="locale" :options="locales" label="Language" />
  <NativeSelect v-else-if="name === 'NativeSelect'" v-model="format" aria-label="Export format">
    <option v-for="option in options" :key="option.value" :value="option.value">{{ option.label }}</option>
  </NativeSelect>
  <NumberInput v-else-if="name === 'NumberInput'" v-model="number" aria-label="Spacing" :min="0" :max="100" />
  <OpacityInput v-else-if="name === 'OpacityInput'" v-model="alpha" />
  <template v-else-if="name === 'Questionnaire'">
    <Questionnaire :questions="questions" @submit="completed = true" />
    <output v-if="completed">Export options saved.</output>
  </template>
  <RadioGroup v-else-if="name === 'RadioGroup'" label="Export format" :model-value="format" :options="options" @update:model-value="format = $event ?? ''" />
  <SearchField v-else-if="name === 'SearchField'" v-model="text" aria-label="Search collections" placeholder="Search collections" />
  <SearchInput v-else-if="name === 'SearchInput'" v-model="text" aria-label="Search collections" placeholder="Search collections" />
  <SegmentedControl v-else-if="name === 'SegmentedControl'" v-model="format" label="Export format" :items="options" />
  <Select v-else-if="name === 'Select'" v-model="format" label="Export format" :items="options" searchable search-placeholder="Search formats" />
  <template v-else-if="name === 'Slider'">
    <Slider v-model="percent" label="Saturation" />
    <output>{{ percent }}%</output>
  </template>
  <Switch v-else-if="name === 'Switch'" v-model="checked" label="Enable notifications" />
  <Textarea v-else-if="name === 'Textarea'" v-model="text" aria-label="Export notes" placeholder="Add export notes" :rows="4" />
  <ThemePicker v-else-if="name === 'ThemePicker'" v-model="theme" />
</template>
