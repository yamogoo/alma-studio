import { computed, ref } from 'vue'
import { selectRecipeStyles, type RecipeStyles } from '@alma-tokens/tokens/recipe-styles'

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

export function useRowFeedback(selected: () => boolean, disabled: () => boolean, expanded: () => boolean,
  checked: () => boolean = () => false, contains: () => boolean = () => false, root: () => boolean = () => false) {
  const hover = ref(false)
  const pressed = ref(false)
  const focusVisible = ref(false)
  const state = computed(() => {
    const flags = { selected: selected(), disabled: disabled(), containsSelection: contains(),
      expanded: expanded(), checked: checked(), hover: hover.value, pressed: pressed.value, focusVisible: focusVisible.value }
    const active = Object.entries(flags).filter(([, on]) => on).map(([name]) => name)
    const result = selectRecipeStyles(recipe, { level: root() ? 'root' : 'child' }, active)
    return result.row.state as 'default' | 'hover' | 'focused' | 'pressed' | 'selected' | 'disabled'
  })
  const release = () => { pressed.value = false }
  return {
    state,
    events: {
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
