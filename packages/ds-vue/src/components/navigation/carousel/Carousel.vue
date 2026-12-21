<script setup lang="ts">
import { ark } from '@ark-ui/vue/factory'
import { useCarousel, type UseCarouselProps } from '@ark-ui/vue/carousel'
import { dsPrefix } from '@alma-tokens/tokens/prefix'
import {
  Comment, Fragment, Text, cloneVNode, computed, defineComponent, isVNode,
  nextTick, onMounted, onUpdated, ref, useSlots, watch, type VNode,
} from 'vue'

/** Horizontal carousel behavior. Layout is controlled through the Alma CSS properties. */
export type CarouselOptions = Pick<UseCarouselProps,
  'loop' | 'autoplay' | 'inViewThreshold' | 'allowMouseDrag' | 'slidesPerPage' | 'slidesPerMove' | 'snapType'
> & {
  /** Retained for existing free-drag consumers. */
  dragFree?: boolean
  /** Alignment within the scrolling viewport. */
  align?: 'start' | 'center' | 'end'
  /** Number of slides per page movement. */
  slidesToScroll?: number | 'auto'
  /** Initial zero-based page. */
  startIndex?: number
}

const props = defineProps<{
  label: string
  viewportId?: string
  options?: CarouselOptions
  listAttributes?: Record<string, unknown>
}>()
/** Selected reachable page, starting at 1. */
const page = defineModel<number>({ default: 1 })
const emit = defineEmits<{ pageChange: [details: { page: number; pageCount: number }] }>()
const slots = useSlots()
const slideCount = ref(0)
const ready = ref(false)
const carousel = useCarousel(computed(() => ({
  ids: { itemGroup: props.viewportId },
  autoSize: true,
  slideCount: slideCount.value,
  page: Math.max(0, page.value - 1),
  defaultPage: props.options?.startIndex ?? Math.max(0, page.value - 1),
  loop: props.options?.loop ?? false,
  autoplay: props.options?.autoplay ?? false,
  slidesPerPage: props.options?.slidesPerPage ?? 1,
  slidesPerMove: props.options?.slidesPerMove ?? props.options?.slidesToScroll ?? 1,
  allowMouseDrag: props.options?.allowMouseDrag ?? true,
  snapType: props.options?.snapType ?? (props.options?.dragFree ? 'proximity' : 'mandatory'),
  inViewThreshold: props.options?.inViewThreshold,
  spacing: `var(--${dsPrefix}-carousel-gap, var(--${dsPrefix}-sizing-spacing-8))`,
  onPageChange: ({ page: selected }) => { page.value = selected + 1 },
})))
const pageCount = computed(() => ready.value ? Math.max(slideCount.value ? 1 : 0, carousel.value.pageSnapPoints.length) : 0)

function flatten(nodes: VNode[]): VNode[] {
  return nodes.flatMap(node => {
    if (node.type === Fragment && Array.isArray(node.children)) return flatten(node.children.filter(isVNode))
    return node.type === Comment || node.type === Text ? [] : [node]
  })
}

// Attach Ark's slide anatomy to the existing slotted list items, preserving
// their identity and markup for links, cards, and server rendering.
const Slides = defineComponent({
  setup() {
    let count = 0
    function syncCount() {
      if (slideCount.value !== count) slideCount.value = count
    }
    onMounted(syncCount)
    onUpdated(syncCount)
    return () => {
      const nodes = flatten(slots.default?.() ?? [])
      count = nodes.length
      return nodes.map((node, index) => {
        const { style, role, 'aria-hidden': hidden, 'aria-label': label, ...item } =
          carousel.value.getItemProps({ index, snapAlign: props.options?.align })
        return cloneVNode(node, {
          ...item,
          role: node.props?.role,
          'aria-label': node.props?.['aria-label'],
          style: { scrollSnapAlign: (style as Record<string, unknown>)?.scrollSnapAlign },
        })
      })
    }
  },
})
const viewportProps = computed(() => {
  const { onFocusin, onFocusout, ...viewport } = carousel.value.getItemGroupProps() as Record<string, unknown>
  return viewport
})
function reducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}
function scrollTo(next: number) {
  if (!ready.value || !Number.isFinite(next) || !pageCount.value) return
  carousel.value.scrollTo(Math.max(0, Math.min(pageCount.value - 1, Math.trunc(next) - 1)), reducedMotion())
}
function scrollPrev() {
  if (ready.value) carousel.value.scrollPrev(reducedMotion())
}
function scrollNext() {
  if (ready.value) carousel.value.scrollNext(reducedMotion())
}
function keyDown(event: KeyboardEvent) {
  if (event.target !== event.currentTarget || event.altKey || event.ctrlKey || event.metaKey) return
  const rtl = getComputedStyle(event.currentTarget as HTMLElement).direction === 'rtl'
  if (event.key === 'Home') scrollTo(1)
  else if (event.key === 'End') scrollTo(pageCount.value)
  else if (event.key === 'ArrowRight') (rtl ? scrollPrev : scrollNext)()
  else if (event.key === 'ArrowLeft') (rtl ? scrollNext : scrollPrev)()
  else return
  event.preventDefault()
}
onMounted(async () => {
  await nextTick()
  carousel.value.refresh()
  ready.value = true
  if (props.options?.startIndex !== undefined) scrollTo(props.options.startIndex + 1)
})
watch([page, pageCount], ([selected, count]) => {
  if (ready.value) emit('pageChange', { page: selected, pageCount: count })
})
defineExpose({ scrollTo, scrollPrev, scrollNext, reInit: () => carousel.value.refresh() })
</script>

