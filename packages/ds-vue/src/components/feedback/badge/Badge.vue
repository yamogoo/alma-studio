<script setup lang="ts">
import { ark } from '@ark-ui/vue/factory'
import { dsPrefix } from '@alma-tokens/tokens/prefix'

import { useAlmaTheme } from '../../../composables/useAlmaTheme'
import type { Visual } from '../../../contracts/visual'
defineProps<{ intent?: Visual['Badge']['intent'] }>()
const { components } = useAlmaTheme()
</script>
<template>
  <ark.span :class="[`${dsPrefix}-badge`, `${dsPrefix}-badge--${intent ?? components.Badge.intent}`]"><slot /></ark.span>
</template>
