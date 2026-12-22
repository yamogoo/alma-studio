<template>
  <Input class="resolved-input" :class="{ 'resolved-input--leading': content.leading || item?.slots?.['leading-slot'] }"
    :style="compiled ? {...typeStyle,width:styles.root.width} : controlGeometry(styles.root, radiusStrategy === 'harmonic')" :radius-strategy="radiusStrategy"
    :model-value="modelValue" :type="type ?? 'text'" :disabled="disabled" :placeholder="content.placeholder"
    :aria-label="label ?? 'Component input'" :invalid="invalid" :aria-invalid="invalid || undefined" @update:model-value="$emit('update:modelValue', $event)">
    <template #leading-slot>
      <ResolvedIcon v-if="content.leading" data-builtin="leading" :name="content.leadingGlyph || content.glyph" :style="styles.icon" />
      <SpecimenChildren v-if="item?.slots?.['leading-slot']" :item="item" side="leading-slot" :icon="styles.icon" />
    </template>
    <template #trailing-slot>
      <ResolvedIcon v-if="content.trailing" data-builtin="trailing" :name="content.trailingGlyph || content.glyph" :style="styles.icon" />
      <SpecimenChildren v-if="item?.slots?.['trailing-slot']" :item="item" side="trailing-slot" :icon="styles.icon" />
      <slot name="trailing-slot" />
    </template>
  </Input>
</template>
<script setup lang="ts">
import SpecimenChildren from './SpecimenChildren.vue';
import type { Composition } from '../product/brand';

import { Input, type RadiusStrategy } from '@alma-tokens/ds-vue';
import type { CSSProperties } from 'vue';
import type { SpecimenContent } from '../specifications';
import ResolvedIcon from './ResolvedIcon.vue';
import { controlGeometry } from './controlGeometry';

defineProps<{item?: Composition;
  compiled?:boolean; typeStyle?: CSSProperties;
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
