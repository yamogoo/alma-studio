import {buildTheme} from '../src'
import {appearancePath} from '../src/editor/tokenArchitecture'
import {writeAppearanceReference,resetAppearanceReference,appearanceIsOverridden} from '../src/editor/tokenAuthoringMutations'
import {createArchetype,addElement} from '../src/editor/themeDefinitions'
import {enableAxis,attachOption} from '../src/editor/themeFacets'
import {exportAppearances} from '../src/editor/tokenIo'
import {registryTypeScript} from '../src/editor/dtcg/typescript'
import {expect,it} from 'vitest'
import {initialize,assignModule,moduleOverrides,effectiveModules,appearanceScopes,appearanceConfig,normalizeEditorConfig,readRegistry} from '../src'
import {scopeRegistry} from '../src/editor/scopeColors'
import {generateColors,generateColorRoles} from '../src/editor/domain'
import {emptyScopes} from '../src/editor/themeScopes'
import {prepareRegistry,resolvePackage} from '../src/editor/dtcg/package'
import {renderTokens} from '../src/editor/dtcg/css'
import {flatten} from '../src/editor/dtcg/graph'

const {config}=initialize({})
const keyword='code/syntax/keyword'
it('preserves independent section subsets and never assigns content while reading',()=>{
 const draft=structuredClone(config)
 for(let mask=0;mask<8;mask++){
  const mode=draft.axes!.appearance.light
  mode.sections=[...mask&1?['appearance' as const]:[],...mask&2?['modules' as const]:[],...mask&4?['extensions' as const]:[]]
  const before=JSON.stringify(draft)
  expect(effectiveModules(draft,'light').code.enabled).toBe(Boolean(mask&2))
  expect(effectiveModules(draft,'dark').code.enabled).toBe(true)
  expect(appearanceScopes(draft,'light').definitions).toEqual([])
  expect(JSON.stringify(draft)).toBe(before)
  const reopened=normalizeEditorConfig(JSON.parse(before))
  expect(reopened.axes!.appearance.light.sections).toEqual(mode.sections)
  expect(reopened.axes!.appearance.dark.sections).toBeUndefined()
 }
})
it('keeps local settings dormant and out of a disabled default and nested contexts',()=>{
 const draft=structuredClone(config)
 const edit=moduleOverrides(draft,'code',undefined,'dark')
 edit.write(keyword,'dark','neutral/500')
 expect(()=>edit.write(keyword,'light','neutral/300')).toThrow()
 assignModule(draft,'dark','code',{enabled:false})
 expect(effectiveModules(draft,'dark').code.enabled).toBe(false)
 assignModule(draft,'dark','code',{enabled:true})
 expect(effectiveModules(draft,'dark').code.overrides?.[keyword]?.dark).toBe('neutral/500')
 assignModule(draft,'light','code',{enabled:false})
 const registry=readRegistry(draft)
 const token=registry.tokens.find(t=>t.metadata.id==='theme/modules/'+keyword)!
 expect(token.appearanceOnly).toBe(true)
 expect(token.variants!.appearance).not.toHaveProperty('light')
 const pkg=prepareRegistry(registry,{prefix:'alma'})
 const name=pkg.names.byId.get(token.metadata.id)!
 expect(flatten(resolvePackage(pkg,{appearance:'light'})).has(name)).toBe(false)
 expect(flatten(resolvePackage(pkg,{appearance:'dark'})).has(name)).toBe(true)
 const css=renderTokens(registry,{prefix:'alma'})
 const variable=css.names.get(token.metadata.id)!
 expect(css.conditions.get('[data-theme="light"]')?.get(variable)).toBe('initial')
 expect(css.conditions.get('[data-theme="dark"]')?.get(variable)).toBeTruthy()
 expect(css.conditions.get('[data-theme="dark"]')?.get(variable)).not.toBe('initial')
 const typed=registryTypeScript(registry,{prefix:'alma'})
 expect(typed.split('export const tokenValues = ')[1].split(' as const;')[0]).not.toContain(name)
 const subset=readRegistry(draft,'oklch',{appearanceIds:['light']})
 expect(subset.tokens.some(row=>row.metadata.id===token.metadata.id)).toBe(false)
 edit.reset(keyword)
 expect(edit.count()).toBe(0)
 expect(draft.themes.modules).toEqual(config.themes.modules)
},60000)
it('projects local extensions and validates dependencies without losing sibling data',()=>{
 const draft=structuredClone(config)
 const scopes=emptyScopes()
 ;(draft.themes.default??={}).scopes=scopes
 const local={id:'sea',domain:'syntax' as const,appearanceId:'dark',name:'Sea',extends:'night',values:{[keyword]:'danger/500'}}
 scopes.definitions.push(local)
 expect(appearanceScopes(draft,'light').definitions).toEqual([])
 expect(()=>assignModule(draft,'dark','code',null)).toThrow('Sea')
 assignModule(draft,'light','code',null)
 const palette=generateColors(draft.colors)
 const resolve=()=>scopeRegistry(appearanceConfig(draft,'dark'),[...palette,...generateColorRoles(draft.colors,palette)])
 expect(resolve().values(local)[keyword].ref).toBe('danger/500')
 moduleOverrides(draft,'code',undefined,'dark').write(keyword,'dark','neutral/500')
 moduleOverrides(draft,'code','sea','dark').reset(keyword)
 expect(resolve().values(local)[keyword]).toEqual({from:'night',ref:'neutral/500'})
 local.extends='sea'
 expect(resolve).toThrow('Cyclic')
})

