<script setup lang="ts">
import { Toggle as ArkToggle } from '@ark-ui/vue/toggle'
import Button from '../button/Button.vue'
import type { ButtonContract } from '../../../contracts/button'
const pressed = defineModel<boolean>({ default: false })
withDefaults(defineProps<Pick<ButtonContract, 'size' | 'intent' | 'treatment' | 'disabled' | 'radiusStrategy'>>(), { intent: 'action', treatment: 'transparent', size: 'md' })
</script>

<template>
  <ArkToggle.Root v-model:pressed="pressed" :disabled="disabled" as-child>
    <Button :pressed="pressed" :size="size" :intent="intent" :treatment="treatment" :disabled="disabled" :radius-strategy="radiusStrategy"><slot /></Button>
  </ArkToggle.Root>
</template>
