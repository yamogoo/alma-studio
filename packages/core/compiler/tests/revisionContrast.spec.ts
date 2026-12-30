import {expect,it} from 'vitest'
import {resetAppearanceReference,writeAppearanceReference} from '../src/editor/tokenAuthoringMutations'
import {buildTheme,initialize,latestCoreRevision,validateSystem,type ThemeBuilderConfig} from '../src'

function audit(config:ThemeBuilderConfig) {
  const revision=String(config.themes.revision?.version??44)
  return validateSystem({config,profile:'live',scope:'core',revision,coreRevision:revision})
}

const input='theme/default/archetypes/inputSurface/intent/neutral/treatment/outline/state/default/border'
const focus='theme/default/archetypes/accessibility/focusRing/border'

it('preserves contrast pairs after reopen and checks focus and field borders in each appearance',()=>{
  const config=initialize({}).config
  const original=audit(config)
  const restored=initialize({draft:{version:2,config:structuredClone(config)}}).config
  expect(restored.themes.revision?.version).toBe(latestCoreRevision)
  const current=audit(restored)
  expect(current.matrix).toEqual(original.matrix)
  expect(current.counts).toMatchObject({fail:0,unchecked:0})
  for(const id of [input,focus]){
    const rows=current.matrix.filter(row=>row.foreground===id)
    expect(new Set(rows.map(row=>row.appearance))).toEqual(new Set(Object.keys(config.axes!.appearance)))
    for(const row of rows){
      expect(row.status).toBe('pass')
      expect(row.ratio).toBeGreaterThanOrEqual(3)
    }
  }
},120000)

it('reports an authored low contrast field border without overwriting its sibling channel',()=>{
  const config=initialize({}).config
  const rows=buildTheme(config,'light').generated.canonicalTheme
  const get=(id:string)=>rows.find(t=>(t.exportId??t.id)===id)!
  expect(get(input).light).toMatch(/^neutral\//)
  const contrast=get(input+'Contrast').light
  writeAppearanceReference(config,get(input),'light','neutral/25')
  const reopened=initialize({draft:{version:2,config:structuredClone(config)}}).config
  const failures=audit(reopened).matrix.filter(r=>r.status==='fail'&&r.foreground===input)
  expect(new Set(failures.map(r=>r.appearance))).toEqual(new Set(['alma-frost-light','light']))
  const after=buildTheme(reopened,'light').generated.canonicalTheme
  expect(after.find(t=>t.id===input)).toMatchObject({
    lightOpacityRef:get(input).lightOpacityRef,dark:get(input).dark,
  })
  expect(after.find(t=>t.id===input)?.light).toBe('neutral/25')
  expect(after.find(t=>t.id===input+'Contrast')?.light).toBe(contrast)
  resetAppearanceReference(reopened,input,'light')
  expect(buildTheme(reopened,'light').generated.canonicalTheme.find(t=>t.id===input)).toEqual(get(input))
},60000)
