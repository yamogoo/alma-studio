<script setup lang="ts">
import { computed } from 'vue';
import { Icon, Text, dsPrefix } from '@alma-tokens/ds-vue';
import type { CSSProperties } from 'vue';
import type { CompositionSample } from './canvasContract';

const props = defineProps<{ recipe: CompositionSample }>();
const owner = computed(() => props.recipe.owner);
function token(...slots: string[]) {
  const name = slots.map(slot => props.recipe.tokens[slot]).find(Boolean);
  return name ? `var(${name})` : undefined;
}
const surface = computed<CSSProperties>(() => ({
  background: token('background', 'state/default/background'),
  color: token('foreground', 'state/default/foreground'),
  borderColor: token('border', 'state/default/border'),
  borderStyle: token('border', 'state/default/border') ? 'solid' : undefined,
  borderWidth: token('border', 'state/default/border') ? `var(--${dsPrefix}-sizing-strokewidth-2)` : undefined,
  borderRadius: token('radius'),
  paddingInlineStart: token('inset/inlineStart', 'inset/inline', 'paddingInline', 'inset'),
  paddingInlineEnd: token('inset/inlineEnd', 'inset/inline', 'paddingInline', 'inset'),
  paddingBlockStart: token('inset/blockStart', 'inset/block', 'paddingBlock', 'inset'),
  paddingBlockEnd: token('inset/blockEnd', 'inset/block', 'paddingBlock', 'inset'),
  gap: token('gap'),
}));
const effectOwner = computed(() => ['canvas', 'page', 'sidebar', 'panel', 'card', 'modal', 'popover', 'tooltip'].includes(owner.value)
  ? owner.value : owner.value === 'control' ? 'surface-treatment-solid' : owner.value === 'item' ? 'surface-treatment-transparent' : undefined);
const effect = computed(() => effectOwner.value ? `var(--${dsPrefix}-effect-background-${effectOwner.value}-filter, none)` : 'none');
</script>

<template>
  <div v-if="owner === 'track'" class="composition-track" :style="{ background: token('background'), height: token('thickness') }" />
  <div v-else-if="owner === 'thumb'" class="composition-primitive" :style="{ ...surface, width: token('minMainAxisSize'), height: token('crossAxisSize') }" />
  <div v-else-if="owner === 'indicator'" class="composition-primitive" :style="{ ...surface, width: token('size'), height: token('size') }">
    <div :style="{ background: token('foreground'), borderRadius: token('radius'), width: token('innerSize'), height: token('innerSize') }" />
  </div>
  <div v-else-if="owner === 'thumbnail'" class="composition-primitive" :style="{ ...surface, width: token('size'), height: token('size') }">
    <Icon name="check" />
  </div>
  <Icon v-else-if="owner === 'icon'" name="check" label="Check" :style="{ color: token('foreground'), width: token('size'), height: token('size') }" />
  <div v-else-if="owner === 'separator'" class="composition-track" :style="{ background: token('default', 'default/border'), height: token('borderWidth') }" />
  <div v-else-if="owner === 'scrollbar'" class="composition-scrollbar" :style="{ background: token('track/background'), height: token('thickness'), margin: token('gutterInset') }">
    <div :style="{ background: token('thumb/background'), borderColor: token('thumb/border') }" />
  </div>
  <div v-else-if="owner === 'overlay'" class="composition-overlay" :style="{ background: token('background') }" />
  <div v-else class="composition-surface" :class="`composition-${owner}`" :style="{ ...surface, '--recipe-filter': effect, minHeight: token('minHeight', 'height') }">
    <Text variant="label-md" style="color: inherit">{{ owner[0].toUpperCase() + owner.slice(1) }}</Text>
    <Text v-if="['sidebar', 'panel', 'card', 'modal', 'popover', 'message'].includes(owner)" as="p" variant="body-sm" style="color: inherit">Collection settings</Text>
  </div>
</template>

<style scoped lang="scss">
@use '../../../../../../../packages/tokens/scss/prefix' as *;
.composition-surface {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: 100%;
  min-height: var(--#{$prefix}-sizing-size-9);
  @supports (backdrop-filter: blur(0px)) or (-webkit-backdrop-filter: blur(0px)) {
    backdrop-filter: var(--recipe-filter);
    -webkit-backdrop-filter: var(--recipe-filter);
  }
}
.composition-surface p { margin: 0; }
.composition-control, .composition-item, .composition-tooltip { width: auto; min-height: 0; }
.composition-track, .composition-scrollbar { width: 100%; border-radius: var(--#{$prefix}-sizing-radius-full); }
.composition-scrollbar > div { width: 40%; height: 100%; border: var(--#{$prefix}-sizing-strokewidth-2) solid; border-radius: inherit; }
.composition-primitive { display: grid; place-items: center; }
.composition-overlay { width: 100%; min-height: var(--#{$prefix}-sizing-size-9); border-radius: var(--#{$prefix}-sizing-radius-3); }
</style>
