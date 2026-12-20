<script setup lang="ts">
import { dsPrefix } from '@alma-tokens/tokens/prefix'

import { computed } from 'vue'
import { Splitter } from '@ark-ui/vue/splitter'
const props = withDefaults(defineProps<{ label: string; orientation?: 'horizontal' | 'vertical'; firstMin?: number; secondMin?: number }>(), { orientation: 'horizontal', firstMin: 15, secondMin: 15 })
const size = defineModel<number[]>('size')
const panels = computed(() => [{ id: 'first', minSize: props.firstMin }, { id: 'second', minSize: props.secondMin }])
</script>

<template>
  <Splitter.Root v-model:size="size" :class="`${dsPrefix}-resizable`" :orientation="orientation" :panels="panels" :default-size="[50, 50]">
    <Splitter.Panel id="first" :class="`${dsPrefix}-resizable__panel`"><slot name="first" /></Splitter.Panel>
    <Splitter.ResizeTrigger id="first:second" :class="`${dsPrefix}-resizable__handle`" :aria-label="label" />
    <Splitter.Panel id="second" :class="`${dsPrefix}-resizable__panel`"><slot name="second" /></Splitter.Panel>
  </Splitter.Root>
</template>

<style scoped lang="scss">
@use "../../../../../tokens/scss/prefix" as *;

.#{$prefix}-resizable__panel { min-inline-size: 0; min-block-size: 0; overflow: auto; }
.#{$prefix}-resizable__handle {
  flex: none;
  border: 0;
  background: var(--#{$prefix}-color-separator-strong-border);
  padding: 0;
  inline-size: var(--#{$prefix}-sizing-spacing-3);
}
.#{$prefix}-resizable__handle[data-orientation='vertical'] { inline-size: 100%; block-size: var(--#{$prefix}-sizing-spacing-3); }
.#{$prefix}-resizable__handle:is(:hover, :focus-visible) { background: var(--#{$prefix}-color-text-accent-fg); }
</style>
