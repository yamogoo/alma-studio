<template>
  <Input class="resolved-input" :class="{ 'resolved-input--leading': content.leading }"
    :style="controlGeometry(styles.root, radiusStrategy === 'harmonic')" :radius-strategy="radiusStrategy"
    :model-value="modelValue" :type="type ?? 'text'" :disabled="disabled" :placeholder="content.placeholder"
    :aria-label="label ?? 'Component input'" :aria-invalid="invalid || undefined" @update:model-value="$emit('update:modelValue', $event)">
    <template #leading-slot><ResolvedIcon v-if="content.leading" :name="content.glyph" :style="styles.icon" /></template>
    <template #trailing-slot>
      <ResolvedIcon v-if="content.trailing" :name="content.glyph" :style="styles.icon" />
      <slot name="trailing-slot" />
    </template>
  </Input>
</template>
<script setup lang="ts">
import { Input, type RadiusStrategy } from '@alma-tokens/ds-vue';
import type { CSSProperties } from 'vue';
import type { SpecimenContent } from '../specifications';
import ResolvedIcon from './ResolvedIcon.vue';
import { controlGeometry } from './controlGeometry';

defineProps<{
  styles: Record<string, CSSProperties>;
  content: SpecimenContent;
  modelValue: string;
  radiusStrategy?: RadiusStrategy;
  type?: string;
  disabled?: boolean;
  invalid?: boolean;
  label?: string;
}>();
defineEmits<{ 'update:modelValue': [value: string] }>();
</script>
