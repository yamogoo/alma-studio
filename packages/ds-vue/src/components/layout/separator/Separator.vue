<script setup lang="ts">
import { compositionVariable, type CompositionIntent } from '@alma-tokens/tokens/recipe-facets'
import { ark } from '@ark-ui/vue/factory'
import { dsPrefix } from '@alma-tokens/tokens/prefix'

import { useAlmaTheme } from '../../../composables/useAlmaTheme'
import { useSurfaceSeparator } from '../../../composables/surfaceBorder'
import type { ButtonIntent } from '../../../contracts/button'

const {theme}=useAlmaTheme()
const separator=useSurfaceSeparator(()=>theme.value.overrides.controlSurface?.separator)
const props = withDefaults(defineProps<{
  compositionIntent?: CompositionIntent
  extent?: 'compact' | 'regular'
  orientation?: 'horizontal' | 'vertical'
  intent?: ButtonIntent
}>(), {
  orientation: 'horizontal',
})
function color() {
  if (props.intent) return
  if (props.compositionIntent) return 'var(' + compositionVariable(dsPrefix,'--' + dsPrefix + '-color-separator-default-border',props.compositionIntent) + ')'
  return separator.value
}
</script>
<template><ark.div :class="`${dsPrefix}-separator`" :data-extent="extent" :style="{backgroundColor:color()}" role="separator" :aria-orientation="orientation" :data-intent="intent" /></template>

<style scoped lang="scss">
@use '../../../../../tokens/scss/prefix' as *;
[role="separator"][data-extent][aria-orientation="horizontal"] {
  --_extent: var(--#{$prefix}-sizing-spacing-9);
  &[data-extent="compact"] { --_extent: var(--#{$prefix}-sizing-spacing-7); }
  margin-block: calc((var(--_extent) - var(--#{$prefix}-sizing-archetype-separator-default-borderwidth)) / 2);
}
</style>