<template>
  <ark.div
    v-bind="carousel.getRootProps()"
    :class="[`${dsPrefix}-carousel`, { 'is-dragging': carousel.isDragging }]"
    :aria-label="label"
    :data-ready="ready || undefined"
    :data-page="page"
    :data-page-count="pageCount"
  >
    <ark.ol
      v-bind="{ ...viewportProps, ...listAttributes }"
      :class="[`${dsPrefix}-carousel__viewport`, `${dsPrefix}-carousel__list`]"
      tabindex="0"
      @keydown="keyDown"
    >
      <Slides />
    </ark.ol>
    <slot
      name="controls"
      :page="page"
      :page-count="pageCount"
      :scroll-to="scrollTo"
      :scroll-prev="scrollPrev"
      :scroll-next="scrollNext"
      :can-scroll-prev="pageCount > 1 && carousel.canScrollPrev"
      :can-scroll-next="pageCount > 1 && carousel.canScrollNext"
    />
  </ark.div>
</template>

<style lang="scss">
@use "../../../../../tokens/scss/prefix" as *;

.#{$prefix}-carousel {
  display: flex;
  flex-direction: column;
  gap: var(--#{$prefix}-carousel-controls-gap, var(--#{$prefix}-sizing-spacing-8));
  min-inline-size: 0;
}

.#{$prefix}-carousel__viewport {
  position: relative;
  box-sizing: border-box;
  inline-size: var(--#{$prefix}-carousel-viewport-size, 100%);
  margin-inline-start: var(--#{$prefix}-carousel-viewport-offset, 0);
  overflow-x: auto;
  scrollbar-width: none;
  cursor: grab;
}

.#{$prefix}-carousel:not([data-ready]) .#{$prefix}-carousel__viewport {
  overflow-x: auto;
  scrollbar-width: none;
}

.#{$prefix}-carousel__list {
  position: relative;
  display: flex;
  align-items: stretch;
  gap: var(--#{$prefix}-carousel-gap, var(--#{$prefix}-sizing-spacing-8));
  margin: 0;
  padding: 0;
  padding-inline-start: var(--#{$prefix}-carousel-inset-start, 0);
  list-style: none;
  scroll-padding-inline-start: var(--#{$prefix}-carousel-inset-start, 0);
  touch-action: pan-x pan-y pinch-zoom;
  user-select: none;
}

.#{$prefix}-carousel__list > * {
  flex: 0 0 var(--#{$prefix}-carousel-slide-size, 100%);
  min-inline-size: 0;
}

.#{$prefix}-carousel__list > :last-child {
  margin-inline-end: var(--#{$prefix}-carousel-inset-end, 0);
}

.#{$prefix}-carousel.is-dragging .#{$prefix}-carousel__viewport,
.#{$prefix}-carousel.is-dragging .#{$prefix}-carousel__list a {
  cursor: grabbing;
}

.#{$prefix}-carousel__viewport:focus-visible {
  outline: var(--#{$prefix}-sizing-strokewidth-4) solid var(--#{$prefix}-color-text-primary-fg);
  outline-offset: calc(-1 * var(--#{$prefix}-sizing-spacing-4));
}
</style>
