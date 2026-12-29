<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { CompositionIntent } from '@alma-tokens/tokens/recipe-facets'
import { useRowFeedback } from '../../../composables/rowFeedback'
import Item from '../../layout/list/Item.vue'
import Inline from '../../layout/inline/Inline.vue'
import ItemControl from '../../layout/list/ItemControl.vue'
import ItemContent from '../../layout/list/ItemContent.vue'
import Text from '../../data-display/text/Text.vue'
import Icon from '../../data-display/icon/Icon.vue'
import { treeLevel } from './tree'

const props = withDefaults(defineProps<{
  value: string
  label: string
  description?: string
  expanded?: boolean
  defaultExpanded?: boolean
  disabled?: boolean
  weight?: 'regular' | 'medium'
  treatment?: 'solid' | 'transparent' | 'outline'
  size?: 'sm' | 'md' | 'lg'
  compositionIntent?: CompositionIntent
  backgroundToken?: string
  foregroundToken?: string
  opacityToken?: string
  selectedBackground?: string
  selectedForeground?: string
  selectedOpacity?: string
  fillOpacity?: number
}>(), {expanded:undefined, treatment:'solid',size:'sm',weight:'medium'})
const slots = defineSlots<{
  default?():unknown
  leading?():unknown
  expandedLeading?():unknown
  trailing?():unknown
  children?():unknown
}>()
const emit = defineEmits<{ 'update:expanded':[expanded:boolean] }>()
const tree = treeLevel()
const row = ref<HTMLElement>()
const local = ref(!!props.defaultExpanded)
const open = computed(() => props.expanded ?? local.value)
const selected = computed(() => tree?.current() === props.value)
const {state,events} = useRowFeedback(() => selected.value, () => props.disabled, () => open.value)
function toggle() {
  if (props.disabled || !slots.children) return
  row.value?.focus()
  const next = !open.value
  if (props.expanded === undefined) local.value = next
  emit('update:expanded',next)
}
function select() {
  if (props.disabled) return
  row.value?.focus()
  tree?.select(props.value)
  if (!slots.children) tree?.activate(props.value)
}
function focus(e:FocusEvent) {
  if (tree) tree.tab.value = props.value
  events.focus(e)
}
watch(open,visible => {
  if (visible || !row.value) return
  if (row.value.contains(document.activeElement)) row.value.focus()
})
</script>

<template>
  <div ref="row" role="treeitem" :data-tree-value="value" :aria-label="label"
    :aria-level="(tree?.depth ?? 0)+1" :aria-selected="selected" :aria-disabled="disabled || undefined"
    :aria-expanded="$slots.children ? open : undefined" :tabindex="!disabled && tree?.tab.value === value ? 0 : -1"
    :style="{ '--_tree-depth':tree?.depth ?? 0 }"
    @focus="focus" @blur="events.blur" @keydown.self="events.keydown" @keyup.self="events.keyup">
    <Item data-tree-visual :data-row-state="state" :paint-state="state" :size="size"
      :treatment="treatment" :composition-intent="compositionIntent" :fill-opacity="fillOpacity"
      :background-token="state === 'selected' ? selectedBackground ?? backgroundToken : backgroundToken"
      :foreground-token="state === 'selected' ? selectedForeground ?? foregroundToken : foregroundToken"
      :opacity-token="state === 'selected' ? selectedOpacity ?? opacityToken : opacityToken"
      @click="select" @pointerenter="events.pointerenter" @pointerleave="events.pointerleave"
      @pointerdown="events.pointerdown" @pointerup="events.pointerup" @pointercancel="events.pointercancel"
      @lostpointercapture="events.lostpointercapture">
      <Inline data-tree-line align="center" inline-size="fill" gap="none">
        <ItemControl v-if="$slots.children || $slots.leading" side="leading" inset-inline="none">
          <span v-if="$slots.children" data-tree-toggle aria-hidden="true" @click.stop="toggle">
            <slot v-if="open && $slots.expandedLeading" name="expandedLeading" />
            <slot v-else name="leading"><Icon :name="open ? 'arrow-down' : 'arrow-right'" :size="16" /></slot>
          </span>
          <span v-else data-tree-icon aria-hidden="true"><slot name="leading" /></span>
        </ItemControl>
        <ItemContent data-tree-content :data-weight="weight" gap="none">
          <Text variant="caption-md" :title="label"><slot>{{ label }}</slot></Text>
          <Text v-if="description" variant="caption-sm">{{ description }}</Text>
        </ItemContent>
        <ItemControl v-if="$slots.trailing" side="trailing" inset-inline="spacing/5" aria-hidden="true">
          <slot name="trailing" />
        </ItemControl>
      </Inline>
    </Item>
    <div v-if="$slots.children" role="group" :hidden="!open"><slot name="children" /></div>
  </div>
</template>

<style src="../../../styles/recipes/treeItem.scss" lang="scss" scoped />
