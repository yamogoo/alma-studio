<script setup lang="ts">
import { dsPrefix } from '@alma-tokens/tokens/prefix'

import { Dialog } from '@ark-ui/vue/dialog'
import Button from '../../actions/button/Button.vue'
import { useScopedTeleport } from '../../../composables/useScopedTeleport'

const teleportTarget = useScopedTeleport()
const open = defineModel<boolean>('open', { default: false })
defineProps<{
  title: string
  description?: string
  contentClass?: string
  backdropClass?: string
  theme?: 'light' | 'dark'
  role?: 'dialog' | 'alertdialog'
  initialFocusEl?: () => HTMLElement | null
  side?: 'start' | 'end' | 'top' | 'bottom'
}>()
defineSlots<{ default(): unknown; trigger?(): unknown; footer?(): unknown }>()
</script>
<template>
  <Dialog.Root v-model:open="open" :role="role" :initial-focus-el="initialFocusEl" :close-on-interact-outside="role !== 'alertdialog'" lazy-mount unmount-on-exit>
    <Dialog.Trigger v-if="$slots.trigger" as-child><slot name="trigger" /></Dialog.Trigger>
    <Teleport :to="teleportTarget">
      <Dialog.Backdrop :class="[`${dsPrefix}-dialog__backdrop`, backdropClass]"  :data-theme="theme" />
      <Dialog.Positioner :class="`${dsPrefix}-dialog__positioner`" :data-theme="theme" :data-side="side">
        <Dialog.Content :class="[`${dsPrefix}-dialog__content`, contentClass]">
          <Dialog.Title :class="`${dsPrefix}-dialog__title`">{{ title }}</Dialog.Title>
          <Dialog.Description v-if="description" :class="`${dsPrefix}-dialog__description`">
            {{ description }}
          </Dialog.Description>
          <slot />
          <slot v-if="$slots.footer" name="footer" />
          <Dialog.CloseTrigger v-else as-child>
            <Button variant="transparent">Close</Button>
          </Dialog.CloseTrigger>
        </Dialog.Content>
      </Dialog.Positioner>
    </Teleport>
  </Dialog.Root>
</template>
