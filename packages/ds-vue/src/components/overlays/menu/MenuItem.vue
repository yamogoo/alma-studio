<script setup lang="ts">
import type { RadiusStrategy } from '../../../contracts/control'
import { ark } from '@ark-ui/vue/factory'
import { dsPrefix } from '@alma-tokens/tokens/prefix'

import { computed, ref, useId, watch } from 'vue'
import { Collapsible } from '@ark-ui/vue/collapsible'
import type { CompositionIntent } from '@alma-tokens/tokens/recipe-facets'
import type { MenuValue } from './menu'
import { useNavigationRow } from './menuNavigation'
import Item from '../../layout/list/Item.vue'
import ItemControl from '../../layout/list/ItemControl.vue'
import Inline from '../../layout/inline/Inline.vue'
import Text from '../../data-display/text/Text.vue'
import Icon from '../../data-display/icon/Icon.vue'

const props = withDefaults(defineProps<{
  value?: MenuValue
  description?: string
  compositionIntent?: CompositionIntent
  backgroundToken?: string
  foregroundToken?: string
  opacityToken?: string
  selectedBackground?: string
  selectedForeground?: string
  selectedOpacity?: string
  fillOpacity?: number
  treatment?: 'solid' | 'transparent' | 'outline'
  size?: 'sm' | 'md' | 'lg'
  expanded?: boolean
  defaultExpanded?: boolean
  checked?: boolean
  activationHint?: string
  label?: string
  /** Render inside an Ark item that supplies the role, keyboard handling and selection. */
  as?: 'button' | 'div'
  active?: boolean
  /** Shows the selection indicator. */
  selected?: boolean
  disabled?: boolean
  radiusStrategy?: RadiusStrategy
  metaLabel?: string
}>(), { as: 'button', selected: undefined, expanded: undefined })
const emit = defineEmits<{ 'update:expanded': [expanded: boolean] }>()
const id = useId()
const local = ref(props.defaultExpanded)
const open = computed(() => props.expanded ?? !!local.value)
const disclosure = ref<HTMLButtonElement>()
const row = useNavigationRow(() => props.value ?? id, () => props.selected,
  () => props.disabled || !!props.activationHint, () => open.value, () => props.checked)
function toggle(value: boolean) {
  if (props.expanded === undefined) local.value = value
  emit('update:expanded', value)
}
watch(open, expanded => {
  const button = disclosure.value
  const content = button?.getAttribute('aria-controls')
  if (!expanded && content && document.getElementById(content)?.contains(document.activeElement)) button?.focus()
})


defineSlots<{
  children?(): unknown
  leading?(): unknown
  default?(): unknown
  trailing?(): unknown
}>()
</script>

<template>
  <component v-if="row" :is="$slots.children ? Collapsible.Root : 'div'" data-menu-row
    v-bind="$slots.children ? { open, disabled, 'onUpdate:open': toggle } : {}">
    <Item data-menu-visual :data-row-state="row.state.value" :data-contains-selection="row.contains.value"
      :size="size ?? 'md'" :composition-intent="compositionIntent" :fill-opacity="fillOpacity" :treatment="treatment ?? 'solid'"
      :background-token="row.state.value === 'selected' ? selectedBackground ?? backgroundToken : backgroundToken"
      :foreground-token="row.state.value === 'selected' ? selectedForeground ?? foregroundToken : foregroundToken"
      :opacity-token="row.state.value === 'selected' ? selectedOpacity ?? opacityToken : opacityToken"
      :paint-state="row.state.value">
      <Inline gap="spacing/5" align="center" inline-size="fill">
        <ItemControl v-if="$slots.leading" side="leading" inset-inline="none"><slot name="leading" /></ItemControl>
        <button type="button" data-menu-activate :aria-current="row.current.value ? 'page' : undefined"
          :aria-disabled="activationHint ? true : undefined" :aria-description="activationHint || undefined"
          :disabled="disabled" :title="activationHint || label" v-on="row.events">
          <Text variant="label-sm"><slot>{{ label }}</slot></Text>
          <Text v-if="description" variant="body-sm">{{ description }}</Text>
        </button>
        <ItemControl v-if="$slots.trailing || $slots.children" inset-inline="none" gap="spacing/5">
          <slot name="trailing" />
          <Collapsible.Trigger v-if="$slots.children" as-child>
            <button ref="disclosure" type="button" data-menu-disclosure :aria-label="label">
              <Icon :name="open ? 'arrow-down' : 'arrow-right'" :size="10" />
            </button>
          </Collapsible.Trigger>
        </ItemControl>
      </Inline>
    </Item>
    <Collapsible.Content v-if="$slots.children" data-menu-children><slot name="children" /></Collapsible.Content>
  </component>
  <component v-else
    :is="ark[as as keyof typeof ark]"
    :class="`${dsPrefix}-menu-item`"
    :type="as === 'button' ? 'button' : undefined"
    :disabled="as === 'button' ? disabled : undefined"
    :aria-pressed="as === 'button' ? selected : undefined"
    :data-active="active || undefined"
    :data-radius-strategy="radiusStrategy"
    :data-intent="active || selected ? 'accent' : 'action'"
  >
    <span v-if="$slots.leading" :class="`${dsPrefix}-menu-item__leading`"><slot name="leading" /></span>
    <span :class="`${dsPrefix}-menu-item__label`"><slot>{{ label }}</slot></span>
    <span v-if="metaLabel" :class="`${dsPrefix}-menu-item__meta`">{{ metaLabel }}</span>
    <span v-if="$slots.trailing || selected" :class="`${dsPrefix}-menu-item__trailing`"><slot name="trailing"><Icon v-if="selected" name="check" /></slot></span>
  </component>
</template>

<style src="../../../styles/recipes/menuItem.scss" lang="scss" scoped />
