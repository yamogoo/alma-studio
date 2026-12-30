import {it,expect} from 'vitest'
import {appearanceSections,duplicateAppearance,initialize,addTheme,editThemeStructure,authoredTheme,unboundChannels,buildTheme,normalizeEditorConfig,readRegistry,exportTokenDocument,importTokenDocument} from '../src'
const base=initialize({}).config
it('keeps identical public keys independent and does not inherit values or activate drafts',()=>{
 const config=structuredClone(base)
 const axes=config.axes!
 const [a,d]=addTheme(config,'North',['light','dark'])
 const [b]=addTheme(config,'South',['light'])
 expect(()=>addTheme(config,'N_orTh',['light'])).toThrow()
 expect(axes.selection.appearance).toBe('light')
 for(const id of [a,b])editThemeStructure(config,id,{kind:'color',label:'Signal'})
 const path=unboundChannels(authoredTheme(axes,a)!,axes.appearance[a])[0]
 expect(unboundChannels(authoredTheme(axes,b)!,axes.appearance[b])).toEqual([path])
 expect(buildTheme(config,d).generated.theme.some(row=>row.id===path)).toBe(false)
 axes.appearance[a].colorOverrides[path]='neutral/100'
 axes.appearance[b].colorOverrides[path]='neutral/800'
 const restored=normalizeEditorConfig(structuredClone(config))
 expect(unboundChannels(authoredTheme(restored.axes!,d)!,restored.axes!.appearance[d])).toEqual([path])
 expect(()=>readRegistry(restored,'srgb',{appearanceIds:[a,d]})).toThrow(/Missing bindings/)
 const raw=exportTokenDocument(restored,{appearanceIds:[a,b]})
 const doc=JSON.parse(raw)
 for(const id of [a,b]){
  const value=doc.appearanceVariants[id].theme.find((t:{id:string})=>t.id===path).value
  expect(value.colorRef).toBe(axes.appearance[id].colorOverrides[path])
 }
 expect(importTokenDocument(raw).axes!.customThemes).toEqual(axes.customThemes)
 expect(readRegistry(restored,'srgb',{appearanceIds:[a,b]}).tokens.some(token=>token.metadata.id===path)).toBe(true)
 expect(buildTheme(restored,'light').generated.theme.some(row=>row.id===path)).toBe(false)
})
it('authors a local archetype with a variant in a disconnected project',()=>{
 const config=initialize({starter:'empty',platformEnabled:false}).config
 const [id]=addTheme(config,'Solo',['dark'])
 const owner=editThemeStructure(config,id,{kind:'archetype',label:'Rail'})
 editThemeStructure(config,id,{kind:'element',owner,label:'Track',channels:['background']})
 editThemeStructure(config,id,{kind:'variant',owner,label:'Quiet',axis:'intent'})
 const schema=authoredTheme(config.axes!,id)!
 const mode=config.axes!.appearance[id]
 const [path]=unboundChannels(schema,mode)
 expect(buildTheme(config,id).generated.theme).toHaveLength(0)
 mode.colorOverrides[path]='neutral/100'
 const doc=JSON.parse(exportTokenDocument(config,{appearanceIds:[id]}))
 const keys=doc.appearanceVariants[id].theme.map((t:{id:string})=>t.id)
 expect(keys).toContain(path)
 expect(keys.some((key:string)=>key.includes('quiet'))).toBe(true)
})
it('preserves all section subsets when duplicating and reopening a custom appearance',()=>{
 const config=structuredClone(base)
 const axes=config.axes!
 axes.appearance.dusk={id:'dusk',label:'Dusk',colorMode:'dark',colorOverrides:{}}
 const [id,sibling]=addTheme(config,'Travel',['dusk','light'])
 const mode=axes.appearance[id]
 const copies=[]
 for(let mask=0;mask<8;mask++){
  mode.sections=appearanceSections.filter((_,index)=>mask&(1<<index))
  const copy=duplicateAppearance(config,id)
  expect(axes.appearance[copy].sections).not.toBe(mode.sections)
  copies.push(copy)
 }
 const restored=normalizeEditorConfig(JSON.parse(JSON.stringify(config)))
 for(const [mask,copy] of copies.entries()){
  expect(restored.axes!.appearance[copy].sections).toEqual(appearanceSections.filter((_,index)=>mask&(1<<index)))
 }
 expect(restored.axes!.appearance[sibling].sections).toEqual([])
})
it('rejects mixed schemas without disturbing the current production selection',()=>{
 const config=structuredClone(base)
 const [one]=addTheme(config,'First',['light'])
 const [two]=addTheme(config,'Second',['light'])
 editThemeStructure(config,one,{kind:'color',label:'Signal'})
 const mode=config.axes!.appearance[one]
 mode.colorOverrides[unboundChannels(authoredTheme(config.axes!,one)!,mode)[0]]='neutral/100'
 expect(()=>exportTokenDocument(config,{appearanceIds:[one,two]})).toThrow(/parity/i)
 expect(config.axes!.selection.appearance).toBe('light')
})

it('resolves a local role into an element per appearance with no dependency on the Default entry',()=>{
 const config=initialize({starter:'empty',platformEnabled:false}).config
 const [light,dark]=addTheme(config,'Canvas',['light','dark'])
 const edit=(command:Parameters<typeof editThemeStructure>[2])=>editThemeStructure(config,light,command)
 edit({kind:'color',label:'Signal'})
 const owner=edit({kind:'archetype',label:'Rail'})
 edit({kind:'element',owner,label:'Track',channels:['background']})
 edit({kind:'variant',owner,label:'Quiet',axis:'intent'})
 const axes=config.axes!
 const [signal,track]=unboundChannels(authoredTheme(axes,light)!,axes.appearance[light])
 for(const [id,value] of [[light,'neutral/100'],[dark,'neutral/800']]){
  axes.appearance[id].colorOverrides={[signal]:value,[track]:signal}
  const generated=buildTheme(config,id).generated.canonicalTheme
  expect(generated.find(t=>t.id===signal)?.[axes.appearance[id].colorMode]).toBe(value)
  expect(generated.find(t=>t.id===track)?.[axes.appearance[id].colorMode]).toBe(signal)
 }
 const output=()=>JSON.stringify(readRegistry(config,'srgb',{appearanceIds:[light,dark]}).tokens)
 const before=output()
 axes.appearance[light].sections=['appearance']
 expect(output()).toBe(before)
 axes.appearance[light].sections=[]
 expect(output()).toBe(before)
 const restored=importTokenDocument(exportTokenDocument(config,{appearanceIds:[light,dark]}))
 expect(restored.axes!.appearance[dark].colorOverrides).toEqual(axes.appearance[dark].colorOverrides)
 expect(restored.axes!.appearance[light].sections).toEqual([])
})
