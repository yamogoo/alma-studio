/** Transient presentation inputs only. Never write these back to component props. */
export function recipeSnapshot(state: string | undefined, active: readonly string[]) {
  const flags = new Set(active)
  if (state) flags.add(state)
  if (flags.has('focusVisible')) flags.add('focused')
  if (flags.has('disabled')) {
    flags.delete('pressed')
    flags.delete('hover')
  }
  return flags
}
