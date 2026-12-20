<script setup lang="ts">
import { dsPrefix } from '@alma-tokens/tokens/prefix'

import { Accordion } from '@ark-ui/vue/accordion'

defineOptions({ inheritAttrs: false })
withDefaults(defineProps<{ headingLevel?: 2 | 3 | 4 | 5 | 6 }>(), { headingLevel: 3 })
</script>

<template>
  <component :is="`h${headingLevel}`" :class="`${dsPrefix}-accordion__heading`">
    <Accordion.ItemTrigger v-bind="$attrs" :class="`${dsPrefix}-accordion__trigger`">
      <span :class="`${dsPrefix}-accordion__title`"><slot /></span>
      <Accordion.ItemIndicator
        v-if="$slots.indicator"
        :class="`${dsPrefix}-accordion__indicator`"
        aria-hidden="true"
      >
        <slot name="indicator" />
      </Accordion.ItemIndicator>
    </Accordion.ItemTrigger>
  </component>
</template>
