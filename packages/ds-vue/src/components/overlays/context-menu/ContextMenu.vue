<script setup lang="ts">
import Menu from '../menu/Menu.vue'
import type { MenuItem } from '../menu/menu'
const open = defineModel<boolean>('open', { default: false })
defineProps<{ items: readonly MenuItem[]; label?: string; disabled?: boolean }>()
defineEmits<{ select: [item: MenuItem] }>()
</script>

<template>
  <Menu v-model:open="open" context :items="items" :label="label" :disabled="disabled" @select="$emit('select', $event)">
    <template #trigger><slot /></template>
  </Menu>
</template>
