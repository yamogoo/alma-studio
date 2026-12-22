<script setup lang="ts">
import Icon from '../../data-display/icon/Icon.vue'
import type { IconName } from '../../../icons'
import type { SegmentedControlOptions } from '../../../contracts/control'
import { dsPrefix } from '@alma-tokens/tokens/prefix'

import { RadioGroup } from '@ark-ui/vue/radio-group'
import { useSelectionMotion } from '../../../composables/motion'
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'

export interface SegmentedControlItem {
  value: string
  label: string
  icon?: IconName
  disabled?: boolean
}
const value = defineModel<string>({ required: true })
const props = withDefaults(
  defineProps<SegmentedControlOptions & {
    items: readonly SegmentedControlItem[]
    label: string
  }>(),
  { size: 'lg', radiusStrategy: 'capsule', intent: 'neutral', orientation: 'horizontal', widthStrategy: 'auto' },
)
const container = ref<HTMLDivElement>()
const indicator = ref<HTMLSpanElement>()
const positioned = ref(false)
let observer: ResizeObserver | undefined
const move = useSelectionMotion(['transform', 'width', 'height'])

function position(immediate = false) {
  const root = container.value
  const element = indicator.value
  if (!root || !element) return
  const selected = Array.from(
    root.querySelectorAll<HTMLElement>(`.${dsPrefix}-segmented-control__item`),
  ).find((item) => item.dataset.value === value.value)
  if (!selected) {
    positioned.value = false
    return
  }
  // The indicator is inside the zoomed group. Supply its geometry in local CSS pixels.
  const bounds = selected.getBoundingClientRect()
  const origin = root.getBoundingClientRect()
  const zoom = root.currentCSSZoom
  const x = zoom ? (bounds.left - origin.left) / zoom - root.clientLeft : selected.offsetLeft
  const y = zoom ? (bounds.top - origin.top) / zoom - root.clientTop : selected.offsetTop
  const width = zoom ? bounds.width / zoom : selected.offsetWidth
  const height = zoom ? bounds.height / zoom : selected.offsetHeight
  const geometry = {
    [`--_${dsPrefix}-segmented-control-selected-x`]: `${x}px`,
    [`--_${dsPrefix}-segmented-control-selected-y`]: `${y}px`,
    [`--_${dsPrefix}-segmented-control-selected-width`]: `${width}px`,
    [`--_${dsPrefix}-segmented-control-selected-height`]: `${height}px`,
    [`--${dsPrefix}-segmented-x`]: `${x}px`,
    [`--${dsPrefix}-segmented-y`]: `${y}px`,
    [`--${dsPrefix}-segmented-width`]: `${width}px`,
    [`--${dsPrefix}-segmented-height`]: `${height}px`,
  }
  move(element, () => {
    for (const [key, val] of Object.entries(geometry)) root.style.setProperty(key, val)
  }, !positioned.value || immediate)
  positioned.value = true
}
const snap = () => position(true)
function observeItems() {
  observer?.disconnect()
  const root = container.value
  if (!root || !observer) return
  observer.observe(root)
  // A label or icon can resize without changing the width of a filled group.
  for (const item of root.querySelectorAll('[data-part="item"]')) observer.observe(item)
}
onMounted(() => {
  if (typeof ResizeObserver !== 'undefined') observer = new ResizeObserver(snap)
  observeItems()
  snap()
})
watch(value, () => position(), { flush: 'post' })
watch([container, indicator, () => props.items, () => props.size, () => props.orientation, () => props.widthStrategy], () => {
  observeItems()
  snap()
}, { flush: 'post', deep: true })
onBeforeUnmount(() => {
  observer?.disconnect()
})
</script>

<template>
  <RadioGroup.Root v-model="value" :aria-label="label" :name="name" :disabled="disabled" :orientation="orientation" as-child>
    <div
      ref="container"
      :class="[`${dsPrefix}-segmented-control`, `${dsPrefix}-segmented-control--${size}`]"
      :data-intent="intent" :data-width-strategy="widthStrategy"
      :data-size="size" :data-radius-strategy="radiusStrategy"
    >
      <span
        ref="indicator"
        :class="`${dsPrefix}-segmented-control__indicator`"
        :style="{ visibility: positioned ? 'visible' : 'hidden' }"
        aria-hidden="true"
      ></span>
      <RadioGroup.Item
        v-for="item in items"
        :key="item.value"
        :value="item.value"
        :disabled="item.disabled"
        :class="`${dsPrefix}-segmented-control__item`"
        :data-value="item.value"
      >
        <RadioGroup.ItemHiddenInput />
        <Icon v-if="item.icon" :name="item.icon" :size="size === 'sm' ? 'sm' : 'md'" />
        <RadioGroup.ItemText>{{ item.label }}</RadioGroup.ItemText>
      </RadioGroup.Item>
    </div>
  </RadioGroup.Root>
</template>
