import {expect,it} from 'vitest'
import {buildTheme,initialize} from '../src'
import {contrastRegistry,createContrastEvaluator} from '../src/editor/contrast'

const root='theme/default/archetypes/cardSurface/intent/'
const item='theme/default/archetypes/itemSurface/intent/item/treatment/solid/state/default/'
const panel=root+'panel/treatment/solid/state/default/'
it('checks Item text against the active Panel backdrop',()=>{
  const {config}=initialize({})
  config.colors.sources.find(s=>s.id==='action')!.hex='#426781'
  const {generated:g}=buildTheme(config,'light')
  const graph={theme:g.canonicalTheme,colors:[...g.colors,...g.colorRoles],foundations:g.foundations,opacity:config.opacity}
  const registry=contrastRegistry(graph.theme,undefined,config.themes.revision!.version)
  expect(registry.backdrops[item+'background']).toBe(panel+'background')
  const token=graph.theme.find(t=>t.id===item+'foreground')!
  expect(token.light).toBe('neutral/950')
  const check=()=>createContrastEvaluator(graph,registry)().find(r=>r.foreground===token.id&&r.mode==='light')!
  expect(check().ratio).toBeGreaterThanOrEqual(4.5)
  config.themes.revision!.relative={[token.id]:{light:{mode:'manual',ref:'neutral/900'}}}
  graph.theme=buildTheme(config,'light').generated.canonicalTheme
  expect(graph.theme.find(t=>t.id===token.id)?.light).toBe('neutral/900')
  expect(check().status).toBe('fail')
  delete config.themes.revision!.relative
  expect(buildTheme(config,'light').generated.canonicalTheme.find(t=>t.id===token.id)?.light).toBe('neutral/950')
},60000)
