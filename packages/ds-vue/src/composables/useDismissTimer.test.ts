import { enableAutoUnmount, mount } from '@vue/test-utils'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { useDismissTimer } from './useDismissTimer'

enableAutoUnmount(afterEach)
beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

function setupTimer(options: { enabled?: boolean; duration?: number; paused?: boolean } = {}) {
  const enabled = ref(options.enabled ?? true)
  const duration = ref(options.duration ?? 1000)
  const paused = ref(options.paused ?? false)
  const dismiss = vi.fn()
  const wrapper = mount(
    defineComponent({
      setup() {
        useDismissTimer(
          () => enabled.value,
          () => duration.value,
          dismiss,
          () => paused.value,
        )
        return () => h('div')
      },
    }),
  )
  return { enabled, duration, paused, dismiss, wrapper }
}

it('dismisses once after the full configured duration', async () => {
  const { dismiss } = setupTimer()
  await vi.advanceTimersByTimeAsync(999)
  expect(dismiss).not.toHaveBeenCalled()
  await vi.advanceTimersByTimeAsync(1)
  expect(dismiss).toHaveBeenCalledOnce()
  await vi.advanceTimersByTimeAsync(5000)
  expect(dismiss).toHaveBeenCalledOnce()
})

it.each([0, -1, NaN, Infinity])(
  'ignores an invalid duration of %s until a valid duration is provided',
  async (delay) => {
    const { duration, dismiss } = setupTimer({ duration: delay })
    await vi.advanceTimersByTimeAsync(5000)
    expect(dismiss).not.toHaveBeenCalled()
    duration.value = 500
    await nextTick()
    await vi.advanceTimersByTimeAsync(499)
    expect(dismiss).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1)
    expect(dismiss).toHaveBeenCalledOnce()
  },
)

it('starts only when enabled and resets the full interval after disabling and re-enabling', async () => {
  const { enabled, dismiss } = setupTimer({ enabled: false })
  await vi.advanceTimersByTimeAsync(2000)
  expect(dismiss).not.toHaveBeenCalled()
  enabled.value = true
  await nextTick()
  await vi.advanceTimersByTimeAsync(400)
  enabled.value = false
  await nextTick()
  await vi.advanceTimersByTimeAsync(2000)
  expect(dismiss).not.toHaveBeenCalled()

  enabled.value = true
  await nextTick()
  await vi.advanceTimersByTimeAsync(999)
  expect(dismiss).not.toHaveBeenCalled()
  await vi.advanceTimersByTimeAsync(1)
  expect(dismiss).toHaveBeenCalledOnce()
})

it('accumulates the elapsed active time over repeated pauses', async () => {
  const { paused, dismiss } = setupTimer()
  await vi.advanceTimersByTimeAsync(300)
  paused.value = true
  await nextTick()
  await vi.advanceTimersByTimeAsync(5000)
  expect(dismiss).not.toHaveBeenCalled()
  paused.value = false
  await nextTick()
  await vi.advanceTimersByTimeAsync(200)
  paused.value = true
  await nextTick()
  await vi.advanceTimersByTimeAsync(5000)
  expect(dismiss).not.toHaveBeenCalled()

  paused.value = false
  await nextTick()
  await vi.advanceTimersByTimeAsync(499)
  expect(dismiss).not.toHaveBeenCalled()
  await vi.advanceTimersByTimeAsync(1)
  expect(dismiss).toHaveBeenCalledOnce()
})

it('waits for an initially paused timer and uses a changed duration while paused', async () => {
  const { paused, duration, dismiss } = setupTimer({ paused: true })
  await vi.advanceTimersByTimeAsync(5000)
  expect(dismiss).not.toHaveBeenCalled()
  duration.value = 200
  await nextTick()
  await vi.advanceTimersByTimeAsync(5000)
  paused.value = false
  await nextTick()
  await vi.advanceTimersByTimeAsync(199)
  expect(dismiss).not.toHaveBeenCalled()
  await vi.advanceTimersByTimeAsync(1)
  expect(dismiss).toHaveBeenCalledOnce()
})

it('restarts a running timer when the duration changes and cancels it when the duration becomes invalid', async () => {
  const { duration, dismiss } = setupTimer()
  await vi.advanceTimersByTimeAsync(500)
  duration.value = 2000
  await nextTick()
  await vi.advanceTimersByTimeAsync(1500)
  expect(dismiss).not.toHaveBeenCalled()
  duration.value = 0
  await nextTick()
  await vi.advanceTimersByTimeAsync(3000)
  expect(dismiss).not.toHaveBeenCalled()
  duration.value = 300
  await nextTick()
  await vi.advanceTimersByTimeAsync(300)
  expect(dismiss).toHaveBeenCalledOnce()
})

it('cleans up a pending timer and stops reacting to changes after unmount', async () => {
  const { wrapper, duration, enabled, paused, dismiss } = setupTimer()
  await vi.advanceTimersByTimeAsync(400)
  wrapper.unmount()
  expect(vi.getTimerCount()).toBe(0)
  duration.value = 100
  enabled.value = false
  paused.value = true
  await nextTick()
  enabled.value = true
  paused.value = false
  await nextTick()
  await vi.advanceTimersByTimeAsync(5000)
  expect(dismiss).not.toHaveBeenCalled()
  expect(vi.getTimerCount()).toBe(0)
})
