<script setup lang="ts">
import { dsPrefix } from '@alma-tokens/tokens/prefix'
import type { Flow } from '@alma-tokens/tokens/layout'
import { useLayout, type LayoutOptions } from '../layout/useLayout'
const props = defineProps<Flow & LayoutOptions>()
const { root, style, config } = useLayout(props, 'stack')
</script>
<template>
  <div ref="root" :class="dsPrefix + '-stack'" :style="style" :data-distribution="config.distribution"><slot /></div>
</template>
