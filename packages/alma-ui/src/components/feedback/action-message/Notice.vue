<script setup lang="ts">
import ActionMessage from './ActionMessage.vue'
import type { MessageDismissReason, MessageIntent } from './actionMessage'

const open = defineModel<boolean>({ default: true })
withDefaults(defineProps<{
  label?: string
  intent?: MessageIntent
  closable?: boolean
  delay?: number
  closeLabel?: string
}>(), { intent: 'neutral', closable: true, delay: 5000 })
defineEmits<{ close: [reason: MessageDismissReason] }>()
</script>

<template>
  <ActionMessage
    v-model="open"
    :label="label"
    :intent="intent"
    :closable="closable"
    :close-label="closeLabel"
    :duration="delay"
    @close="$emit('close', $event)"
  >
    <template v-if="$slots.icon" #icon><slot name="icon" /></template>
    <template v-if="$slots.default" #default><slot /></template>
    <template v-if="$slots.actions" #actions><slot name="actions" /></template>
  </ActionMessage>
</template>
