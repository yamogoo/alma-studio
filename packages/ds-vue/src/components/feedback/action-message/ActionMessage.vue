<script setup lang="ts">
import { useToastContext } from '@ark-ui/vue/toast'
import { Presence } from '@ark-ui/vue/presence'
import { dsPrefix } from '@alma-tokens/tokens/prefix'

import { computed, ref, watch } from 'vue'
import IconButton from '../../actions/icon-button/IconButton.vue'
import Text from '../../data-display/text/Text.vue'
import { useDismissTimer } from '../../../composables/useDismissTimer'
import type { ActionMessageOptions, MessageDismissReason } from './actionMessage'

const open = defineModel<boolean>({ default: true })
const props = withDefaults(defineProps<ActionMessageOptions>(), {
  intent: 'neutral',
  size: 'md',
  closable: true,
  duration: 0,
  closeLabel: 'Dismiss message',
})
const emit = defineEmits<{ close: [reason: MessageDismissReason] }>()
const toast = useToastContext()
const toastProps = computed(() => {
  if (!toast) return {}
  // The Alma provider retains its grid geometry and the message copy owns
  // its announcement role. The Ark machine still owns toast interaction.
  const { style, role, 'aria-atomic': atomic, tabIndex, tabindex, ...root } =
    toast.value.getRootProps() as Record<string, unknown>
  return root
})
const hovered = ref(false)
const focused = ref(false)
watch([hovered, focused], ([isHovered, isFocused]) => {
  if (isHovered || isFocused) toast?.value.pause()
  else toast?.value.resume()
})
watch(open, isOpen => {
  if (isOpen) return
  hovered.value = false
  focused.value = false
})

function close(reason: MessageDismissReason) {
  if (!open.value) return
  open.value = false
  emit('close', reason)
}

useDismissTimer(() => open.value && !toast, () => props.duration, () => close('timeout'), () => hovered.value || focused.value)

function onFocusOut(event: FocusEvent) {
  focused.value = event.relatedTarget instanceof Node && (event.currentTarget as HTMLElement).contains(event.relatedTarget)
}
</script>

<template>
  <Presence
    v-if="open" :present="open" v-bind="toastProps"
    :class="`${dsPrefix}-action-message`"
    :data-size="size"
    :data-intent="intent"
    @mouseenter="hovered = true"
    @mouseleave="hovered = false"
    @focusin="focused = true"
    @focusout="onFocusOut"
  >
    <span v-if="$slots.icon" :class="`${dsPrefix}-action-message__icon`" aria-hidden="true"><slot name="icon" /></span>
    <div :class="`${dsPrefix}-action-message__copy`" :role="intent === 'danger' ? 'alert' : 'status'">
      <Text v-if="title" as="strong" variant="label-md">{{ title }}</Text>
      <Text v-if="$slots.default || label || description" as="span" variant="body-sm">
        <slot>{{ description ?? label }}</slot>
      </Text>
    </div>
    <div v-if="$slots.actions || closable" :class="`${dsPrefix}-action-message__actions`">
      <slot name="actions" />
      <IconButton v-if="closable" name="close-small" :size="size" :label="closeLabel" @click="close('manual')" />
    </div>
  </Presence>
</template>

<style scoped lang="scss">
@use "../../../../../tokens/scss/prefix" as *;
@use "../../../styles/backgroundEffects" as effects;

.#{$prefix}-action-message {
  --message-bg: var(--#{$prefix}-color-message-neutral-bg);
  --message-border: var(--#{$prefix}-color-message-neutral-border);
  --message-fg: var(--#{$prefix}-color-message-neutral-fg);
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--#{$prefix}-sizing-spacing-2) var(--#{$prefix}-sizing-spacing-6);
  border: var(--#{$prefix}-sizing-archetype-separator-default-borderwidth) solid var(--message-border);
  @include effects.backdrop(message);
  background-color: var(--message-bg);
  color: var(--message-fg);
}
.#{$prefix}-action-message[data-intent='info'] {
  --message-bg: var(--#{$prefix}-color-message-info-bg);
  --message-border: var(--#{$prefix}-color-message-info-border);
  --message-fg: var(--#{$prefix}-color-message-info-fg);
}
.#{$prefix}-action-message[data-intent='warning'] {
  --message-bg: var(--#{$prefix}-color-message-warning-bg);
  --message-border: var(--#{$prefix}-color-message-warning-border);
  --message-fg: var(--#{$prefix}-color-message-warning-fg);
}
.#{$prefix}-action-message[data-intent='danger'] {
  --message-bg: var(--#{$prefix}-color-message-danger-bg);
  --message-border: var(--#{$prefix}-color-message-danger-border);
  --message-fg: var(--#{$prefix}-color-message-danger-fg);
}
.#{$prefix}-action-message[data-intent='success'] {
  --message-bg: var(--#{$prefix}-color-message-success-bg);
  --message-border: var(--#{$prefix}-color-message-success-border);
  --message-fg: var(--#{$prefix}-color-message-success-fg);
}
.#{$prefix}-action-message[data-size='md'] {
  padding: var(--#{$prefix}-sizing-spacing-6) var(--#{$prefix}-sizing-spacing-control);
  border-radius: var(--#{$prefix}-sizing-radius-control);
}
.#{$prefix}-action-message[data-size='sm'] {
  padding: var(--#{$prefix}-sizing-archetype-popover-sm-paddingblock) var(--#{$prefix}-sizing-archetype-popover-sm-paddinginline);
  border-radius: var(--#{$prefix}-sizing-archetype-popover-sm-radius);
}
.#{$prefix}-action-message__copy { display: grid; flex: 1; min-inline-size: 0; overflow-wrap: anywhere; }
.#{$prefix}-action-message__actions, .#{$prefix}-action-message__icon { display: inline-flex; align-items: center; gap: var(--#{$prefix}-sizing-spacing-4); }
</style>
