import { expect, it } from 'vitest'
import { resolveMaterial } from '@alma-tokens/tokens/materials'
import { defineTheme, defaultTheme } from '../theme'
import { glassOptions } from '../composables/material'

it('extends presets field by field in the existing API', () => {
  const base = defineTheme({ name: 'Base', extends: defaultTheme, materials: {
    floatingChrome: { refraction: .2, dispersion: .15, blur: { value: 4, unit: 'px' } },
  }, components: { Popover: { defaults: { material: 'floatingChrome' } } } })
  const child = defineTheme({ name: 'Child', extends: base,
    materials: { floatingChrome: { refraction: .16 } },
    modes: { dark: { materials: { floatingChrome: { frost: 0 } } } },
  })
  const lens = resolveMaterial(child.overrides, 'Popover', 'dark')
  expect(lens.values).toMatchObject({ refraction: .16, dispersion: .15, frost: 0 })
  expect(child.components.Popover.material).toBe('floatingChrome')
  expect(() => defineTheme({ name: 'Broken', components: { Sidebar: { defaults: { material: 'missing' } } } }))
    .toThrow('components.Sidebar.defaults.material')
  const geometry = { width: 200, height: 50, sourceWidth: 500, sourceHeight: 250, radius: 999 }
  expect(glassOptions(lens.values!, geometry)).toMatchObject({ optics: 'liquidgl', radius: 25,
    saturation: 120, blur: 4, shadow: false, liquidGL: { refraction: .016, aberration: .15, frost: .5, specular: false } })
  expect(glassOptions({ ...lens.values!, refraction: 0 }, geometry).liquidGL).toMatchObject({ refraction: 0, bevelDepth: 0 })
})
