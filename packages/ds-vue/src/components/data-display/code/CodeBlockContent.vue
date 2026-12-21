<script setup lang="ts">
import { dsPrefix } from '@alma-tokens/tokens/prefix'
defineProps<{ wrap?: boolean }>()
</script>

<template>
  <pre :class="dsPrefix + '-code-block-content'" data-slot="code-block-content" :data-wrap="wrap || undefined" tabindex="0"><code data-slot="code-block-code"><slot /></code></pre>
</template>

<style scoped lang="scss">
@use "../../../../../tokens/scss/prefix" as *;

.#{$prefix}-code-block-content {
  margin: 0;
  min-width: 0;
  min-height: 0;
  overflow: auto;
  padding: var(--#{$prefix}-code-block-inset);
  font: inherit;
  &[data-wrap] { white-space: pre-wrap; overflow-wrap: anywhere; }
  code { font: inherit; }
}
</style>
