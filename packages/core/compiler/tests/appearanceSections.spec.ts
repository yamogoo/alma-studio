import {it,expect} from 'vitest'
import {initialize,reviewSections,applySections,assignedThemeModules,assignModule,effectiveModules,appearanceScopes,normalizeEditorConfig,readRegistry,appearanceSections} from '../src'
import {emptyScopes} from '../src/editor/themeScopes'

const base=initialize({}).config
it('adds and removes every section subset without seeding inherited content or changing a sibling',()=>{
 for(let mask=1;mask<8;mask++){
  const config=structuredClone(base)
  const {light,dark}=config.axes!.appearance
  light.sections=[]
  const scopes=emptyScopes()
  scopes.definitions.push({id:'ocean',domain:'ui',name:'Ocean',values:{}})
  ;(config.themes.default??={}).scopes=scopes
  const add=appearanceSections.filter((_,index)=>mask&(1<<index))
  const before=JSON.stringify(config)
  const plan=reviewSections(config,'light',{add})
  expect(JSON.stringify(config)).toBe(before)
  applySections(config,plan)
  const reopened=normalizeEditorConfig(JSON.parse(JSON.stringify(config)))
  expect(reopened.axes!.appearance.light.sections).toEqual(add)
  expect(effectiveModules(reopened,'light').code.enabled).toBe(false)
  expect(assignedThemeModules(reopened,'light')).toEqual([])
  expect(appearanceScopes(reopened,'light').definitions).toEqual([])
  expect(appearanceScopes(reopened,'dark').definitions[0].name).toBe('Ocean')
  for(const remove of add)applySections(reopened,reviewSections(reopened,'light',{remove}))
  expect(reopened.axes!.appearance.light.sections).toEqual([])
  expect(reopened.axes!.appearance.light.localSections).toBeUndefined()
  expect(dark).toEqual(base.axes!.appearance.dark)
 }
})
it('refuses disabled assignments and stale removal even with no visible module rows',()=>{
 const config=structuredClone(base)
 config.axes!.appearance.dark.sections=[]
 applySections(config,reviewSections(config,'dark',{add:['modules']}))
 const plan=reviewSections(config,'dark',{remove:'modules'})
 assignModule(config,'dark','code',{enabled:false,overrides:{'code/syntax/keyword':'neutral/500'}})
 const before=JSON.stringify(config)
 expect(()=>applySections(config,plan)).toThrow('changed')
 const review=reviewSections(config,'dark',{remove:'modules'})
 expect(review.entries[0].detail).toContain('Disabled')
 expect(()=>applySections(config,review)).toThrow('Remove assignments')
 expect(JSON.stringify(config)).toBe(before)
})
it('does not alter resolved tokens when removing or restoring Default',()=>{
 const config=structuredClone(base)
 const tokens=()=>JSON.stringify(readRegistry(config,'oklch',{appearanceIds:['light']}).tokens)
 const before=tokens()
 applySections(config,reviewSections(config,'light',{remove:'appearance'}))
 expect(tokens()===before).toBe(true)
 applySections(config,reviewSections(config,'light',{add:['appearance']}))
 expect(tokens()===before).toBe(true)
},60000)

it('retains explicit absence and disabled settings through editable export and import',async()=>{
 const {exportTokenDocument,importTokenDocument}=await import('../src/editor/tokenIo')
 const config=structuredClone(base)
 const {light,dark}=config.axes!.appearance
 light.sections=[]
 dark.sections=[]
 applySections(config,reviewSections(config,'dark',{add:['modules']}))
 assignModule(config,'dark','code',{enabled:false,overrides:{'code/syntax/keyword':'neutral/500'}})
 const restored=importTokenDocument(exportTokenDocument(config))
 expect(restored.axes!.appearance.light.sections).toEqual([])
 expect(restored.axes!.appearance.dark.sections).toEqual(['modules'])
 expect(restored.axes!.appearance.dark.modules).toEqual(dark.modules)
 expect(restored.axes!.appearance.dark.localSections).toEqual(['modules'])
 expect(restored.axes!.appearance['alma-frost-light'].sections).toBeUndefined()
},90000)
