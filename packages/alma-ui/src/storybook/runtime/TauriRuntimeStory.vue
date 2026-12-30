<script setup lang="ts">
import { dsPrefix } from '@alma-tokens/tokens/prefix'
import { onMounted, onUnmounted, useTemplateRef, watch } from 'vue'
import Button from '../../components/actions/button/Button.vue'
import Input from '../../components/forms/input/Input.vue'
import Badge from '../../components/feedback/badge/Badge.vue'
import Card from '../../components/surfaces/card/Card.vue'
import { createRuntimeContext, type AlmaRuntimeContext, type AlmaPlatform, type RuntimeConnection } from '../../runtime'
import type { Theme } from '../../composables/theme'
import '../../runtime/platform.scss'

const props = defineProps<{
  host: 'web' | Exclude<AlmaPlatform, 'unknown'>
  theme: Theme
  focused: boolean
  density: 'default' | 'compact' | 'comfortable'
}>()

const preview = useTemplateRef<HTMLElement>('preview')
let context: AlmaRuntimeContext | undefined
let connection: RuntimeConnection | undefined

function update() {
  connection?.update({
    runtime: props.host === 'web' ? 'web' : 'tauri',
    platform: props.host === 'web' ? 'unknown' : props.host,
    systemTheme: props.theme,
    focused: props.host === 'web' ? null : props.focused,
  })
}

onMounted(() => {
  context = createRuntimeContext({ root: preview.value!, storageKey: null }, value => {
    connection = value
    update()
  })
  void context.start()
})
watch(() => [props.host, props.theme, props.focused], update)
onUnmounted(() => context?.dispose())
</script>

<template>
  <section ref="preview" class="runtime-story" :data-density="density" aria-label="Simulated runtime">
    <Card>
      <div class="runtime-story__content">
        <header class="runtime-story__row">
          <strong>Workspace</strong>
          <Badge>{{ host === 'web' ? 'Web' : host }}</Badge>
        </header>
        <div :class="`${dsPrefix}-runtime-window-status`">{{ focused || host === 'web' ? 'Workspace ready' : 'Window inactive' }}</div>
        <Input model-value="Alma project" aria-label="Project name" />
        <div class="runtime-story__row">
          <Button intent="action" prominence="medium" size="md">Open project</Button>
          <Button intent="neutral" treatment="subtle" size="md">Settings</Button>
        </div>
      </div>
    </Card>
  </section>
</template>

<style lang="scss" scoped>
@use '../../../../tokens/scss/prefix' as *;
.runtime-story {
  padding: var(--#{$prefix}-sizing-spacing-9);
  color: var(--#{$prefix}-color-text-primary-fg);
  background: var(--#{$prefix}-color-canvas-bg);
}
.runtime-story__content {
  display: grid;
  gap: var(--#{$prefix}-sizing-spacing-7);
}
.runtime-story__row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--#{$prefix}-sizing-spacing-6);
}
</style>
