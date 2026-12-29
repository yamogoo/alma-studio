import { computed, inject, provide, ref, shallowRef, watch, type InjectionKey, type Ref } from 'vue'
import { selectRecipeStyles, type RecipeStyles } from '@alma-tokens/tokens/recipe-styles'
import type { MenuValue } from './menu'

interface Navigation {
  enabled: () => boolean
  current: () => MenuValue | null
  trail: Ref<readonly MenuValue[]>
  ancestors: () => readonly MenuValue[]
  activate: (value: MenuValue) => void
}

const scope: InjectionKey<Navigation | null> = Symbol('Menu navigation')
const childScope: InjectionKey<Navigation | null> = Symbol('Menu child slot')

export function provideNavigation(enabled: () => boolean, selection: () => MenuValue | null | undefined,
  navigate: (value: MenuValue) => void) {
  const parent = inject(childScope, null)
  const local = ref<MenuValue | null>(null)
  const trail = shallowRef<readonly MenuValue[]>([])
  provide(scope, parent ? {
    ...parent, enabled,
    activate(value) {
      // A child scope may observe its own selection while the root still
      // owns the current destination and the selected ancestor trail.
      navigate(value)
      parent.activate(value)
    },
  } : {
    enabled,
    current: () => selection() === undefined ? local.value : selection()!,
    trail,
    ancestors: () => [],
    activate(value) {
      if (selection() === undefined) local.value = value
      navigate(value)
    },
  })
  provide(childScope, null)
  return !!parent
}

const paint = (state: string) => ({ row: { state } })
const recipe: RecipeStyles = {
  defaults: {}, size: {}, base: paint('default'),
  variants: { level: { root: {}, child: {} } },
  statePriority: ['default', 'expanded', 'containsSelection', 'checked', 'focused', 'hover', 'selected', 'pressed', 'disabled'],
  states: { hover: paint('hover'), focused: paint('focused'), pressed: paint('pressed'),
    selected: paint('selected'), disabled: paint('disabled') },
  compoundVariants: [{
    id: 'selectedBranch', when: { level: 'root' },
    condition: { all: [{equals:['containsSelection',true]}, {equals:['disabled',false]}, {equals:['pressed',false]}] },
    set: paint('selected'),
  }],
}

export function useNavigationRow(value: () => MenuValue, selected: () => boolean | undefined, disabled: () => boolean,
  expanded: () => boolean, checked: () => boolean) {
  const menu = inject(scope, null)
  if (!menu?.enabled()) return
  const path = computed(() => [...menu.ancestors(), value()])
  provide(childScope, { ...menu, ancestors: () => path.value })
  const current = computed(() => selected() ?? menu.current() === value())
  watch([current, path], ([isCurrent, active], _, cleanup) => {
    if (!isCurrent) return
    menu.trail.value = active
    cleanup(() => { if (menu.trail.value === active) menu.trail.value = [] })
  }, { immediate: true })
  const contains = computed(() => menu.trail.value.slice(0, -1).includes(value()))
  const hover = ref(false)
  const pressed = ref(false)
  const focusVisible = ref(false)
  const state = computed(() => {
    const flags = { selected: current.value, disabled: disabled(), containsSelection: contains.value,
      expanded: expanded(), checked: checked(), hover: hover.value, pressed: pressed.value, focusVisible: focusVisible.value }
    const active = Object.entries(flags).filter(([, on]) => on).map(([name]) => name)
    const result = selectRecipeStyles(recipe, { level: path.value.length === 1 ? 'root' : 'child' }, active)
    return result.row.state as 'default' | 'hover' | 'focused' | 'pressed' | 'selected' | 'disabled'
  })
  const release = () => { pressed.value = false }
  return {
    current, contains, state,
    events: {
      click() { if (!disabled()) menu.activate(value()) },
      pointerenter() { hover.value = true },
      pointerleave() { hover.value = false; release() },
      pointerdown(e: PointerEvent) { if (e.button === 0 && !disabled()) pressed.value = true },
      pointerup: release, pointercancel: release, lostpointercapture: release,
      focus(e: FocusEvent) { focusVisible.value = (e.target as HTMLElement).matches(':focus-visible') },
      keydown(e: KeyboardEvent) { if (['Enter', ' '].includes(e.key) && !disabled()) pressed.value = true },
      keyup: release,
      blur() { focusVisible.value = false; release() },
    },
  }
}

// Native activation and disclosure buttons own Enter/Space. Up/Down, Home/End
// traverse the visible rows. Logical forward opens/enters a branch and backward
// closes/ascends it. Escape returns focus to the nearest open branch.
export function navigateRows(event: KeyboardEvent) {
  const host = event.currentTarget as HTMLElement
  const button = event.target as HTMLElement
  if (event.defaultPrevented || event.altKey || event.metaKey || event.ctrlKey) return
  const row = button.closest<HTMLElement>('[data-menu-row]')
  if (!row || !host.contains(row)) return
  const own = (node: Element, attr: string) => node.querySelector<HTMLButtonElement>(':scope > [data-menu-visual] [' + attr + ']')
  const parent = row.parentElement?.closest<HTMLElement>('[data-menu-row]')
  const disclosure = own(row, 'data-menu-disclosure')
  const open = disclosure?.getAttribute('aria-expanded') === 'true'
  if (event.key === 'Escape') {
    const target = open ? disclosure : parent && own(parent, 'data-menu-disclosure')
    if (!target) return
    event.preventDefault()
    target.focus()
    target.click()
    return
  }
  if (!button.hasAttribute('data-menu-activate')) return
  const rtl = getComputedStyle(host).direction === 'rtl'
  const forward = rtl ? 'ArrowLeft' : 'ArrowRight'
  const back = rtl ? 'ArrowRight' : 'ArrowLeft'
  const visible = (el: HTMLButtonElement) => !el.disabled && el.getClientRects().length > 0
  const rows = [...host.querySelectorAll<HTMLButtonElement>('[data-menu-activate]')].filter(visible)
  const index = rows.indexOf(button as HTMLButtonElement)
  if (index < 0) return
  switch (event.key) {
    case 'Home': rows[0]?.focus(); break
    case 'End': rows.at(-1)?.focus(); break
    case 'ArrowDown': rows[index + 1]?.focus(); break
    case 'ArrowUp': rows[index - 1]?.focus(); break
    case forward:
      if (!open) disclosure?.click()
      else if (rows[index + 1] && row.contains(rows[index + 1])) rows[index + 1]?.focus()
      break
    case back:
      if (open) disclosure?.click()
      else if (parent) own(parent, 'data-menu-activate')?.focus()
      break
    default: return
  }
  event.preventDefault()
}
