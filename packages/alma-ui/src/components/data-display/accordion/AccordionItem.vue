<script setup lang="ts">
import { dsPrefix } from '@alma-tokens/tokens/prefix'

import { Accordion, useAccordionContext } from '@ark-ui/vue/accordion'
import { computed, useAttrs } from 'vue'

defineOptions({ inheritAttrs: false })
const props = withDefaults(
  defineProps<{
    /** Stable, unique value used by the parent accordion model. */
    value: string
    disabled?: boolean
    /** Optional Figma position override; sibling order is detected automatically. */
    order?: 'first' | 'middle' | 'last'
  }>(),
  { disabled: undefined, order: undefined },
)
const accordion = useAccordionContext()
const attrs = useAttrs()
// Ark prefixes ids.item on its Collapsible root; retain the requested anchor inside it.
const itemId = computed(() =>
  typeof attrs.id === 'string' ? attrs.id : accordion.value.getItemProps(props).id,
)
</script>

<template>
  <Accordion.Item
    v-bind="$attrs"
    :class="`${dsPrefix}-accordion__item`"
    :value="value"
    :disabled="disabled"
    :data-order="order"
  >
    <div :id="itemId">
      <slot />
    </div>
  </Accordion.Item>
</template>
