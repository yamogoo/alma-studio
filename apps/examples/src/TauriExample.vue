<script setup lang="ts">
import { ref } from 'vue'
import { Badge, Button, Card, Input, ThemePicker, useTheme, dsPrefix } from '@alma-tokens/ds-vue'
import { useAlmaRuntime } from '@alma-tokens/ds-vue/tauri'

const { runtime, platform, profile, isFocused, isMaximized, isFullscreen, scaleFactor, systemTheme, isReady } = useAlmaRuntime()
const { themeMode } = useTheme()
const name = ref('Alma project')
const saved = ref(name.value)
const show = (value: unknown) => value === null ? 'Unavailable' : String(value)
</script>

<template>
  <div :class="`${dsPrefix}-runtime-safe-area`">
  <main class="runtime-example">
    <Card>
      <div class="runtime-example__content">
        <header class="runtime-example__header">
          <h1>{{ saved }}</h1>
          <Badge>{{ runtime }}</Badge>
        </header>
        <p :class="`${dsPrefix}-runtime-window-status`" aria-live="polite">{{ isReady ? 'Runtime ready' : 'Reading runtime…' }}</p>
        <Input v-model="name" aria-label="Project name" />
        <Button intent="action" treatment="solid" size="md" @click="saved = name">Save project name</Button>
        <ThemePicker v-model="themeMode" />
        <dl class="runtime-example__state">
          <dt>Platform</dt><dd>{{ platform }}</dd>
          <dt>Foundation profile</dt><dd>{{ show(profile) }}</dd>
          <dt>System theme</dt><dd>{{ show(systemTheme) }}</dd>
          <dt>Focused</dt><dd>{{ show(isFocused) }}</dd>
          <dt>Maximized</dt><dd>{{ show(isMaximized) }}</dd>
          <dt>Fullscreen</dt><dd>{{ show(isFullscreen) }}</dd>
          <dt>Scale factor</dt><dd>{{ show(scaleFactor) }}</dd>
        </dl>
      </div>
    </Card>
  </main>
  </div>
</template>

<style lang="scss">
@use '@alma-tokens/tokens/scss/prefix' as *;
.runtime-example {
  display: grid;
  justify-items: center;
  padding: var(--#{$prefix}-sizing-spacing-9);
}
.runtime-example__content {
  display: grid;
  gap: var(--#{$prefix}-sizing-spacing-8);
  max-inline-size: var(--#{$prefix}-sizing-container-sm-maxwidth);
}
.runtime-example__header {
  display: flex;
  align-items: center;
  gap: var(--#{$prefix}-sizing-spacing-6);
}
.runtime-example h1, .runtime-example p { margin: 0; }
.runtime-example__state {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--#{$prefix}-sizing-spacing-5) var(--#{$prefix}-sizing-spacing-8);
  margin: 0;
}
.runtime-example__state dd { margin: 0; }
</style>
