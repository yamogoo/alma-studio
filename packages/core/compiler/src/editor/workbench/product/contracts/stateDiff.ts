import { copy, get, type Value } from './model'

export type StateValue = Value | null | StateValue[] | { [key: string]: StateValue }
export type DiffCategory = 'state' | 'navigation' | 'context' | 'configuration' | 'provider' | 'derived'
export interface StateChange {
  category: DiffCategory
  field: string
  path: (string | number)[]
  operation: 'add' | 'remove' | 'replace' | 'move'
  previous?: StateValue
  next?: StateValue
}

/** Compare already validated, capture-filtered projections. Nothing here dispatches a mutation. */
export function fieldChanges(category: DiffCategory, field: string, before: StateValue | undefined,
  after: StateValue | undefined, itemKey?: string): StateChange[] {
  const result: StateChange[] = []
  function change(path: StateChange['path'], operation: StateChange['operation'],
    previous?: StateValue, next?: StateValue) {
    result.push({ category, field, path, operation,
      ...(previous !== undefined && {previous:copy(previous)}), ...(next !== undefined && {next:copy(next)}) })
  }
  function keyed(items: StateValue[], key: string) {
    const index = new Map<string | number, number>()
    items.forEach((item, i) => {
      const id = item && typeof item === 'object' && !Array.isArray(item) ? get(item, key) : undefined
      if ((typeof id !== 'string' && typeof id !== 'number') || index.has(id)) throw Error('Missing or duplicate item identity in ' + field)
      index.set(id, i)
    })
    return index
  }
  function visit(a: StateValue | undefined, b: StateValue | undefined, path: StateChange['path']) {
    if (a === b) return
    if (a === undefined || b === undefined) return change(path, a === undefined ? 'add' : 'remove', a, b)
    if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b))
      return change(path, 'replace', a, b)
    if (Array.isArray(a) && Array.isArray(b)) {
      if (itemKey && path.length === 0) {
        const old = keyed(a, itemKey), current = keyed(b, itemKey)
        for (const [id, i] of old) if (!current.has(id)) change([id], 'remove', a[i])
        const retained = [...old.keys()].filter(id => current.has(id))
        let rank = 0
        for (const [id, i] of current) {
          const from = old.get(id)
          if (from === undefined) change([id], 'add', undefined, b[i])
          else {
            if (retained[rank++] !== id && from !== i) change([id], 'move', from, i)
            visit(a[from], b[i], [id])
          }
        }
      } else {
        for (let i = 0; i < Math.max(a.length, b.length); i++) visit(a[i], b[i], [...path, i])
      }
    } else if (!Array.isArray(a) && !Array.isArray(b)) {
      for (const key of [...new Set([...Object.keys(a), ...Object.keys(b)])].sort()) {
        visit(get(a,key), get(b,key), [...path, key])
      }
    }
  }
  visit(before, after, [])
  return result
}
