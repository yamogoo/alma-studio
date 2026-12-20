<script setup lang="ts">
import { dsPrefix } from '@alma-tokens/tokens/prefix'

import { HoverCard } from '@ark-ui/vue/hover-card'
withDefaults(defineProps<{ placement?: NonNullable<HoverCard.RootProps['positioning']>['placement']; openDelay?: number; closeDelay?: number }>(), { placement: 'bottom-start', openDelay: 350, closeDelay: 250 })
const open = defineModel<boolean>('open', { default: false })
</script>

<template>
  <HoverCard.Root v-model:open="open" :positioning="{ placement }" :open-delay="openDelay" :close-delay="closeDelay" lazy-mount unmount-on-exit>
    <HoverCard.Trigger as-child><slot name="trigger" /></HoverCard.Trigger>
    <HoverCard.Positioner :class="`${dsPrefix}-catalog-positioner`">
      <HoverCard.Content :class="`${dsPrefix}-floating-panel`"><slot /></HoverCard.Content>
    </HoverCard.Positioner>
  </HoverCard.Root>
</template>
