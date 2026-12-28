import { expect, it } from 'vitest'
import { contrastMath } from '@alma-tokens/colors'
import { splitSeparatorContrast } from '../src/editor/separatorContrast'

const color = (hex: string) => contrastMath.parse(hex)!
const clear = color('#00000000')
const white = color('#ffffff')
const black = color('#000000')
const tones = { darker: black, lighter: white }

it('checks both actions on each backdrop and preserves a failing authored direction', () => {
  const mixed = [clear, color('#ffffff30')] as const
  const automatic = splitSeparatorContrast(tones, mixed, [black, color('#111111')])
  expect(automatic).toMatchObject({tone:'lighter',status:'pass'})
  expect(automatic.choices[1].ratios).toHaveLength(4)
  expect(splitSeparatorContrast(tones, mixed, [black], 'darker')).toMatchObject({tone:'darker',status:'authored-failure'})
  expect(splitSeparatorContrast(tones, [white, black], [white]).status).toBe('no-passing-anchor')
  expect(splitSeparatorContrast(tones, [clear, clear], [white,black]).status).toBe('no-passing-anchor')
  expect(() => splitSeparatorContrast(tones, mixed, [clear])).toThrow('backdrop')
})

it('does not round a borderline press into a passing divider', () => {
  const result = splitSeparatorContrast({darker:color('#687076'),lighter:color('#9fa7ad')},
    [color('#c4c8ca'),color('#dfe3e6')],[white])
  expect(result.choices[0].ratios[0]).toBeCloseTo(2.98994, 4)
  expect(result.status).toBe('no-passing-anchor')
})
