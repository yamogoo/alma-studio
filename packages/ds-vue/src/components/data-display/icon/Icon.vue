<script setup lang="ts">
import { ark } from '@ark-ui/vue/factory'
import { computed, toRaw, type Component } from 'vue'
import { dsPrefix } from '@alma-tokens/tokens/prefix'
import { useAlmaTheme } from '../../../composables/useAlmaTheme'
import type { IconSize } from '../../../contracts/visual'
import { icons, type AlmaIconName, type IconName } from '../../../icons'
import { useIconLookup } from '../../../icons/libraries'

const props = defineProps<{
  name?: IconName
  icon?: Component
  label?: string
  /** Named sizes follow the theme density. A number sets a fixed pixel size. */
  size?: IconSize | number
  disabled?: boolean
}>()
const { theme } = useAlmaTheme()
const lookup = useIconLookup()
const iconSize = computed(() => props.size ?? theme.value.components.Icon.size)
const dimension = computed(() => {
  const size = iconSize.value
  if (typeof size === 'number') return size
  return `var(--${dsPrefix}-icon-size)`
})
const box = computed(() => {
  const value = typeof dimension.value === 'number' ? dimension.value + 'px' : dimension.value
  return { width: value, height: value }
})
// Some libraries hardcode aria-hidden, so external icons share the slot's accessible wrapper.
const resolved = computed(() => {
  if (props.icon) return { external: toRaw(props.icon) }
  if (!props.name) return {}
  const parts = props.name.split(':')
  const explicit = parts.length > 1
  const library = explicit ? parts[0] : theme.value.icons.library
  const name = explicit ? parts[1] : parts[0]
  if (library !== 'alma') {
    const external = lookup(library, name)
    if (external || explicit) return { external }
  }
  // A partial library must not remove built-in indicators from DS controls.
  return { builtin: Object.hasOwn(icons, name) ? icons[name as AlmaIconName] : undefined }
})
</script>
<template>
  <ark.span v-if="resolved.builtin" as-child :class="`${dsPrefix}-icon`">
    <component
      :is="resolved.builtin"
      :width="dimension"
      :height="dimension"
      :data-size="iconSize"
      :style="size == null ? undefined : box"
      :aria-label="label"
      :aria-hidden="label ? undefined : true"
      :role="label ? 'img' : undefined"
      :title="label"
      :decorative="!label"
      focusable="false"
      :data-disabled="disabled"
    />
  </ark.span>
  <ark.span v-else :class="`${dsPrefix}-icon`" :aria-label="label" :aria-hidden="label ? undefined : true"
    :role="label ? 'img' : undefined" :data-disabled="disabled"
    :style="size === undefined ? undefined : box"
    :data-size="iconSize">
    <component v-if="resolved.external" :is="resolved.external" aria-hidden="true" focusable="false" />
    <slot v-else />
  </ark.span>
</template>
