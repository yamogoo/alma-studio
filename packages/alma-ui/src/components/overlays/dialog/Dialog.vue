<script setup lang="ts">
import { dsPrefix } from '@alma-tokens/tokens/prefix'

import { computed } from 'vue'
import { isClassicVersion } from '@alma-tokens/tokens/recipe-facets'
import { useAlmaTheme } from '../../../composables/useAlmaTheme'
import { Dialog } from '@ark-ui/vue/dialog'
import Button from '../../actions/button/Button.vue'
import { useScopedTeleport } from '../../../composables/useScopedTeleport'

const teleportTarget = useScopedTeleport()
const open = defineModel<boolean>('open', { default: false })
const props = defineProps<{
  title: string
  description?: string
  closeLabel?: string
  contentClass?: string
  backdropClass?: string
  theme?: 'light' | 'dark'
  role?: 'dialog' | 'alertdialog'
  initialFocusEl?: () => HTMLElement | null
  side?: 'start' | 'end' | 'top' | 'bottom'
}>()
const { theme: preset } = useAlmaTheme()
const project = computed(() => !props.side && isClassicVersion(preset.value.overrides.controlSurface?.revision) || undefined)
defineSlots<{ default(): unknown; trigger?(): unknown; footer?(): unknown }>()
</script>
<template>
  <Dialog.Root v-model:open="open" :role="role" :initial-focus-el="initialFocusEl" :close-on-interact-outside="role !== 'alertdialog'" lazy-mount unmount-on-exit>
    <Dialog.Trigger v-if="$slots.trigger" as-child><slot name="trigger" /></Dialog.Trigger>
    <Teleport :to="teleportTarget">
      <Dialog.Backdrop :data-dialog-surface="project" :class="[`${dsPrefix}-dialog__backdrop`, backdropClass]"  :data-theme="theme" />
      <Dialog.Positioner :data-dialog-surface="project" :class="`${dsPrefix}-dialog__positioner`" :data-theme="theme" :data-side="side">
        <Dialog.Content :data-dialog-surface="project" :data-alma-scope="project" :class="[`${dsPrefix}-dialog__content`, contentClass]">
          <Dialog.Title :class="`${dsPrefix}-dialog__title`">{{ title }}</Dialog.Title>
          <Dialog.Description v-if="description" :class="`${dsPrefix}-dialog__description`">
            {{ description }}
          </Dialog.Description>
          <slot />
          <slot v-if="$slots.footer" name="footer" />
          <Dialog.CloseTrigger v-else as-child>
            <Button v-if="project" intent="neutral" size="sm" treatment="outline">{{ closeLabel ?? 'Close' }}</Button>
            <Button v-else variant="transparent">{{ closeLabel ?? 'Close' }}</Button>
          </Dialog.CloseTrigger>
        </Dialog.Content>
      </Dialog.Positioner>
    </Teleport>
  </Dialog.Root>
</template>
