<script setup lang="ts">
import { dsPrefix } from '@alma-tokens/tokens/prefix'

import { Accordion } from '@ark-ui/vue/accordion'
</script>

<template>
  <Accordion.ItemContent :class="`${dsPrefix}-accordion__content`">
    <div :class="`${dsPrefix}-accordion__body`"><slot /></div>
  </Accordion.ItemContent>
</template>
