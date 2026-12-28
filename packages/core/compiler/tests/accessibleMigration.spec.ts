import {expect,it} from 'vitest'
import {initialize,previewAccessibleMigration,validateSystem} from '../src'

it('reviews Core 45 Outline provenance without changing pins or masking contrast failures',()=>{
  const source=initialize({revision:45}).config
  const inputs=source.themes.default!.bindings!.filter(t=>t.id.includes('/input/treatment/outline/')&&t.id.endsWith('/border'))
  expect(inputs.length).toBeGreaterThan(1)
  const manual=inputs.find(row=>row.id.endsWith('/default/border'))!
  manual.light='neutral/25'
  inputs.find(row=>row!==manual)!.darkOrigin='preset'
  const original=structuredClone(source)
  const plan=previewAccessibleMigration(source)
  expect(source).toEqual(original)
  expect(plan.conflicts).toEqual([])
  const config=plan.candidate!
  expect(config.themes.revision).toMatchObject({version:46,origin:'migration'})
  for(const row of inputs){
    const saved=config.themes.default!.bindings!.find(t=>t.id===row.id)
    expect(saved).toEqual({...row,lightOrigin:row.lightOrigin??'user',darkOrigin:row.darkOrigin??'user'})
  }
  expect(plan.preserved).toContain(manual.id+'.light')
  expect(config.themes.stateOverrides).toEqual(source.themes.stateOverrides)
  expect(config.components).toEqual(source.components)
  const restored=initialize({draft:{version:2,config}}).config
  expect(restored.themes.revision?.version).toBe(46)
  expect(restored.themes.revision?.unknownOutlineOrigins).toEqual(plan.preserved.map(key=>key.replaceAll('/','.')))
  expect(plan.preserved).toHaveLength(9)
  const report=validateSystem({config:restored,profile:'live',scope:'core',revision:'46',coreRevision:'46'})
  expect(report.matrix.some(row=>row.foreground===manual.id&&row.status==='fail')).toBe(true)
  expect(()=>previewAccessibleMigration(restored)).toThrow('Core 45')
},120000)
