export interface VirtualListEntry<T> {
  item: T
  key: string
  index: number
  start: number
  size: number
}

export function virtualListLayout<T>(
  items: readonly T[],
  itemKey: (item: T) => string,
  estimate: number | ((item: T) => number),
  measured: ReadonlyMap<string, number>,
) {
  let total = 0
  const indices = new Map<string, number>()
  const entries = items.map((item, index): VirtualListEntry<T> => {
    const key = itemKey(item)
    const estimated = typeof estimate === 'function' ? estimate(item) : estimate
    const size = measured.get(key) ?? Math.max(1, Number.isFinite(estimated) ? estimated : 1)
    const entry = { item, key, index, start: total, size }
    total += size
    indices.set(key, index)
    return entry
  })
  return { entries, indices, total }
}

/** First item whose bottom is below the given offset. */
export function firstVirtualIndex<T>(entries: readonly VirtualListEntry<T>[], offset: number) {
  let low = 0
  let high = entries.length
  while (low < high) {
    const middle = (low + high) >>> 1
    const entry = entries[middle]
    if (entry.start + entry.size <= offset) low = middle + 1
    else high = middle
  }
  return low
}
