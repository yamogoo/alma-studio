<script setup lang="ts">
import { dsPrefix } from '@alma-tokens/tokens/prefix'

import { Accordion } from '@ark-ui/vue/accordion'
import type { AccordionRootProps } from '@ark-ui/vue/accordion'

withDefaults(
  defineProps<{
    /** Values of the expanded items. Omit for an uncontrolled accordion. */
    modelValue?: string[]
    defaultValue?: string[]
    multiple?: boolean
    collapsible?: boolean
    disabled?: boolean
    id?: string
    ids?: AccordionRootProps['ids']
    lazyMount?: boolean
    unmountOnExit?: boolean
  }>(),
  {
    modelValue: undefined,
    defaultValue: undefined,
    multiple: false,
    collapsible: true,
    disabled: false,
    id: undefined,
    ids: undefined,
    lazyMount: false,
    unmountOnExit: false,
  },
)
defineEmits<{
  'update:modelValue': [value: string[]]
  valueChange: [details: { value: string[] }]
}>()
</script>

<template>
  <!-- Ark owns Enter/Space, Tab, Up/Down, Home/End, disabled items and ARIA relationships. -->
  <Accordion.Root
    :class="`${dsPrefix}-accordion`"
    :id="id"
    :ids="ids"
    :model-value="modelValue"
    :default-value="defaultValue"
    :multiple="multiple"
    :collapsible="collapsible"
    :disabled="disabled"
    :lazy-mount="lazyMount"
    :unmount-on-exit="unmountOnExit"
    @update:model-value="$emit('update:modelValue', $event)"
    @value-change="$emit('valueChange', $event)"
  >
    <slot />
  </Accordion.Root>
</template>
