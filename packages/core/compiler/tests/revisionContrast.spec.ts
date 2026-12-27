import {expect,it} from 'vitest'
import {buildTheme,initialize,validateSystem,type ThemeBuilderConfig} from '../src'

function audit(config:ThemeBuilderConfig) {
  const revision=String(config.themes.revision?.version??44)
  return validateSystem({config,profile:'live',scope:'core',revision,coreRevision:revision})
}

const input='theme/default/control/input/treatment/outline/container/state/default/border'
const focus='theme/default/archetypes/accessibility/focusRing/border'

it('retains every historical pair and resolves the active borders in all four appearances',()=>{
  const legacy=audit(initialize({}).config)
  expect(legacy.matrix.filter(r=>r.status==='fail').map(r=>r.foreground)).toEqual(Array(6).fill(focus))
  const pinned=initialize({revision:45}).config
  const old=audit(initialize({revision:46,draft:{version:2,config:pinned}}).config)
  expect(old.counts).toMatchObject({fail:50,unchecked:0,exempt:448})
  const config=initialize({revision:46}).config
  const restored=initialize({draft:{version:2,config}}).config
  expect(restored.themes.revision?.version).toBe(46)
  const current=audit(restored)
  const key=(row:typeof current.matrix[number])=>[row.scopeId,row.appearance,row.mode,row.id,row.minimum,row.inactive].join('|')
  expect(current.matrix.map(key).sort()).toEqual(old.matrix.map(key).sort())
  expect(current.counts).toMatchObject({pass:2432,fail:0,unchecked:0,exempt:448})
  const corrections=new Map(current.matrix.map(r=>[key(r),r]))
  for(const row of old.matrix.filter(r=>r.status==='fail')){
    const next=corrections.get(key(row))!
    expect(next.status).toBe('pass')
    expect(next.ratio).toBeGreaterThanOrEqual(3)
  }
},120000)

it('keeps authored low-contrast bindings visible to the validator and derives emphasis from the final border',()=>{
  const config=initialize({revision:46}).config
  const seed=config.themes.default!.bindings!.find(t=>t.id===input)!
  const rows=buildTheme(config,'light').generated.canonicalTheme
  const get=(id:string)=>rows.find(t=>(t.exportId??t.id)===id)!
  expect(get(input).light).toMatch(/^neutral\//)
  expect(get(input).lightOpacityRef).toBe(seed.lightOpacityRef)
  expect(get(input+'Medium').light).toBe(get(input).light)
  expect(get(focus).light).toMatch(/^accent\//)
  expect(get(focus).lightA11yAdjusted).toBe(true)
  config.themes.componentOverrides=[...config.themes.componentOverrides??[],{...seed,lightOrigin:'user',light:'neutral/25'}]
  const failures=audit(config).matrix.filter(r=>r.status==='fail'&&r.foreground===input)
  expect(failures.map(r=>r.appearance).sort()).toEqual(['alma-frost-light','light'])
},60000)
