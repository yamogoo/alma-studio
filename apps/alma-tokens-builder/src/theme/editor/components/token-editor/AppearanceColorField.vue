<template>
  <div class="appearance-color-field" :class="{ 'has-key-color': keyColor }">
    <TokenReferenceField
      v-slot="{ paletteReference }"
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
    >
      <small v-if="keyColor && paletteReference" class="key-color-reference">→ {{ paletteReference }}</small>
    </TokenReferenceField>
    <AppearanceOpacityControl :base-opacity="baseOpacity" @update:base-opacity="$emit('update:baseOpacity',$event)" compact stacked :path="path" :mode="mode" :scope="opacityScope" :readonly="readonly" :key-color="keyColor"/>
    <KeyColorActions v-if="!readonly && path.startsWith('theme/default/archetypes/')" :path="path" :mode="mode" :reference="modelValue??''"/>
    <slot/>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { isMetaColor } from '../../metaColors';
import KeyColorActions from './KeyColorActions.vue';
import TokenReferenceField from './TokenReferenceField.vue';
import AppearanceOpacityControl from './AppearanceOpacityControl.vue';
import type { ThemeMode } from '../../domain';
import type { EditorValueStatus } from '../../tokenAuthoring';

const props = defineProps<{
  modelValue?: string;
  baseOpacity?: string | null;
  options: readonly { value: string | number; label: string }[];
  path: string;
  mode: ThemeMode;
  status?: EditorValueStatus;
  readonly?: boolean;
  resettable?: boolean;
  label?: string;
  opacityScope?: 'global' | 'local';
}>();
const keyColor = computed(() => props.modelValue && isMetaColor(props.modelValue) ? props.modelValue : undefined);
defineEmits<{ 'update:baseOpacity':[value:string]; 'update:modelValue': [value: string]; reset: [] }>();
</script>

<style scoped lang="scss">
@use '../../../../../../../packages/tokens/scss/foundation/metrics/spacing.scss' as *;
@use '../../../../../../../packages/tokens/scss/foundation/typography/metrics.scss' as type;
.appearance-color-field {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  align-content: center;
  gap: $spacing-4;
  width: 100%;
  min-width: 0;
}
.appearance-color-field :deep(.key-color-reference) {
  display: block;
  text-align: end;
  color: var(--workspace-muted);
  font-size: type.$font-size-1;
  line-height: $spacing-5;
}
.appearance-color-field.has-key-color { row-gap: $spacing-2; }
.appearance-color-field.has-key-color > .token-reference-cell { row-gap: $spacing-1; }
</style>
