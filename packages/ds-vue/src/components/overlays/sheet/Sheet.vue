<script setup lang="ts">
import Dialog from '../dialog/Dialog.vue'
const open = defineModel<boolean>('open', { default: false })
withDefaults(defineProps<{ title: string; description?: string; side?: 'start' | 'end' | 'top' | 'bottom' }>(), { side: 'end' })
</script>

<template>
  <Dialog v-model:open="open" :title="title" :description="description" :side="side">
    <template v-if="$slots.trigger" #trigger><slot name="trigger" /></template>
    <slot />
    <template v-if="$slots.footer" #footer><slot name="footer" /></template>
  </Dialog>
</template>
