import { dsPrefix } from '@alma-tokens/tokens/prefix'
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'

export type TabScrollMode = 'scroll-only' | 'first-visible'
export type TabScrollDirection = 1 | -1
interface DragPointer {
  id: number
  x: number
  y: number
  scroll: number
  moved: boolean
  target: HTMLElement | null
}

/** Native panning and snap points; selection changes only after the gesture settles. */
export function useTabScroll(options: {
  list: () => HTMLElement | undefined
  mode: () => TabScrollMode
  suspended: () => boolean
  value: () => string
  select: (value: string, direction: TabScrollDirection) => void
  edgeSwipe: (direction: TabScrollDirection, offset: number) => void
  prepareDrag: () => void
}) {
  const end = ref(0)
  const dragging = ref(false)
  let timer: ReturnType<typeof setTimeout> | undefined
  let observer: ResizeObserver | undefined
  let touching = false
  let scrolled = false
  let userScrolling = false
  let restoring = options.suspended()
  let gesture: { offset: number; index: number; items: HTMLElement[] } | undefined
  let gestureTarget: HTMLElement | undefined
  let scrollDirection: TabScrollDirection = 1
  let skipClick = false
  let pointer: DragPointer | undefined
  let pendingPointer: DragPointer | undefined

  function clearTimer() {
    clearTimeout(timer)
    timer = undefined
  }
  function positions() {
    const list = options.list()
    if (!list?.clientWidth) return []
    const start = list.getBoundingClientRect().left + list.clientLeft
    return Array.from(list.querySelectorAll<HTMLElement>('[role="tab"]')).map((node) => ({
      node,
      left: node.getBoundingClientRect().left - start,
      width: node.getBoundingClientRect().width,
    }))
  }
  function measure() {
    if (options.suspended()) return
    const list = options.list()
    const items = positions()
    if (!list || !items.length) {
      end.value = 0
      return
    }
    const first = Math.min(...items.map((item) => item.left))
    const last = Math.max(...items.map((item) => item.left + item.width))
    // Let even the final short tab reach the leading edge. Browsing-only lists
    // add no overflow when all tabs fit. Also works with positioned triggers.
    end.value =
      options.mode() === 'first-visible' || last - first > list.clientWidth + 1
        ? Math.max(...items.map((item) => item.left)) + list.scrollLeft + list.clientWidth - 1
        : 0
    for (const { node } of items) observer?.observe(node)
  }
  function settle() {
    clearTimer()
    if (!scrolled || touching || options.suspended()) return
    const list = options.list()
    const items = positions().filter(({ node }) => !node.hasAttribute('disabled'))
    const nearest =
      items.find(({ node }) => node === gestureTarget) ??
      items.sort((a, b) => Math.abs(a.left) - Math.abs(b.left))[0]
    if (!list || !nearest) return
    // Oversized labels can pan internally in CSS Scroll Snap. Finish at a real tab
    // boundary as well, so both modes always stop on an element.
    if (Math.abs(nearest.left) > 1 && list.scrollWidth > list.clientWidth) {
      list.scrollTo({ left: list.scrollLeft + nearest.left, behavior: 'instant' })
    }
    scrolled = false
    userScrolling = false
    gestureTarget = undefined
    if (options.mode() === 'first-visible') {
      const value = nearest.node.dataset.value
      if (value !== undefined && value !== options.value()) options.select(value, scrollDirection)
    }
  }
  function scroll() {
    if (options.suspended()) return
    if (!userScrolling) {
      // A browser can re-snap to a recycled DOM trigger on the following frame,
      // after the transition's synchronous reset. Correct that restoration too.
      alignSelected(restoring)
      return
    }
    scrolled = true
    clearTimer()
    // Fallback for browsers without scrollend; scrolling/momentum keeps postponing it.
    timer = setTimeout(settle, 160)
  }
  function touchStart() {
    touching = true
    userScrolling = !options.suspended()
    restoring = false
    clearTimer()
    gestureTarget = undefined
    const items = positions()
      .filter(({ node }) => !node.hasAttribute('disabled'))
      .sort((a, b) => a.left - b.left)
    const nearest = [...items].sort((a, b) => Math.abs(a.left) - Math.abs(b.left))[0]
    gesture = {
      offset: options.list()?.scrollLeft ?? 0,
      index: items.indexOf(nearest!),
      items: items.map(({ node }) => node),
    }
  }
  function touchEnd() {
    touching = false
    if (gesture && scrolled) {
      const delta = (options.list()?.scrollLeft ?? 0) - gesture.offset
      // One completed swipe advances at most one enabled tab, regardless of momentum.
      // A vertical gesture or a tap does not change the target.
      if (Math.abs(delta) > 32) {
        scrollDirection = delta > 0 ? 1 : -1
        const index = Math.max(
          0,
          Math.min(gesture.items.length - 1, gesture.index + Math.sign(delta)),
        )
        gestureTarget = gesture.items[index]
      }
    }
    gesture = undefined
    if (scrolled) scroll()
    else userScrolling = false
  }
  function wheel(event: WheelEvent) {
    if (!options.suspended() && (event.deltaX !== 0 || (event.shiftKey && event.deltaY !== 0))) {
      userScrolling = true
      restoring = false
      scrollDirection = (event.deltaX || event.deltaY) > 0 ? 1 : -1
    }
  }
  function directionTo(value: string): TabScrollDirection {
    const items = positions()
    const current = items.find(({ node }) => node.dataset.value === options.value())
    const next = items.find(({ node }) => node.dataset.value === value)
    return current && next && next.left < current.left ? -1 : 1
  }
  function releasePointer() {
    const list = options.list()
    const previous = pointer
    pointer = undefined
    if (previous && list?.hasPointerCapture?.(previous.id)) list.releasePointerCapture(previous.id)
    list?.style.removeProperty(`--${dsPrefix}-tabs-drag-offset`)
    dragging.value = false
  }
  function startPointer(input: DragPointer) {
    touchStart()
    pointer = { ...input, scroll: options.list()?.scrollLeft ?? 0 }
    dragging.value = true
  }
  function activatePointer(input: DragPointer) {
    touching = scrolled = userScrolling = false
    gesture = undefined
    gestureTarget = undefined
    clearTimer()
    if (!input.target || input.target.hasAttribute('disabled')) return
    // A composed carousel may move the button between press and release. Activate
    // the original trigger, then consume the browser's potentially retargeted click.
    skipClick = true
    input.target.focus({ preventScroll: true })
    input.target.click()
  }
  function pointerDown(event: PointerEvent) {
    if (event.pointerType === 'touch') {
      if (options.suspended()) options.prepareDrag()
      return
    }
    if (event.pointerType !== 'mouse' || event.button !== 0 || !event.isPrimary) return
    event.preventDefault()
    skipClick = false
    const input: DragPointer = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      scroll: options.list()?.scrollLeft ?? 0,
      moved: false,
      target: (event.target as HTMLElement).closest<HTMLElement>('[role="tab"]'),
    }
    // Also receive release/cancellation when a press leaves the strip before a move.
    options.list()?.setPointerCapture?.(event.pointerId)
    if (options.suspended()) {
      pendingPointer = input
      options.prepareDrag()
    } else startPointer(input)
  }
  function pointerMove(event: PointerEvent) {
    const list = options.list()
    if (!pointer || pointer.id !== event.pointerId || !list || options.suspended()) return
    const dx = event.clientX - pointer.x
    const dy = event.clientY - pointer.y
    if (dx === 0 && dy === 0) return
    if (Math.abs(dx) >= 6 || Math.abs(dy) >= 6) pointer.moved = true
    event.preventDefault()
    list.setPointerCapture?.(event.pointerId)
    const scale = list.getBoundingClientRect().width / list.clientWidth || 1
    const offset = pointer.scroll - dx / scale
    list.scrollLeft = offset
    // The leading edge of a cyclic carousel still follows a backwards drag.
    list.style.setProperty(`--${dsPrefix}-tabs-drag-offset`, `${list.scrollLeft - offset}px`)
    scrolled = true
    scrollDirection = dx < 0 ? 1 : -1
  }
  async function pointerUp(event: PointerEvent) {
    if (pendingPointer?.id === event.pointerId) {
      const input = pendingPointer
      pendingPointer = undefined
      const list = options.list()
      if (list?.hasPointerCapture?.(input.id)) list.releasePointerCapture(input.id)
      activatePointer(input)
      return
    }
    if (!pointer || pointer.id !== event.pointerId) return
    const start = pointer
    const dx = event.clientX - start.x
    const dy = event.clientY - start.y
    const list = options.list()
    const atEdge = Math.abs((list?.scrollLeft ?? 0) - start.scroll) < 1
    const scale = list ? list.getBoundingClientRect().width / list.clientWidth || 1 : 1
    const edgeOffset = (list?.scrollLeft ?? 0) - (start.scroll - dx / scale)
    releasePointer()
    if (!start.moved) {
      activatePointer(start)
      return
    }
    skipClick = true
    touchEnd()
    if (
      atEdge &&
      Math.abs(dx) > 32 &&
      Math.abs(dx) > Math.abs(dy) * 1.2 &&
      options.mode() === 'first-visible'
    ) {
      scrolled = userScrolling = false
      clearTimer()
      options.edgeSwipe(dx < 0 ? 1 : -1, edgeOffset)
    } else {
      await nextTick()
      settle()
    }
  }
  function pointerCancel() {
    pendingPointer = undefined
    if (!pointer) return
    releasePointer()
    touching = scrolled = userScrolling = false
    gesture = undefined
    gestureTarget = undefined
    clearTimer()
  }
  function click(event: MouseEvent) {
    if (!skipClick || event.detail === 0) return
    skipClick = false
    event.preventDefault()
    event.stopImmediatePropagation()
  }
  async function refresh() {
    await nextTick()
    measure()
  }
  function alignSelected(force = false) {
    if ((!force && options.mode() !== 'first-visible') || options.suspended() || touching) return
    const item = positions().find(({ node }) => node.dataset.value === options.value())
    const list = options.list()
    if (item && list && Math.abs(item.left) > 1 && list.scrollWidth > list.clientWidth)
      list.scrollTo({ left: list.scrollLeft + item.left, behavior: 'instant' })
  }
  watch(
    options.suspended,
    () => {
      if (options.suspended()) pointerCancel()
      clearTimer()
      scrolled = false
      userScrolling = false
      restoring = true
      gesture = undefined
      gestureTarget = undefined
      if (!options.suspended()) {
        measure()
        // Re-enabling snap can restore the old snapped DOM node after a carousel
        // recycled it to the end. Realign before another input event can arrive.
        alignSelected(true)
        if (pendingPointer) {
          const input = pendingPointer
          pendingPointer = undefined
          startPointer(input)
        } else if (touching) touchStart()
      }
    },
    { flush: 'post' },
  )
  watch(
    [options.value, options.mode],
    async () => {
      measure()
      // A newly enabled leading-selection mode can introduce trailing space.
      // Wait for that spacer before aligning an initially non-first value.
      await nextTick()
      alignSelected()
    },
    { flush: 'post' },
  )
  onMounted(async () => {
    observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(measure)
    const list = options.list()
    if (list) observer?.observe(list)
    measure()
    await nextTick()
    alignSelected()
  })
  onBeforeUnmount(() => {
    pointerCancel()
    clearTimer()
    observer?.disconnect()
  })
  return {
    end,
    dragging,
    scroll,
    settle,
    touchStart,
    touchEnd,
    wheel,
    refresh,
    directionTo,
    pointerDown,
    pointerMove,
    pointerUp,
    pointerCancel,
    click,
  }
}
