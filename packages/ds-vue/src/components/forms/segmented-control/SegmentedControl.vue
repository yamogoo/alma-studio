<script setup lang="ts">
import { dsPrefix } from '@alma-tokens/tokens/prefix'

import { RadioGroup } from '@ark-ui/vue/radio-group'
import { gsap } from 'gsap'
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'

export interface SegmentedControlItem {
  value: string
  label: string
  disabled?: boolean
}
const value = defineModel<string>({ required: true })
const props = withDefaults(
  defineProps<{
    items: readonly SegmentedControlItem[]
    label: string
    size?: 'md' | 'lg'
    radiusStrategy?: 'system' | 'capsule'
  }>(),
  { size: 'lg', radiusStrategy: 'capsule' },
)
const container = ref<HTMLDivElement>()
const indicator = ref<HTMLSpanElement>()
const positioned = ref(false)
let observer: ResizeObserver | undefined
let motion: MediaQueryList | undefined

function position(immediate = false) {
  const root = container.value
  const element = indicator.value
  if (!root || !element) return
  gsap.killTweensOf(root)
  const selected = Array.from(
    root.querySelectorAll<HTMLElement>(`.${dsPrefix}-segmented-control__item`),
  ).find((item) => item.dataset.value === value.value)
  if (!selected) {
    positioned.value = false
    return
  }
  const bounds = selected.getBoundingClientRect()
  const origin = root.getBoundingClientRect()
  const geometry = {
    [`--${dsPrefix}-segmented-x`]: `${bounds.left - origin.left}px`,
    [`--${dsPrefix}-segmented-y`]: `${bounds.top - origin.top}px`,
    [`--${dsPrefix}-segmented-width`]: `${bounds.width}px`,
    [`--${dsPrefix}-segmented-height`]: `${bounds.height}px`,
  }
  if (!positioned.value || immediate || motion?.matches) gsap.set(root, geometry)
  else gsap.to(root, { ...geometry, duration: 0.3, ease: 'power2.out', overwrite: true })
  positioned.value = true
}
const snap = () => position(true)
onMounted(() => {
  motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  motion.addEventListener('change', snap)
  observer = new ResizeObserver(snap)
  if (container.value) observer.observe(container.value)
  snap()
})
watch(
  () => [value.value, props.items, props.size],
  () => position(),
  { flush: 'post', deep: true },
)
// Reconcile the selected item when Vue replaces either node during a render/HMR update.
watch([container, indicator], snap, { flush: 'post' })
onBeforeUnmount(() => {
  observer?.disconnect()
  motion?.removeEventListener('change', snap)
  if (container.value) gsap.killTweensOf(container.value)
})
</script>

<template>
  <RadioGroup.Root v-model="value" :aria-label="label" orientation="horizontal" as-child>
    <div
      ref="container"
      :class="[`${dsPrefix}-segmented-control`, `${dsPrefix}-segmented-control--${size}`]"

      :data-radius-strategy="radiusStrategy"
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
        <RadioGroup.ItemText>{{ item.label }}</RadioGroup.ItemText>
      </RadioGroup.Item>
    </div>
  </RadioGroup.Root>
</template>
