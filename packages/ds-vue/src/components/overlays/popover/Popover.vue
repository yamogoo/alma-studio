<script setup lang="ts">
import MaterialLayer from '../../surfaces/surface/MaterialLayer.vue'
import { useMaterial } from '../../../composables/material'
import type { MaterialValues } from '@alma-tokens/tokens/materials'
import { dsPrefix } from '@alma-tokens/tokens/prefix'

import { Popover } from '@ark-ui/vue/popover'
import { useId } from 'vue'
import { focusOverlayTrigger } from '../../../composables/useOverlayNavigation'

const open = defineModel<boolean>('open', { default: false })
const props = withDefaults(defineProps<{ material?: string; materialOverrides?: Partial<MaterialValues>; title: string; description?: string; placement?: NonNullable<Popover.RootProps['positioning']>['placement']; modal?: boolean; size?: 'sm' | 'md' | 'lg' }>(), { placement: 'bottom-start', size: 'md' })
const id = useId()
const ids = { title: `${id}-title`, description: `${id}-description` }

const surface = useMaterial('Popover', props)
</script>

<template>
  <Popover.Root v-model:open="open" :ids="ids" :positioning="{ placement }" :modal="modal" :auto-focus="!!modal" lazy-mount unmount-on-exit>
    <Popover.Trigger as-child @click="focusOverlayTrigger"><slot name="trigger" /></Popover.Trigger>
    <Popover.Positioner :class="`${dsPrefix}-catalog-positioner`">
      <Popover.Content
        :class="`${dsPrefix}-floating-panel ${dsPrefix}-popover-surface`" :data-popover-size="size"
        :aria-labelledby="ids.title" :aria-describedby="description ? ids.description : undefined"
      >
        <MaterialLayer v-if="surface" :surface="surface" />
        <Popover.Title :class="`${dsPrefix}-floating-panel__title`">{{ title }}</Popover.Title>
        <Popover.Description v-if="description" :class="`${dsPrefix}-floating-panel__description`">{{ description }}</Popover.Description>
        <slot :close="() => { open = false }" />
      </Popover.Content>
    </Popover.Positioner>
  </Popover.Root>
</template>
