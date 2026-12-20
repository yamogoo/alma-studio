<script setup lang="ts">
import { dsPrefix } from '@alma-tokens/tokens/prefix'

import { Popover } from '@ark-ui/vue/popover'
import { useId } from 'vue'
import { focusOverlayTrigger } from '../../../composables/useOverlayNavigation'

const open = defineModel<boolean>('open', { default: false })
withDefaults(defineProps<{ title: string; description?: string; placement?: NonNullable<Popover.RootProps['positioning']>['placement']; modal?: boolean; size?: 'sm' | 'md' | 'lg' }>(), { placement: 'bottom-start', size: 'md' })
const id = useId()
const ids = { title: `${id}-title`, description: `${id}-description` }
</script>

<template>
  <Popover.Root v-model:open="open" :ids="ids" :positioning="{ placement }" :modal="modal" :auto-focus="!!modal" lazy-mount unmount-on-exit>
    <Popover.Trigger as-child @click="focusOverlayTrigger"><slot name="trigger" /></Popover.Trigger>
    <Popover.Positioner :class="`${dsPrefix}-catalog-positioner`">
      <Popover.Content
        :class="`${dsPrefix}-floating-panel ${dsPrefix}-popover-surface`" :data-popover-size="size"
        :aria-labelledby="ids.title" :aria-describedby="description ? ids.description : undefined"
      >
        <Popover.Title :class="`${dsPrefix}-floating-panel__title`">{{ title }}</Popover.Title>
        <Popover.Description v-if="description" :class="`${dsPrefix}-floating-panel__description`">{{ description }}</Popover.Description>
        <slot :close="() => { open = false }" />
      </Popover.Content>
    </Popover.Positioner>
  </Popover.Root>
</template>
