import {getCurrentInstance,onMounted,onUpdated,shallowRef} from 'vue'

const scopeSelector = '[data-alma-scope], [data-alma-foundation-profile], [data-alma-theme], [data-theme], [data-density], [data-platform], [data-viewport]'

/** A teleported overlay must inherit from the nearest logical token scope.
 * Root-level overlays retain the usual body portal. */
export function useScopedTeleport() {
  const instance = getCurrentInstance()
  const target = shallowRef<string | Element>('body')
  function updateTarget() {
    const anchor = instance?.vnode.el as Node | null | undefined
    const boundary = anchor?.parentElement?.closest(scopeSelector)
    target.value = boundary && boundary !== document.documentElement ? boundary : 'body'
  }
  onMounted(updateTarget)
  onUpdated(updateTarget)
  return target
}
