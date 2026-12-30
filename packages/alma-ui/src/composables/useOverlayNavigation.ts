import { ref } from 'vue'

/** Some browsers do not focus buttons on click. Keep Tab anchored to the opener. */
export function focusOverlayTrigger(event: MouseEvent) {
  if (event.detail > 0 && event.currentTarget instanceof HTMLElement) {
    event.currentTarget.focus({ preventScroll: true })
  }
}

/** Keep visual focus independent of the active descendant maintained by Ark. */
export function useOverlayNavigation() {
  const navigationInput = ref<'pointer' | 'keyboard'>()
  const navigationListeners = {
    onPointerdownCapture: () => { navigationInput.value = 'pointer' },
    onKeydownCapture: () => { navigationInput.value = 'keyboard' },
  }

  return { navigationInput, navigationListeners }
}
