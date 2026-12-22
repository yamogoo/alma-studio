<template>
  <Button class="resolved-button" :as="buttonNeedsContainer(item?.slots) ? 'div' : 'button'" :style="compiled ? typeStyle : buttonGeometry(styles.root, radiusStrategy === 'harmonic')"
    :radius-strategy="radiusStrategy" :disabled="disabled" :aria-label="content.label || 'Button'" @click="$emit('activate')">
    <template v-if="content.leading || item?.slots?.leading" #leading-slot>
      <ResolvedIcon v-if="content.leading" data-builtin="leading" :name="content.leadingGlyph || content.glyph" :style="styles.icon" />
      <SpecimenChildren v-if="item?.slots?.leading" :item="item" side="leading" :icon="styles.icon" />
    </template>
    <span v-if="content.showLabel" data-builtin="label">{{ content.label }}</span>
    <SpecimenChildren v-if="item?.slots?.default" :item="item" side="default" :icon="styles.icon" />
    <template v-if="content.trailing || item?.slots?.trailing" #trailing-slot>
      <ResolvedIcon v-if="content.trailing" data-builtin="trailing" :name="content.trailingGlyph || content.glyph" :style="styles.icon" />
      <SpecimenChildren v-if="item?.slots?.trailing" :item="item" side="trailing" :icon="styles.icon" />
    </template>
  </Button>
</template>

<script setup lang="ts">
import SpecimenChildren from './SpecimenChildren.vue';
import type { Composition } from '../product/brand';

import { Button, type RadiusStrategy } from '@alma-tokens/ds-vue';
import type { CSSProperties } from 'vue';
import type { SpecimenContent } from '../specifications';
import ResolvedIcon from './ResolvedIcon.vue';
import { buttonNeedsContainer } from '../product/brand';
import { buttonGeometry } from './controlGeometry';

defineProps<{item?: Composition; compiled?:boolean; typeStyle?: CSSProperties; styles: Record<string, CSSProperties>; content: SpecimenContent; disabled?: boolean; radiusStrategy?: RadiusStrategy }>();
defineEmits<{ activate: [] }>();
</script>
