import { expect, it } from 'vitest'
import { presets, resolveMaterial, validateMaterials, type MaterialConfig } from '@alma-tokens/tokens/materials'
import { defaultConfig } from '../src/theme/editor/domain'
import { normalizeEditorConfig } from '../src/theme/editor/normalizeConfig'
import { materialDocument } from '../src/theme/editor/materials'
import { readRegistry } from '../src/theme/editor/dtcg/registry'
import { prepareRegistry, resolvePackage } from '../src/theme/editor/dtcg/package'
import { COMPONENT_RECIPES_EXTENSION } from '../src/theme/editor/dtcg/recipes'
import { registryTypeScript } from '../src/theme/editor/dtcg/typescript'
import { exportComponentRecipes } from '../src/theme/editor/tokenIo'
import { productCatalog, readProduct } from '../src/theme/editor/workbench/product/axes'
import { withMaterials, themePatch } from '../src/theme/editor/workbench/product/contracts/catalog'
import { changeSource } from '../src/theme/editor/workbench/product/contracts/commands'
import { definition, emptyProduct } from '../src/theme/editor/workbench/product/contracts/model'
import { floatingToolbar, part } from '../src/theme/editor/workbench/product/contracts/examples'
import { resolve } from '../src/theme/editor/workbench/product/contracts/resolve'
import { agent, pack, validate } from '../src/theme/editor/workbench/product/contracts/document'

