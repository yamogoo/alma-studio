import { expect, it } from 'vitest'
import { firstVirtualIndex, virtualListLayout } from './virtualListLayout'

it('uses measured variable heights and estimates for unvisited rows', () => {
  const items = ['group', 'token', 'another']
  const layout = virtualListLayout(items, item => item, item => item === 'group' ? 28 : 56, new Map([['token', 80]]))
  expect(layout.entries.map(({ start, size }) => [start, size])).toEqual([[0, 28], [28, 80], [108, 56]])
  expect(layout.total).toBe(164)
  expect(layout.indices.get('another')).toBe(2)
  expect([0, 27, 28, 107, 108, 164].map(offset => firstVirtualIndex(layout.entries, offset))).toEqual([0, 0, 1, 1, 2, 3])
})

it('tracks heights by stable item key when branches collapse or rows move', () => {
  const layout = virtualListLayout(['another', 'token'], item => item, 50, new Map([['token', 80], ['another', 60]]))
  expect(layout.entries.map(({ key, start, size }) => [key, start, size])).toEqual([['another', 0, 60], ['token', 60, 80]])
  expect(firstVirtualIndex([], 0)).toBe(0)
})
