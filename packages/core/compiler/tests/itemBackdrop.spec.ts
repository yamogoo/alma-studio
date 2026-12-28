import {expect,it} from 'vitest'
import {buildTheme,initialize} from '../src'
import {contrastRegistry,createContrastEvaluator} from '../src/editor/contrast'

const root='theme/default/archetypes/cardSurface/intent/'
const item=root+'item/treatment/solid/state/default/'
const panel=root+'panel/treatment/solid/state/default/'
for(const revision of [47,48] as const)it('checks Item text on Panel on Core '+revision,()=>{
  const {config}=initialize({revision})
  config.colors.sources.find(s=>s.id==='action')!.hex='#426781'
  const {generated:g}=buildTheme(config,'light')
  const graph={theme:g.canonicalTheme,colors:[...g.colors,...g.colorRoles],foundations:g.foundations,opacity:config.opacity}
  const registry=contrastRegistry(graph.theme)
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