const config = (): MaterialConfig => ({
  materials: { floatingChrome: { refraction: .22 }, inspectorGlass: { extends: 'floatingChrome', label: 'Inspector' } },
  modes: { dark: { materials: { floatingChrome: { frost: .32 } } } },
  materialRecipes: { Popover: { material: 'inspectorGlass', overrides: { dispersion: 0 }, locked: { frost: true } } },
})
it('keeps zero, locked fields, renamed presets, type switches and independent Reset', () => {
  const c = config()
  const current = () => resolveMaterial(c, 'Popover', 'dark', { overrides: { frost: 1 } })
  expect(current().values).toMatchObject({ refraction: .22, dispersion: 0, frost: .32 })
  c.materials!.inspectorGlass.label = 'Changed'
  c.materials!.floatingChrome.refraction = .3
  c.materials!.floatingChrome.kind = 'frostedGlass'
  expect(current().inactive).toContain('dispersion')
  c.materials!.floatingChrome.kind = 'liquidGlass'
  expect(current().values).toMatchObject({ refraction: .3, dispersion: 0 })
  delete c.materialRecipes!.Popover!.overrides!.dispersion
  expect(current().values?.dispersion).toBe(.15)
  expect(resolveMaterial(c, 'Surface', 'light').id).toBeUndefined()
  expect(resolveMaterial(c, 'Popover', 'dark', { material: 'none' }).id).toBe('none')
})
it('reports broken links, cycles, units and out-of-range values at import', () => {
  for (const [raw, path] of [
    [{ materials: { foo: { extends: 'foo' } } }, 'materials.foo.extends'],
    [{ materialRecipes: { Button: { material: 'missing' } } }, 'materialRecipes.Button.material'],
    [{ materials: { liquidGlass: { fallback: 'liquidGlass' } } }, 'materials.liquidGlass.fallback'],
    [{ materials: { liquidGlass: { refraction: .8 } } }, 'materials.liquidGlass.refraction'],
    [{ modes: { dark: { materials: { liquidGlass: { blur: { value: 4, unit: 'em' } } } } } }, 'modes.dark.materials.liquidGlass.blur.unit'],
  ] as const) expect(() => validateMaterials(raw as MaterialConfig)).toThrow(path)
})
it('round trips the exposed toolbar, locked buttons and custom material through Product DS', () => {
  const c = config()
  const p = floatingToolbar(['none', ...Object.keys(presets(c))])
  const context = { catalog: withMaterials(productCatalog, c), variants: {}, dimensions: {}, surfaceMaterials: c }
  expect(validate(p, context)).toEqual([])
  const doc = agent(p, context)
  expect(doc.components.floatingToolbar.sample.roots[0].props.material).toBe('floatingChrome')
  const tree = resolve(p, context, 'floatingToolbar', { props: { material: 'inspectorGlass' } })
  expect(tree.values['chrome.material']).toBe('inspectorGlass')
  expect(tree.values['undo.material']).toBe('none')
  const result = readProduct(JSON.stringify({ format: 'alma.product', version: 3,
    $extensions: { 'example.design': { custom: [1, 2] } },
    sheets: [{ id: 'sheet', title: 'Example', sections: [] }], surfaceMaterials: materialDocument(c),
    product: pack(p), theme: themePatch(p, context), agent: doc }))
  expect(result.surfaceMaterials).toEqual(c)
  expect(result.product).toEqual(p)
  expect(result.$extensions).toEqual({ 'example.design': { custom: [1, 2] } })
})
it('keeps instance overrides sparse on one Popover and resets them through composition commands', () => {
  const p = emptyProduct()
  p.definitions.dialogs = definition('dialogs', 'Dialogs', [
    part('settings', 'popover', 'Settings'), part('help', 'popover', 'Help'),
  ])
  const c = config()
  delete c.materialRecipes!.Popover!.overrides
  const ctx = { catalog: withMaterials(productCatalog, c), variants: {}, dimensions: {}, surfaceMaterials: c }
  const tree = () => resolve(p, ctx, 'dialogs')
  changeSource(p, 'dialogs', 'settings.dispersion', { op: 'set', value: 0 })
  expect(tree().issues).toEqual([])
  expect(ctx.catalog.popover.axes.frost.recipeLocked).toBe(true)
  c.materials!.floatingChrome.refraction = .33
  const [settings, help] = tree().roots
  expect(settings.material?.local.overrides).toEqual({ dispersion: 0 })
  expect(settings.material?.dark).toMatchObject({ part: 'Content', source: 'recipe',
    values: { refraction: .33, dispersion: 0 }, origins: { dispersion: 'local.overrides.dispersion' } })
  expect(help.material?.dark.values?.dispersion).toBe(.15)
  changeSource(p, 'dialogs', 'settings.dispersion', { op: 'reset' })
  expect(tree().roots[0].material?.dark.values?.dispersion).toBe(.15)
})
it('projects a self-contained Popover and typed tokens into TS, JSON and DTCG', () => {
  const old = normalizeEditorConfig(defaultConfig())
  expect(old.themes.surfaceMaterials).toBeUndefined()
  old.themes.surfaceMaterials = config()
  const project = normalizeEditorConfig(JSON.parse(JSON.stringify(old)))
  const doc = JSON.parse(exportComponentRecipes(project))
  expect(doc.surfaceMaterials.config).toEqual(config())
  const registry = readRegistry(project)
  const options = { prefix: 'demo', excludedFacets: { recipe: doc.recipes.map((r: {id:string}) => r.id).filter((id:string) => id !== 'Popover') } }
  const prepared = prepareRegistry(registry, options)
  const recipes = prepared.componentRecipes!
  expect(recipes.recipes.map(r => r.id)).toEqual(['Popover'])
  expect(recipes.recipes[0].material?.dark).toEqual(resolveMaterial(config(), 'Popover', 'dark'))
  expect(recipes.surfaceMaterials?.presets.inspectorGlass.dark.blur.$type).toBe('dimension')
  expect(recipes.surfaceMaterials?.presets.inspectorGlass.dark.refraction.$type).toBe('number')
  expect(resolvePackage(prepared).$extensions).toHaveProperty([COMPONENT_RECIPES_EXTENSION, 'surfaceMaterials'])
  expect(registryTypeScript(registry, options)).toContain('export const surfaceMaterials')
}, 45000)
