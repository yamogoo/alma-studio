import {expect, it} from 'vitest'
import {
  applyConfiguration, buildTheme, initialize, platformEnabled, prepareRegistry, readRegistry,
  registryTypeScript, resolvePackage, reviewPlatformChange, tokenRegistry, webFiles,
  type ThemeBuilderConfig,
} from '../src'
import {generateDtcgSystemDocument} from '../src/editor/dtcgExport'
import {projectContext} from '../src/editor/projectInteraction'
import {generatePlatformContract, validateInteractionTarget} from '../src/editor/domain'

const path='component.default.archetypes.control.size.md.height'
const other='component.default.archetypes.control.size.lg.height'
const id=path.replaceAll('.','/')
const options={prefix:'alma'}
const reopen=(config:ThemeBuilderConfig)=>initialize({draft:{version:2,config:JSON.parse(JSON.stringify(config))}}).config
const configured=()=>applyConfiguration(initialize({}).config,{platform:{name:'desktop',
  geometry:{[path]:{reference:'sizing.7',density:{compact:'sizing.6'}},[other]:{reference:path}}}})

it('keeps new and missing Platform choices distinct and refuses implicit changes to a saved project',()=>{
  const existing=initialize({}).config
  expect(existing.platform.enabled).toBeUndefined()
  expect(platformEnabled(existing)).toBe(true)
  expect(initialize({platformEnabled:true}).config.platform.enabled).toBe(true)
  const blank=initialize({starter:'empty',platformEnabled:false}).config
  expect(platformEnabled(reopen(blank))).toBe(false)
  expect(()=>initialize({draft:{version:2,config:existing},platformEnabled:false})).toThrow(/review/i)
  expect(()=>projectContext(blank,'desktop')).toThrow(/target/i)
  expect(()=>applyConfiguration(blank,{platform:{name:'desktop'}})).toThrow(/review/i)
},30000)

it('builds standalone and connected tokens without reading dormant settings or synthesizing a target',()=>{
  const config=initialize({platformEnabled:false}).config
  for(const [object,keys] of [[config.platform,['target','carrier','context','interaction']],
    [config.axes!,['platform']],[config.axes!.selection,['platform']],[config.settings!,['interaction']]] as const) {
    for(const key of keys)Object.defineProperty(object,key,{get(){throw Error('Dormant read of '+key)}})
  }
  expect(generatePlatformContract(config)).toEqual([])
  expect(validateInteractionTarget(config,[])).toEqual([])
  const theme=buildTheme(config,'dark')
  expect(theme.generated.platform).toEqual([])
  expect(theme.issues.filter(i=>i.severity==='error')).toEqual([])
  const kit=readRegistry(config)
  expect(kit.interaction).toBeUndefined()
  expect(webFiles(kit,options)['components/button.css']).toContain('.alma-button')
  const core=tokenRegistry(config)
  expect(Object.keys(core.axes).sort()).toEqual(['appearance','density'])
  expect(core.tokens.some(t=>t.metadata.family==='platform')).toBe(false)
  const files=webFiles(core,options)
  expect(files['tokens.css']).not.toMatch(/platform-interaction|data-platform/)
  expect(files['themes.css']).not.toMatch(/platform-interaction|data-platform/)
  const prepared=prepareRegistry(core,options)
  expect(Object.keys(prepared.resolver.modifiers).sort()).toEqual(['appearance','density'])
  expect(()=>resolvePackage(prepared,{platform:'desktop'})).toThrow()
  expect(resolvePackage(prepared,{appearance:'dark',density:'compact'})).toHaveProperty('alma')
  expect(registryTypeScript(core,options)).not.toContain('platform.interaction')
},90000)

it('traces nested consumers, preserves all density aliases through reload and restores exact Web output',()=>{
  const config=configured()
  const original=JSON.stringify(config)
  const off=reviewPlatformChange(config,false,{consumers:[{id:'Checkout',bindings:{panel:{child:{height:other}}}}]})
  expect(off.conflicts).toEqual([])
  expect(JSON.stringify(config)).toBe(original)
  expect(off.appearances).toHaveLength(4)
  const rows=off.changes.filter(row=>row.path===path)
  expect(rows).toHaveLength(3)
  expect(rows.every(row=>row.next===row.value && row.source===row.proposed)).toBe(true)
  expect(rows.find(row=>row.density==='compact')?.source).toBe('sizing/6')
  expect(rows[0].consumers).toEqual(expect.arrayContaining(['recipe/Button','ProductDS/Checkout',other.replaceAll('.','/')]))
  const restored=reopen(off.candidate!)
  expect(restored.platform.enabled).toBe(false)
  const document=generateDtcgSystemDocument(restored)
  expect(document.modifiers).not.toHaveProperty('platform')
  const on=reviewPlatformChange(restored,true)
  expect(on.conflicts).toEqual([])
  expect(on.candidate?.platformRecovery).toBeUndefined()
  expect(webFiles(readRegistry(on.candidate!),options)).toEqual(webFiles(readRegistry(config),options))
},120000)

it('keeps the previous draft on invalid references, pins, lost density or conflicting standalone edits',()=>{
  const config=configured()
  const pinned=reviewPlatformChange(config,false,{consumers:[{id:'Cart',pinned:true,bindings:{}}]})
  expect(pinned.candidate).toBeUndefined()
  expect(pinned.conflicts.join()).toContain('Cart')
  const invalid=structuredClone(config)
  invalid.platform.context!.geometry![path].reference='spacing.2'
  expect(reviewPlatformChange(invalid,false).candidate).toBeUndefined()
  const lost=reviewPlatformChange(config,false,{decisions:{[path]:'materialize'}})
  expect(lost.candidate).toBeUndefined()
  expect(lost.conflicts.join()).toMatch(/density/)
  const off=reviewPlatformChange(config,false).candidate!
  const row=off.components.overrides.find(r=>r.id===id)!
  row.density!.compact='sizing/9'
  const original=JSON.stringify(off)
  const conflict=reviewPlatformChange(off,true)
  expect(conflict.candidate).toBeUndefined()
  expect(conflict.conflicts.join()).toContain(path)
  const keep=reviewPlatformChange(off,true,{decisions:{[path]:'keep'}})
  expect(keep.conflicts).toEqual([])
  expect(keep.candidate?.platform.context?.geometry?.[path]).toBeUndefined()
  expect(keep.changes.find(row=>row.path===path&&row.density==='compact')?.proposed).toBe('sizing/9')
  const relink=reviewPlatformChange(off,true,{decisions:{[path]:'relink'}})
  expect(relink.conflicts).toEqual([])
  expect(relink.changes.find(row=>row.path===path&&row.density==='compact')?.proposed).toBe('sizing/6')
  expect(JSON.stringify(off)).toBe(original)
},120000)

it('materializes a reviewed invariant value only when requested',()=>{
  const config=applyConfiguration(initialize({starter:'tokens'}).config,{platform:{name:'desktop',
    geometry:{[path]:{reference:'sizing.7'}}}})
  const off=reviewPlatformChange(config,false,{decisions:{[path]:'materialize'}})
  expect(off.conflicts).toEqual([])
  expect(off.changes.every(row=>row.kind==='materialize' && row.value===row.next)).toBe(true)
  expect(off.candidate!.components.overrides.find(row=>row.id===id)).toEqual({id,origin:'user',value:off.changes[0].value})
},60000)
