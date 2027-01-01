import {it,expect} from 'vitest'
import {initialize} from '../src/editor/engine/project'
import {exportCoreTokens,stageCoreTokens} from '../src/tokens'
import {remapDocumentVariables,type DocumentVariables} from '../src/documentVariables'
import {tokenRegistry,prepareRegistry,resolvePackage} from '../src/tokens'

function variables():DocumentVariables{
  return {
    collections:[{id:'collection-a',name:'Custom',defaultModeId:'local-day',modes:[
      {modeId:'local-day',name:'Day'},{modeId:'local-night',name:'Night'},
    ]}],
    variables:[
      {id:'private-source',name:'foo/radius',collectionId:'collection-a',resolvedType:'FLOAT',
        valuesByMode:{'local-day':8,'local-night':12},ownership:'user-owned',description:'Original radius'},
      {id:'private-alias',name:'foo/alias',collectionId:'collection-a',resolvedType:'FLOAT',
        valuesByMode:{'local-day':{type:'VARIABLE_ALIAS',id:'private-source'},'local-night':4}},
    ],
  }
}

it('keeps canonical paths and remaps all local variable, collection and mode references',()=>{
  let id=0
  const source=variables()
  const fresh=()=>String(++id)
  const mapped=remapDocumentVariables(source,fresh)
  const [radius,alias]=mapped.variables
  const [collection]=mapped.collections
  expect(alias.valuesByMode[collection.defaultModeId]).toEqual({type:'VARIABLE_ALIAS',id:radius.id})
  expect(alias.collectionId).toBe(collection.id)
  expect(radius.name).toBe('foo/radius')
  expect(radius.description).toBe('Original radius')
  expect(source).toEqual(variables())
  expect(()=>remapDocumentVariables(source,()=>''+1)).toThrow(/Duplicate destination/)
  source.variables[1].valuesByMode['local-day']={a:[{type:'VARIABLE_ALIAS',id:'lost'}]}
  expect(()=>remapDocumentVariables(source,fresh)).toThrow(/lost/)
  const duplicate=variables()
  duplicate.variables[1].name=duplicate.variables[0].name
  expect(()=>remapDocumentVariables(duplicate,fresh)).toThrow(/Duplicate variable path/)
  source.variables.push(source.variables[0])
  expect(()=>remapDocumentVariables(source,fresh)).toThrow(/duplicate variable/)
})

it('round trips a typed token system without carrying the consumer, history or project settings',()=>{
  const source=initialize({}).config
  const target={platformEnabled:true}
  source.documentVariables=variables()
  source.products.push({id:'secret-product',slug:'secret-product',name:'Private Product',tokens:[]})
  source.components.recipeOverrides={version:1,appearances:{light:{'private-widget':[]}}}
  const before=JSON.stringify([source,target])
  const raw=exportCoreTokens(source)
  expect(raw).not.toMatch(/secret-product|private-widget|private-source|local-day|collection-a|"recipeOverrides"|"consumerScope"|"products"|"settings"|"uiKit"|"assetFiles"|"libraryId"/)
  expect(raw).not.toMatch(/theme[./]default[./](control|composed)[./]|"convertedSlots"|"componentOverrides"/)
  const result=stageCoreTokens(raw,target)
  if('starter' in result.config)throw Error('Expected Classic')
  expect(result.count).toBeGreaterThan(2000)
  expect(result.config.components.enabled).toEqual([])
  expect(result.config.components.consumerScope).toBe('disconnected')
  expect(result.config.platform.enabled).toBe(true)
  const transferred=result.config.documentVariables!
  const [radius,alias]=transferred.variables
  expect(alias.valuesByMode[transferred.collections[0].defaultModeId]).toEqual({type:'VARIABLE_ALIAS',id:radius.id})
  const resolved=(c:typeof source)=>resolvePackage(prepareRegistry(tokenRegistry(c),{prefix:'transfer'}))
  expect(resolved(result.config)).toEqual(resolved(source))
  expect(JSON.stringify([source,target])).toBe(before)
  const file=JSON.parse(raw)
  expect(()=>stageCoreTokens(raw,{...source,platformEnabled:true})).toThrow(/empty/)
  expect(()=>stageCoreTokens(JSON.stringify({...file,history:{}}),target)).toThrow(/Unexpected/)
  file.definitions.themes.extended.$extensions={libraryId:'shadcn'}
  expect(()=>stageCoreTokens(JSON.stringify(file),target)).toThrow(/extension/)
  delete file.definitions.themes.extended.$extensions
  file.definitions.foundations.customPayload={other:'unexpected'}
  expect(()=>stageCoreTokens(JSON.stringify(file),target)).toThrow(/foundations.customPayload/)
  delete file.definitions.foundations.customPayload
  file.definitions.themes.sources.push(file.definitions.themes.sources[0])
  expect(()=>stageCoreTokens(JSON.stringify(file),target)).toThrow(/Duplicate channel source/)
  file.definitions.themes.sources.pop()
  file.tokens.pop()
  expect(()=>stageCoreTokens(JSON.stringify(file),target)).toThrow(/change/)
  expect(JSON.stringify([source,target])).toBe(before)
},120000)

it('rejects external dependencies before download and accepts a blank standalone system',()=>{
  const source=initialize({starter:'empty',platformEnabled:false}).config
  const raw=exportCoreTokens(source)
  const {config}=stageCoreTokens(raw,{platformEnabled:false})
  if('starter' in config)throw Error('Expected Classic')
  expect(config.platform.enabled).toBe(false)
  expect(config.themes.aliases).toEqual([])
  source.documentVariables=variables()
  source.documentVariables.variables[0].valuesByMode['local-day']='assets://private'
  expect(()=>exportCoreTokens(source)).toThrow(/external resource.*local-day|external resource.*mode-/)
},90000)
