<script setup lang="ts">
import { ref } from 'vue'
import { AlmaThemeProvider, provideMaterialScene, type MaterialConfig } from '@alma-tokens/ds-vue'

defineProps<{ enabled?: boolean; config?: MaterialConfig; mode?: 'light' | 'dark' }>()
const source = ref<HTMLElement>()
provideMaterialScene({ source })
</script>

<template>
  <AlmaThemeProvider v-if="enabled" :overrides="config" :mode="mode" :data-theme="undefined" class="material-stage">
    <div ref="source" class="material-stage-grid" aria-hidden="true" />
    <slot />
  </AlmaThemeProvider>
  <slot v-else />
</template>

<style scoped lang="scss">
@use "../../../../../../packages/tokens/scss/prefix" as *;
.material-stage { position: relative; isolation: isolate; display: grid; place-items: center; min-width: 0; padding: 24px; }
.material-stage-grid {
  position: absolute; inset: 0; z-index: -1; pointer-events: none;
  background:
    repeating-linear-gradient(90deg, transparent 0 19px, #74829b80 19px 20px),
    repeating-linear-gradient(0deg, transparent 0 19px, #74829b80 19px 20px),
    linear-gradient(125deg, #7280e680, transparent 48%, #42b49e80), var(--#{$prefix}-color-canvas-bg);
}
</style>
