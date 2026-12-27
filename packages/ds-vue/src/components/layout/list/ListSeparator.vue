<script setup lang="ts">
import type { Space } from '@alma-tokens/tokens/layout'
import type { ButtonIntent } from '../../../contracts/button'
import Separator from '../separator/Separator.vue'
import { layoutSpacing } from '../layout/layoutSpacing'

defineProps<{ insetInline?: Space; insetBlock?: Space; intent?: ButtonIntent }>()
</script>

<template>
  <Separator :intent="intent" :style="{ marginInline: layoutSpacing(insetInline), marginBlock: layoutSpacing(insetBlock) }" />
</template>
