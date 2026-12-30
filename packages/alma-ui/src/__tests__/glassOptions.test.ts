import { expect, it } from 'vitest'
import { resolveMaterial } from '@alma-tokens/tokens/materials'
import { glassOptions } from '../composables/material'

it('normalizes displacement by the capture dimensions and preserves explicit optics', () => {
  const { values } = resolveMaterial({}, 'Surface', 'light', { material: 'floatingChrome' })
  const lens = { width: 60, height: 90, sourceWidth: 120, sourceHeight: 300, radius: 6 }
  const material = { ...values!, refraction: .25, frost: .25, blur: { value: 2, unit: 'px' as const } }
  expect(glassOptions(material, lens).liquidGL).toMatchObject({ refraction: .05, frost: .5 })
  expect(glassOptions(material, { ...lens, sourceHeight: 600 }).liquidGL?.refraction).toBe(.025)
  expect(glassOptions(material, { ...lens, width: 0 }).liquidGL?.refraction).toBe(0)
  const override = { refraction: 0, bevelDepth: .03, frost: 0 }
  expect(glassOptions(material, lens, override).liquidGL).toMatchObject(override)
})
