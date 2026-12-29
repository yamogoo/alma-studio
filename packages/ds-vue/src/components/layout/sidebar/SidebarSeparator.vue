<script setup lang="ts">
import type { Space } from '@alma-tokens/tokens/layout'
import { layoutSpacing } from '../layout/layoutSpacing'
import Separator from '../separator/Separator.vue'

defineProps<{ insetInline?: Space; insetBlock?: Space }>()
</script>

<template>
  <Separator data-sidebar-separator :style="{ marginInline: layoutSpacing(insetInline), marginBlock: layoutSpacing(insetBlock) }" />
</template>