it('keeps element and facet identities shared across unequal layouts through save and reopen',()=>{
 const draft=structuredClone(config)
 const rail=createArchetype(draft,'Rail')
 const thumb=addElement(draft,rail,'Thumb',['background','border'],'neutral/100')
 const track=addElement(draft,rail,'Track',['background'],'neutral/200')
 enableAxis(draft,rail,'intent')
 enableAxis(draft,rail,'treatment')
 const vivid=attachOption(draft,rail,'intent','Vivid','')
 attachOption(draft,rail,'treatment','Tinted',vivid)
 const path=thumb+'/background'
 const {light,dark}=draft.axes!.appearance
 light.sections=[]
 dark.sections=['extensions']
 light.colorOverrides[path]='neutral/300'
 dark.colorOverrides[path]='neutral/800'
 const reopened=normalizeEditorConfig(JSON.parse(JSON.stringify(draft)))
 const {documents}=exportAppearances(reopened,{appearanceIds:['light','dark']})
 const rows=(key:string)=>documents.get(key)!.theme.filter(row=>row.id.startsWith(thumb)||row.id.startsWith(track))
 const ids=(key:string)=>rows(key).map(row=>row.id).sort()
 expect(ids('light')).toEqual(ids('dark'))
 expect(ids('dark')).toEqual(expect.arrayContaining([thumb+'/border',track+'/background',expect.stringContaining('vivid'),expect.stringContaining('tinted')]))
 expect(rows('dark').find(row=>row.id===path)?.dark.colorRef).toBe('neutral/800')
 expect(rows('light').find(row=>row.id===path)?.light.colorRef).toBe('neutral/300')
 expect(reopened.axes!.appearance.light.sections).toEqual([])
},60000)

it('rejects invalid layout and ownership metadata on reopen',()=>{
 const draft=structuredClone(config)
 draft.axes!.appearance.light.sections=['modules','modules']
 expect(()=>normalizeEditorConfig(draft)).toThrow('Invalid appearance sections')
 draft.axes!.appearance.light.sections=['extensions']
 const scopes=emptyScopes()
 ;(draft.themes.default??={}).scopes=scopes
 scopes.definitions.push({id:'local',name:'Local',domain:'ui',appearanceId:'dark',values:{}},
  {id:'child',name:'Child',domain:'ui',appearanceId:'light',extends:'local',values:{}})
 expect(()=>normalizeEditorConfig(draft)).toThrow('Incompatible extension source')
})

it('isolates a local channel binding from a sibling with the same color mode',()=>{
 const draft=structuredClone(config)
 const owner=createArchetype(draft,'Dock')
 const target=addElement(draft,owner,'Badge',['foreground'],'neutral/100')+'/foreground'
 const id='alma-frost-light'
 const initial=buildTheme(draft,id).generated.canonicalTheme.find(row=>appearancePath(row)===target)!
 writeAppearanceReference(draft,initial,'light','neutral/700',id)
 draft.axes!.appearance[id].opacityOverrides={[target]:'alpha/48'}
 const reopened=normalizeEditorConfig(JSON.parse(JSON.stringify(draft)))
 expect(appearanceIsOverridden(reopened,target,'light',id)).toBe(true)
 const docs=exportAppearances(reopened,{appearanceIds:[id,'light']}).documents
 const color=(key:string)=>docs.get(key)!.theme.find(row=>row.id===target)!.light
 expect(color('light').colorRef).toBe('neutral/100')
 expect(color(id).colorRef).toBe('neutral/700')
 expect(color(id).opacityRef).toBeTruthy()
 const current=buildTheme(reopened,id).generated.canonicalTheme.find(row=>appearancePath(row)===target)!
 expect(current.light).toBe('neutral/700')
 resetAppearanceReference(reopened,target,'light',true,id)
 expect(appearanceIsOverridden(reopened,target,'light',id)).toBe(false)
 expect(buildTheme(reopened,id).generated.canonicalTheme.find(row=>appearancePath(row)===target)!.light).toBe(initial.light)
},90000)
