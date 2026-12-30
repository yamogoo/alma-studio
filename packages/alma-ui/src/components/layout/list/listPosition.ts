import type { ObjectDirective } from 'vue'

// Observe each sibling set once. DOM order also covers slot fragments, keyed moves
// and conditional content from the constructor. Position is output, never project state.
type Position = 'single' | 'first' | 'middle' | 'last'
const groups = new WeakMap<Element, MutationObserver>()

function update(parent: Element) {
  let previous: Element | undefined
  let first = true
  const position = (value: Position) => previous?.setAttribute('data-position', value)
  for (const child of parent.children) {
    if (child.matches('[hidden], [aria-hidden="true"]') || (child as HTMLElement).style.display === 'none') {
      if (child.hasAttribute('data-list-row')) child.removeAttribute('data-position')
      continue
    }
    if (child.hasAttribute('data-list-row')) {
      position(first ? 'first' : 'middle')
      first = !previous
      previous = child
    } else if (child.matches('[data-list-boundary], [role="separator"], header, [role="list"]')) {
      position(first ? 'single' : 'last')
      previous = undefined
    }
  }
  position(first ? 'single' : 'last')
  if (!parent.querySelector(':scope > [data-list-row]')) {
    groups.get(parent)?.disconnect()
    groups.delete(parent)
  }
}

export const vListPosition: ObjectDirective<HTMLElement, Position | undefined> = {
  mounted(el, binding) {
    const parent = el.parentElement
    if (!parent || !el.closest('[role="list"], [data-list-stack], [data-list-boundary]')) {
      el.dataset.position = binding.value ?? 'single'
      return
    }
    if (groups.has(parent)) return
    const observer = new MutationObserver(records => {
      if (records.some(r => r.target === parent || r.target.parentElement === parent)) update(parent)
    })
    groups.set(parent, observer)
    observer.observe(parent, { childList: true, subtree: true, attributeFilter: ['style', 'hidden', 'aria-hidden'] })
    update(parent)
  },
  updated(el, binding) {
    if (!el.parentElement || !groups.has(el.parentElement)) el.dataset.position = binding.value ?? 'single'
  },
}
