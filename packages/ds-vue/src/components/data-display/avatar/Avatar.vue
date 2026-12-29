<script setup lang="ts">
import { dsPrefix } from '@alma-tokens/tokens/prefix'

import { Avatar } from '@ark-ui/vue/avatar'
import { useClassicPaint } from '../../../composables/cardSurface'
import Text from '../text/Text.vue'
const accent = useClassicPaint('avatar','controlsurface.accent.solid.default.bg','controlsurface.accent.solid.default.fg')
withDefaults(defineProps<{ src?: string; label: string; initials?: string; tone?: 'neutral' | 'accent'; size?: 'sm' | 'md' | 'lg' }>(), { size: 'md' })
</script>

<template>
  <Avatar.Root :class="`${dsPrefix}-avatar`" :data-size="size" :data-tone="tone" role="img" :aria-label="label">
    <Avatar.Fallback :style="tone === 'accent' ? accent : undefined" aria-hidden="true" :class="`${dsPrefix}-avatar__fallback`"><Text variant="label-sm">{{ initials ?? label.trim().slice(0, 1) }}</Text></Avatar.Fallback>
    <Avatar.Image v-if="src" :src="src" alt="" />
  </Avatar.Root>
</template>

<style src="../../../styles/recipes/avatar.scss" lang="scss" scoped />
