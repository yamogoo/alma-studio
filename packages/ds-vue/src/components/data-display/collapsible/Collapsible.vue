<script setup lang="ts">
import { Collapsible } from '@ark-ui/vue/collapsible'
import Button from '../../actions/button/Button.vue'
const open = defineModel<boolean>('open', { default: false })
defineProps<{ label: string; disabled?: boolean }>()
</script>

<template>
  <Collapsible.Root v-model:open="open" :disabled="disabled">
    <Collapsible.Trigger as-child>
      <slot name="trigger" :open="open"><Button size="md" intent="action" treatment="transparent" :disabled="disabled">{{ label }}</Button></slot>
    </Collapsible.Trigger>
    <Collapsible.Content><slot /></Collapsible.Content>
  </Collapsible.Root>
</template>
