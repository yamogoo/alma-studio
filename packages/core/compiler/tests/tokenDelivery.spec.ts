import {expect, it} from 'vitest'
import {initialize, readRegistry, webFiles, componentTokenStyles} from '../src'
import {tokenRegistry, registryTypeScript, prepareRegistry, resolvePackage} from '../src/tokens'
import {createArchetype, addElement} from '../src/editor/themeDefinitions'
import {tokenClosure} from '../src/editor/dtcg/tokenClosure'

const options = {prefix: 'alma'}

it('projects identical standalone exports without evaluating optional recipes or changing the project', () => {
  const connected = initialize({}).config
  const bare = initialize({starter:'tokens'}).config
  const expected = readRegistry(bare)
  connected.components.recipeOverrides = {version:1, appearances:{light:{Unknown:[{when:{size:'md'},set:{}}]}}}
  connected.products.push({id:'checkout', slug:'checkout', name:'Checkout', tokens:[]})
  connected.composition!.mappings.card = {surface:'missing'}
  const before = JSON.stringify(connected)
  const projected = tokenRegistry(connected)
  expect(JSON.stringify(connected)).toBe(before)
  expect(projected.consumerScope).toBe('disconnected')
  expect(projected.tokens.filter(t => ['component','product'].includes(t.metadata.layer))).toEqual([])
  expect(projected.tokens.some(t=>t.metadata.id.startsWith('theme/default/archetypes/controlSurface/'))).toBe(true)
  expect(projected.tokens.some(t=>t.metadata.id.startsWith('component/default/archetypes/control/'))).toBe(true)
  const web = webFiles(projected, options)
  expect(Object.keys(web).sort()).toEqual(['themes.css','tokens.css','tokens.scss'])
  expect(web).toEqual(webFiles(expected, options))
  const prepared = prepareRegistry(projected, options)
  expect(prepared.componentRecipes).toBeUndefined()
  expect(Object.keys(prepared.files).some(key=>key.includes('checkout'))).toBe(false)
  const baseline = prepareRegistry(expected, options)
  expect(prepared.files).toEqual(baseline.files)
  expect(resolvePackage(prepared, {appearance:'dark'})).toEqual(resolvePackage(baseline, {appearance:'dark'}))
  expect(registryTypeScript(projected, options)).toBe(registryTypeScript(expected, options))
  expect(JSON.stringify(connected)).toBe(before)
}, 120000)

it('keeps authored links and reports broken Core references even when no adapter is installed', () => {
  const config = initialize({starter:'empty'}).config
  const rail = createArchetype(config, 'Rail')
  const source = addElement(config, rail, 'Thumb', ['background','border'], 'neutral/100') + '/background'
  const badge = createArchetype(config, 'Badge')
  const target = addElement(config, badge, 'Mark', ['foreground'], 'neutral/200') + '/foreground'
  config.themes.revision!.relative = {[target]:{light:{mode:'manual',ref:source},dark:{mode:'manual',ref:source}}}
  const link = tokenRegistry(config)
  const reachable = tokenClosure(link, {...options,layers:[]}, [target])
  expect(reachable.map(item=>item.metadata.id)).toContain(source)
  config.themes.revision!.relative![source] = {light:{mode:'manual',ref:target}}
  expect(()=>tokenRegistry(config)).toThrow(/cycl/i)
}, 30000)

it('ships the required composition aliases with the kit and preserves the existing connected output', () => {
  const config = initialize({}).config
  const kit = readRegistry(config)
  const core = tokenRegistry(config)
  const selection = {
    foundations:false, semantic:false, themes:false, components:true, overrides:true,
    recipes:false, selected:['Button'],
  }
  const original = webFiles(kit, options, selection)['components/button.css']
  expect(original).toContain('.alma-split-button__separator')
  const single = webFiles(kit, options, {...selection, splitButton:false})['components/button.css']
  expect(single).toContain('.alma-button')
  expect(single).not.toContain('split-button')
  const styles = componentTokenStyles(kit, core, options,
    '.example { background:var(--alma-color-composition-dialog-bg); gap:var(--alma-sizing-composition-dialog-gap) }')
  expect(styles).toContain('--alma-color-composition-dialog-bg: var(--alma-color-dialog-bg)')
  expect(styles).toContain('[data-theme="dark"]')
  expect(styles).toContain('[data-density="compact"]')
  expect(styles).not.toContain('--alma-color-dialog-bg:')
  expect(styles).not.toContain('popover')
  expect(() => componentTokenStyles(core, kit, options, single)).toThrow(/connected kit/)
}, 60000)
