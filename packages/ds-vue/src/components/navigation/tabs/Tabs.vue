<script setup lang="ts">
import { dsPrefix } from '@alma-tokens/tokens/prefix'

import { Tabs } from '@ark-ui/vue/tabs'
import type { TabsRootProps } from '@ark-ui/vue/tabs'
import { computed, provide, useTemplateRef, watch } from 'vue'
import Tab from './Tab.vue'
import { tabSizeKey, type TabSize } from './context'
import { useTabScroll, type TabScrollMode, type TabScrollDirection } from './useTabScroll'
export interface TabItem {
  value: string
  label: string
  disabled?: boolean
}
const value = defineModel<string>({ required: true })
const props = withDefaults(
  defineProps<{
    items?: readonly TabItem[]
    label: string
    size?: TabSize
    listOnly?: boolean
    panelId?: string
    ids?: TabsRootProps['ids']
    activationMode?: TabsRootProps['activationMode']
    loopFocus?: boolean
    /** Snap by tab, optionally activating the leading tab after scrolling. */
    scrollMode?: TabScrollMode
    /** A composed transition temporarily owns trigger positioning. */
    scrollSuspended?: boolean
    /** Host attributes for composed lists, without replacing their tab semantics. */
    listAttributes?: Record<string, unknown>
    tabAttributes?: (item: TabItem, index: number) => Record<string, unknown>
  }>(),
  {
    items: () => [],
    size: 'md',
    loopFocus: true,
    scrollMode: 'scroll-only',
    scrollSuspended: false,
    panelId: undefined,
    ids: undefined,
    activationMode: 'automatic',
    listAttributes: undefined,
    tabAttributes: undefined,
  },
)
const emit = defineEmits<{
  valueChange: [
    details: { value: string; source: 'interaction' | 'scroll'; direction: TabScrollDirection },
  ]
  edgeSwipe: [direction: TabScrollDirection, offset: number]
  dragRequest: []
}>()
function select(
  next: string,
  source: 'interaction' | 'scroll',
  direction = scrolling.directionTo(next),
) {
  value.value = next
  emit('valueChange', { value: next, source, direction })
}
const list = useTemplateRef<{ $el: HTMLElement }>('list')
const scrolling = useTabScroll({
  list: () => list.value?.$el,
  mode: () => props.scrollMode,
  suspended: () => props.scrollSuspended,
  value: () => value.value,
  select: (next, direction) => select(next, 'scroll', direction),
  edgeSwipe: (direction, offset) => emit('edgeSwipe', direction, offset),
  prepareDrag: () => emit('dragRequest'),
})
watch(() => props.items, scrolling.refresh, { deep: true })
provide(
  tabSizeKey,
  computed(() => props.size),
)
</script>
<template>
  <!-- Ark owns roving focus, Left/Right, Home/End, disabled items and panel relationships. -->
  <Tabs.Root
    :model-value="value"
    :ids="ids"
    :activation-mode="activationMode"
    :loop-focus="loopFocus"
    :class="[`${dsPrefix}-tabs`, `${dsPrefix}-tabs--${size}`]"
    @update:model-value="select($event, 'interaction')"
  >
    <Tabs.List
      ref="list"
      v-bind="listAttributes"
      :class="`${dsPrefix}-tabs__list`"
      :aria-label="label"
      :data-scroll-mode="scrollMode"
      :data-scroll-suspended="scrollSuspended || undefined"
      :data-dragging="scrolling.dragging.value || undefined"
      @pointerdown="scrolling.pointerDown"
      @pointermove="scrolling.pointerMove"
      @pointerup="scrolling.pointerUp"
      @pointercancel="scrolling.pointerCancel"
      @lostpointercapture="scrolling.pointerCancel"
      @click.capture="scrolling.click"
      @dragstart.prevent
      @scroll.passive="scrolling.scroll"
      @scrollend="scrolling.settle"
      @wheel.passive="scrolling.wheel"
      @touchstart.passive="scrolling.touchStart"
      @touchend.passive="scrolling.touchEnd"
      @touchcancel.passive="scrolling.touchEnd"
    >
      <slot name="tabs">
        <Tab
          v-for="(item, index) in items"
          :key="item.value"
          :value="item.value"
          :disabled="item.disabled"
          :panel-id="panelId"
          v-bind="tabAttributes?.(item, index)"
        >
          <template v-if="$slots['leading-slot']" #leading-slot
            ><slot name="leading-slot" :item="item"
          /></template>
          <slot name="label" :item="item">{{ item.label }}</slot>
          <template v-if="$slots['trailing-slot']" #trailing-slot
            ><slot name="trailing-slot" :item="item"
          /></template>
        </Tab>
      </slot>
      <span
        :class="`${dsPrefix}-tabs__scroll-end`"
        aria-hidden="true"
        :style="{ left: `${scrolling.end.value}px` }"
      />
    </Tabs.List>
    <Tabs.Content
      v-for="item in listOnly ? [] : items"
      :key="item.value"
      :value="item.value"
      :class="`${dsPrefix}-tabs__content`"
    >
      <slot :name="item.value" />
    </Tabs.Content>
  </Tabs.Root>
</template>
