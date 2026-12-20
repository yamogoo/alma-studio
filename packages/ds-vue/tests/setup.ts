import { vi } from 'vitest'
globalThis.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} }
if (typeof window !== 'undefined') {
  if (!window.IntersectionObserver) {
    window.IntersectionObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
      takeRecords() { return [] }
      root = null
      rootMargin = ''
      thresholds = []
    }
  }
  Object.defineProperty(window, 'matchMedia', { value: vi.fn(() => ({ matches: false, addEventListener() {}, removeEventListener() {} })) })
  // jsdom does not implement element scrolling; Ark uses these methods when selecting options.
  if (!HTMLElement.prototype.scrollTo) {
    HTMLElement.prototype.scrollTo = function (options: ScrollToOptions | number, y?: number) {
      if (typeof options === 'number') {
        this.scrollLeft = options
        this.scrollTop = y ?? 0
      } else {
        this.scrollLeft = options.left ?? this.scrollLeft
        this.scrollTop = options.top ?? this.scrollTop
      }
    }
  }
  if (!HTMLElement.prototype.scrollIntoView) HTMLElement.prototype.scrollIntoView = () => {}
}
