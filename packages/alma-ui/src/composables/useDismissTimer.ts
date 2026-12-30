import { onBeforeUnmount, onMounted, watch } from 'vue'

export function useDismissTimer(
  enabled: () => boolean,
  duration: () => number,
  dismiss: () => void,
  paused = () => false,
) {
  let remaining = 0
  let startedAt = 0
  let timer: ReturnType<typeof setTimeout> | undefined

  function stopTimer() {
    if (timer !== undefined) {
      clearTimeout(timer)
      remaining = Math.max(0, remaining - (Date.now() - startedAt))
      timer = undefined
    }
  }

  function startTimer() {
    startedAt = Date.now()
    timer = setTimeout(() => {
      timer = undefined
      dismiss()
    }, remaining)
  }

  onMounted(() => {
    watch([enabled, duration, paused], ([isEnabled, delay, isPaused], previous) => {
      stopTimer()
      if (!isEnabled || !Number.isFinite(delay) || delay <= 0) return
      if (!previous.length || !previous[0] || previous[1] !== delay) remaining = delay
      if (!isPaused) startTimer()
    }, { immediate: true })
  })
  onBeforeUnmount(stopTimer)
}
