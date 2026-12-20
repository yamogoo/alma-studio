<template>
  <div class="appearance-color-field">
    <TokenReferenceField
      compact
      :model-value="modelValue"
      :options="options"
      :target="path"
      :mode="mode"
      :status="status"
      :readonly="readonly"
      :resettable="resettable"
      :label="label"
      @update:model-value="$emit('update:modelValue', $event)"
      @reset="$emit('reset')"
    />
    <AppearanceOpacityControl compact stacked :path="path" :mode="mode" :scope="opacityScope" :readonly="readonly"/>
    <slot/>
  </div>
</template>

<script setup lang="ts">
import TokenReferenceField from './TokenReferenceField.vue';
import AppearanceOpacityControl from './AppearanceOpacityControl.vue';
import type { ThemeMode } from '../../domain';
import type { EditorValueStatus } from '../../token-authoring';

defineProps<{
  modelValue?: string;
  options: readonly { value: string | number; label: string }[];
  path: string;
  mode: ThemeMode;
  status?: EditorValueStatus;
  readonly?: boolean;
  resettable?: boolean;
  label?: string;
  opacityScope?: 'global' | 'local';
}>();
defineEmits<{ 'update:modelValue': [value: string]; reset: [] }>();
</script>

<style scoped lang="scss">
@use '../../../../../../../packages/tokens/scss/foundation/metrics/spacing.scss' as *;
.appearance-color-field {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  align-content: center;
  gap: $spacing-4;
  width: 100%;
  min-width: 0;
}
</style>
