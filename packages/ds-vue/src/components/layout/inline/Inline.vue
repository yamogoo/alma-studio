<script setup lang="ts">
import { dsPrefix } from '@alma-tokens/tokens/prefix'
import type { Row } from '@alma-tokens/tokens/layout'
import { useLayout, type LayoutOptions } from '../layout/useLayout'
const props = defineProps<Row & LayoutOptions>()
const { root, style, config } = useLayout(props, 'inline')
</script>
<template>
  <div ref="root" :class="dsPrefix + '-inline'" :style="style" :data-distribution="config.distribution"><slot /></div>
</template>
