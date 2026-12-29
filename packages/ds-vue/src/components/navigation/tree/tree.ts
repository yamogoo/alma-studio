import { treeIndent } from '@alma-tokens/tokens/layout'
import { createListCollection } from '@ark-ui/vue/listbox'
import { inject, onBeforeUnmount, onMounted, provide, ref, type InjectionKey, type Ref } from 'vue'
import { layoutSpacing } from '../../layout/layout/layoutSpacing'
import type { Density } from '../../../theme'

export function treeStep(density: Density) {
  const steps = treeIndent[density].map(layoutSpacing)
  return steps.length === 1 ? steps[0] : 'calc(' + steps.join(' + ') + ')'
}

interface TreeScope {
  current: () => string | null
  tab: Ref<string | undefined>
  select: (id:string) => void
  activate: (id:string) => void
  depth: number
}
const scope: InjectionKey<TreeScope> = Symbol('Tree')

export function treeLevel() {
  const parent = inject(scope, null)
  if (parent) provide(scope, { ...parent, depth: parent.depth + 1 })
  return parent
}

const value = (row: HTMLElement) => row.dataset.treeValue!
const disabled = (row: HTMLElement) => row.getAttribute('aria-disabled') === 'true'
const parentRow = (row: HTMLElement) => row.parentElement?.closest<HTMLElement>('[role=treeitem]')

// The rendered slot order is authoritative, including after a subtree move.
// Use Ark collection traversal and typeahead without retaining a second model.
export function provideTree(root: Ref<HTMLElement | undefined>, current: () => string | null,
  select: (id:string) => void, activate: (id:string) => void) {
  const tab = ref<string>()
  provide(scope,{current,tab,select,activate,depth:0})
  const search = { keysSoFar:'', timer:0 }
  function rows() {
    const host = root.value!
    return Array.from(host.querySelectorAll<HTMLElement>('[data-tree-value]'))
      .filter(el => el.closest('[role=tree]') === host)
  }
  const visible = (el: HTMLElement) => !el.closest('[role=group][hidden]')
  function reconcile() {
    if (!root.value) return
    const all = rows()
    const ids = new Set<string>()
    for (const row of all) {
      const id = value(row)
      if (!id || ids.has(id)) throw Error('Missing or duplicate TreeItem value: ' + id)
      ids.add(id)
    }
    const available = all.filter(el => visible(el) && !disabled(el))
    if (available.some(row => value(row) === tab.value)) return
    const selected = all.find(row => value(row) === current())
    let target = selected
    while (target && !available.includes(target)) target = parentRow(target) ?? undefined
    tab.value = (target ?? available[0])?.dataset.treeValue
  }
  let observer: MutationObserver | undefined
  onMounted(() => {
    reconcile()
    observer = new MutationObserver(reconcile)
    observer.observe(root.value!,{subtree:true,childList:true,attributes:true,
      attributeFilter:['hidden','aria-disabled','data-tree-value']})
  })
  onBeforeUnmount(() => {
    observer?.disconnect()
    clearTimeout(search.timer)
  })
  return (event: KeyboardEvent) => {
    const row = event.target as HTMLElement
    if (event.defaultPrevented || event.isComposing || event.altKey || event.metaKey || event.ctrlKey ||
      !row.matches('[data-tree-value]') || row.closest('[role=tree]') !== root.value || disabled(row)) return
    const list = createListCollection({
      items: rows().filter(visible), itemToValue:value, isItemDisabled:disabled,
      itemToString: el => el.getAttribute('aria-label') ?? '',
    })
    const id = value(row)
    const forward = getComputedStyle(row).direction === 'rtl' ? 'ArrowLeft' : 'ArrowRight'
    const branch = row.getAttribute('aria-expanded')
    const toggle = () => row.querySelector<HTMLElement>(':scope > [data-tree-visual] [data-tree-toggle]')?.click()
    let target: string | null | undefined
    switch (event.key) {
      case 'Home': target = list.firstValue; break
      case 'End': target = list.lastValue; break
      case 'ArrowDown': target = list.getNextValue(id); break
      case 'ArrowUp': target = list.getPreviousValue(id); break
      case 'ArrowLeft':
      case 'ArrowRight':
        if (event.key === forward) {
          if (branch === 'false') toggle()
          else if (branch === 'true') target = list.items.find(node => parentRow(node) === row && !disabled(node))?.dataset.treeValue
        } else if (branch === 'true') toggle()
        else target = parentRow(row)?.dataset.treeValue
        break
      case 'Enter':
        if (branch !== null) toggle()
        else { select(id); activate(id) }
        break
      case ' ': select(id); break
      default:
        if (event.key.length !== 1) return
        target = list.search(event.key,{state:search,currentValue:id})
    }
    event.preventDefault()
    if (target) list.find(target)?.focus()
  }
}
