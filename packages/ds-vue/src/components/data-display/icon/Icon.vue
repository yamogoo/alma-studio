<script setup lang="ts">
import { ark } from '@ark-ui/vue/factory'
import { dsPrefix } from '@alma-tokens/tokens/prefix'

import { icons, type IconName } from '../../../icons'
defineProps<{ name?: IconName; label?: string; size?: number; disabled?: boolean }>()
</script>
<template>
  <ark.span v-if="name" as-child
    :class="`${dsPrefix}-icon`"
  >
  <component
    :is="icons[name]"
    :width="size ?? 14"
    :height="size ?? 14"
    :aria-label="label"
    :aria-hidden="label ? undefined : true"
    :role="label ? 'img' : undefined"
    :title="label"
    :decorative="!label"
    focusable="false"
    :data-disabled="disabled"
  />
  </ark.span>
  <ark.span v-else :class="`${dsPrefix}-icon`" :aria-label="label" :aria-hidden="label ? undefined : true" :role="label ? 'img' : undefined" :data-disabled="disabled" :style="{width:(size??14)+'px',height:(size??14)+'px'}"><slot /></ark.span>
</template>
