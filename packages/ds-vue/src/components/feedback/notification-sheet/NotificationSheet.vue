<script setup lang="ts">
import { dsPrefix } from '@alma-tokens/tokens/prefix'

import { Dialog } from '@ark-ui/vue/dialog'
import { provide, ref, watch } from 'vue'
import { useDismissTimer } from '../../../composables/useDismissTimer'
import { closeNotificationSheet, type NotificationSheetCloseReason } from './notificationSheet'
import { useScopedTeleport } from '../../../composables/useScopedTeleport'

const teleportTarget = useScopedTeleport()

const open = defineModel<boolean>({ default: false })
const props = withDefaults(defineProps<{
  label?: string
  position?: 'top' | 'bottom'
  size?: 'md'
  intent?: 'neutral' | 'danger'
  overlay?: boolean
  closeOnBackdrop?: boolean
  closeOnEscape?: boolean
  delay?: number
}>(), { label: 'Notification', position: 'bottom', size: 'md', intent: 'neutral', closeOnBackdrop: true, closeOnEscape: true, delay: 0 })
const emit = defineEmits<{ close: [reason: NotificationSheetCloseReason] }>()
const hovered = ref(false)
const focused = ref(false)
let reason: NotificationSheetCloseReason = 'manual'
watch(open, isOpen => {
  if (isOpen) return
  hovered.value = false
  focused.value = false
})

function close(value: NotificationSheetCloseReason) {
  if (!open.value) return
  open.value = false
  emit('close', value)
}

function updateOpen(value: boolean) {
  if (value) open.value = true
  else close(reason)
  reason = 'manual'
}

function onFocusOut(event: FocusEvent) {
  focused.value = event.relatedTarget instanceof Node && (event.currentTarget as HTMLElement).contains(event.relatedTarget)
}

provide(closeNotificationSheet, () => close('manual'))
useDismissTimer(() => open.value && !props.overlay, () => props.delay, () => close('timeout'), () => hovered.value || focused.value)
</script>

<template>
  <Dialog.Root
    :open="open"
    :aria-label="label"
    :modal="overlay"
    :trap-focus="overlay"
    :prevent-scroll="overlay"
    :restore-focus="overlay"
    :initial-focus-el="overlay ? undefined : () => false"
    :close-on-escape="closeOnEscape"
    :close-on-interact-outside="overlay && closeOnBackdrop"
    lazy-mount
    unmount-on-exit
    @update:open="updateOpen"
    @escape-key-down="reason = 'escape'"
    @pointer-down-outside="overlay && closeOnBackdrop && (reason = 'backdrop')"
  >
    <Teleport :to="teleportTarget" :disabled="!overlay">
      <Dialog.Backdrop v-if="overlay" :class="`${dsPrefix}-notification-sheet__backdrop`" />
      <Dialog.Positioner :class="`${dsPrefix}-notification-sheet__positioner`" :data-position="position" :data-overlay="overlay">
        <Dialog.Content
          :class="`${dsPrefix}-notification-sheet`"
          :role="overlay ? 'dialog' : 'status'"
          :data-intent="intent"
          :data-size="size"
          @mouseenter="hovered = true"
          @mouseleave="hovered = false"
          @focusin="focused = true"
          @focusout="onFocusOut"
        >
          <slot :close="() => close('manual')" />
        </Dialog.Content>
      </Dialog.Positioner>
    </Teleport>
  </Dialog.Root>
</template>

<style scoped lang="scss">
@use "../../../../../tokens/scss/prefix" as *;
@use "../../../styles/backgroundEffects" as effects;

.#{$prefix}-notification-sheet__backdrop {
  position: fixed;
  inset: 0;
  z-index: var(--#{$prefix}-zindex-overlay);
  background: var(--#{$prefix}-color-overlay-bg);
}
.#{$prefix}-notification-sheet__positioner {
  position: absolute;
  inset: 0;
  z-index: var(--#{$prefix}-zindex-2);
  pointer-events: none;
  display: grid;
  justify-items: center;
  align-items: end;
}
.#{$prefix}-notification-sheet__positioner[data-overlay='true'] { position: fixed; z-index: var(--#{$prefix}-zindex-overlay-content); }
.#{$prefix}-notification-sheet__positioner[data-position='top'] { align-items: start; }
.#{$prefix}-notification-sheet {
  pointer-events: auto;
  inline-size: min(100%, var(--#{$prefix}-sizing-notification-width));
  @include effects.backdrop(popover);
  background-color: var(--#{$prefix}-color-popover-default-bg);
  color: var(--#{$prefix}-color-text-primary-fg);
  border: var(--#{$prefix}-sizing-archetype-separator-default-borderwidth) solid var(--#{$prefix}-color-popover-default-border);
}
.#{$prefix}-notification-sheet[data-size='md'] {
  padding: var(--#{$prefix}-sizing-archetype-popover-md-paddingblock) var(--#{$prefix}-sizing-archetype-popover-md-paddinginline);
  border-radius: var(--#{$prefix}-sizing-archetype-popover-md-radius);
}
.#{$prefix}-notification-sheet[data-intent='danger'] {
  background: var(--#{$prefix}-color-message-danger-bg);
  color: var(--#{$prefix}-color-message-danger-fg);
  border-color: var(--#{$prefix}-color-message-danger-border);
}
</style>
