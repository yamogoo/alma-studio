<script setup lang="ts">
import ActionMessage from '../action-message/ActionMessage.vue'
import type { MessageIntent } from '../action-message/actionMessage'
defineProps<{ title?: string; description?: string; intent?: MessageIntent; size?: 'sm' | 'md' }>()
</script>

<template>
  <ActionMessage :title="title" :description="description" :intent="intent" :size="size" :closable="false">
    <template v-if="$slots.icon" #icon><slot name="icon" /></template>
    <template v-if="$slots.default" #default><slot /></template>
    <template v-if="$slots.actions" #actions><slot name="actions" /></template>
  </ActionMessage>
</template>
