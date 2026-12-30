import {expect,it,beforeAll} from 'vitest'
import {initialize,buildTheme,normalizeEditorConfig,validateThemeParity,type ThemeBuilderConfig} from '../src'
import {exportAppearances} from '../src/editor/tokenIo'
import {metaColors,metaColorPath,renameKeyColor,replaceKeyColor,saveKeyColors} from '../src/editor/metaColors'
import {scopeRegistry} from '../src/editor/scopeColors'
import {emptyScopes} from '../src/editor/themeScopes'
import {generateColorRoles} from '../src/editor/domain'

let base:ThemeBuilderConfig
beforeAll(()=>{base=initialize({}).config},90000)

it('reports missing, extra, duplicate, mistyped and mismatched collections against Light',()=>{
  const light=[{id:'meta.color.identity',type:'color'},{id:'control.radius',type:'borderRadius'}]
  const dark=[{...light[0],type:'string'},light[0],{id:'extra',type:'color'}]
  const issues=validateThemeParity(new Map([['dark',dark],['light',light]]))
  expect(issues).toHaveLength(5)
  expect(issues.every(i=>i.severity==='error')).toBe(true)
  expect(validateThemeParity(new Map([['dark',dark]]))[0].message).toMatch(/Light/)
  expect(validateThemeParity(new Map([['light',light],['dark',[...light].reverse()]]))).toEqual([])
})

it('reports orphan overrides in integrity validation and blocks even a Light-only export',()=>{
  const config=structuredClone(base)
  config.axes!.appearance.dark.colorOverrides[metaColorPath('gone')]='accent/500'
  expect(buildTheme(config,'light').issues.some(i=>i.id.startsWith('theme-contract-parity/'))).toBe(true)
  expect(()=>exportAppearances(config,{appearanceIds:['light']})).toThrow(/Theme Contract Parity/)
},90000)

it('propagates structural edits across all themes and preserves inherited tokens on local reset',()=>{
  const config=structuredClone(base)
  const parent={id:'custom',domain:'ui' as const,name:'Custom',extends:'dark',values:{brand:'accent/500'} as Record<string,string>}
  const child={...parent,id:'nested',name:'Nested',extends:'custom',values:{}}
  config.themes.default!.scopes={...emptyScopes(),definitions:[parent,child]}
  const roles=generateColorRoles(config.colors)
  saveKeyColors(config,[...metaColors(config),{name:'brand',light:'accent/500',dark:'accent/400'}])
  const overrides=config.axes!.appearance.dark.colorOverrides
  overrides[metaColorPath('brand')]='accent/500'
  const snapshot=structuredClone(config)
  expect(()=>saveKeyColors(config,metaColors(config).filter(row=>row.name!=='brand'))).toThrow(/replacement/)
  expect(()=>renameKeyColor(config,'brand','accent')).toThrow()
  expect(config).toEqual(snapshot)
  renameKeyColor(config,'brand','brand-new')
  expect(overrides[metaColorPath('brand-new')]).toBe('accent/500')
  const scoped=()=>scopeRegistry(config,roles).values(child)['brand-new']
  expect(scoped()).toMatchObject({from:'custom'})
  delete parent.values['brand-new']
  delete overrides[metaColorPath('brand-new')]
  expect(scoped()).toMatchObject({from:'dark',ref:'accent/400'})
  const current=normalizeEditorConfig(config)
  const {documents}=exportAppearances(current)
  for(const doc of documents.values()){
    expect(doc.theme.some(t=>t.id===metaColorPath('brand-new'))).toBe(true)
    expect(doc.theme.some(t=>t.id===metaColorPath('brand'))).toBe(false)
  }
  replaceKeyColor(current,'brand-new')
  for(const theme of scopeRegistry(current,roles).definitions.filter(t=>t.domain==='ui'))
    expect(scopeRegistry(current,roles).values(theme)).not.toHaveProperty('brand-new')
},90000)

it('rejects colliding replacements without touching existing overrides or mandatory Meta colors',()=>{
  const draft=structuredClone(base)
  saveKeyColors(draft,[...metaColors(draft),{name:'brand',light:'accent/500',dark:'accent/400'}])
  draft.themes.default!.scopes={...emptyScopes(),definitions:[
    {id:'custom',domain:'ui',name:'Custom',values:{brand:'accent/500',action:'action/400'}}
  ]}
  const before=structuredClone(draft)
  expect(()=>replaceKeyColor(draft,'brand','action')).toThrow(/Conflicting/)
  expect(draft).toEqual(before)
  expect(()=>renameKeyColor(draft,'accent','other')).toThrow(/Mandatory/)
  expect(draft).toEqual(before)
},90000)

it('keeps starter Meta colors independent of intents and restores authored inventories',()=>{
  const initial=initialize({}).config
  const colors=initial.themes.default!.meta!.color!
  expect(colors['action-contrast']).toMatchObject({light:'action/400',dark:'action/600',description:expect.stringContaining('tonal alternative')})
  expect(colors['action-inverse']).toMatchObject({light:'action/800',dark:'action/200'})
  const bases=structuredClone(initial.themes.surfaceBases)
  saveKeyColors(initial,[...metaColors(initial),{name:'brand',light:'accent/500',dark:'accent/400'}])
  expect(initial.themes.surfaceBases).toEqual(bases)
  replaceKeyColor(initial,'brand')
  expect(initial.themes.surfaceBases).toEqual(bases)
  initial.themes.default!.meta!.color!.action.description='Author copy'
  const restored=initialize({draft:{version:2,config:initial}}).config
  expect(restored.themes.default!.meta!.color!).not.toHaveProperty('brand')
  expect(restored.themes.default!.meta!.color!.action.description).toBe('Author copy')
},90000)
