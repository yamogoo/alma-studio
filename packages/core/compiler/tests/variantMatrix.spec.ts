import {it,expect} from 'vitest'
import {initialize,prepareRegistry,readRegistry} from '../src'
import {addElement,createArchetype} from '../src/editor/themeDefinitions'
import {enableAxis,attachOption,moveOption,renameAxis,renameOption,contextPath,contextOf,ownerMatrix,geometryPath,geometryRoot,initialContext} from '../src/editor/themeFacets'
import {writeGeometryReference,resetGeometryReference} from '../src/editor/geometryAuthoring'
import {setVariantValue,updateVisualPolicy,visualId} from '../src/editor/visualStates'

it('projects sparse coordinates without aliasing names or changing sibling and state addresses',()=>{
 const {config}=initialize({revision:53})
 const rail=createArchetype(config,'Rail')
 const thumb=addElement(config,rail,'Thumb',['background','border'],'neutral/100')
 const track=addElement(config,rail,'Track',['background'],'neutral/200')
 enableAxis(config,rail,'intent')
 const vivid=attachOption(config,rail,'intent','Vivid','')
 enableAxis(config,thumb,'variant-prominence','Prominence')
 const high=attachOption(config,track,'variant-prominence','Высокий',vivid,'high')
 enableAxis(config,rail,'variant-accent','Акцент')
 const warm=attachOption(config,rail,'variant-accent','Warm',high)
 renameAxis(config,rail,'variant-accent','Температура')
 renameOption(config,rail,'variant-accent','warm','Тёплый')
 moveOption(config,rail,'variant-accent','warm',-1)
 const matrix=ownerMatrix(config,thumb)!
 expect(Object.keys(matrix.pairs)).toEqual(['',vivid,high,warm])
 expect(initialContext(matrix)).toBe('')
 expect(warm).toBe('intent/vivid/variant-accent/warm/variant-prominence/high')
 const before=JSON.stringify(config)
 for(const name of ['  ','тЕмпе ратура','ＡＣＣＥＮＴ','State','PLATFORM','Intent']){
   expect(()=>enableAxis(config,rail,'variant-new',name)).toThrow()
 }
 expect(JSON.stringify(config)).toBe(before)
 const base=contextPath(thumb+'/border',warm)
 const hover=visualId(base,'hover')
 expect(contextOf(matrix,hover)).toBe(warm)
 updateVisualPolicy(config,thumb,p=>{p.enabled=true;p.active=['hover'];p.rows={[thumb+'/'+warm]:{hover:{independent:true,targets:[base]}}}})
 setVariantValue(config,hover,'dark',track+'/background')
 const restored=initialize({draft:{version:2,config:JSON.parse(JSON.stringify(config))}}).config
 const registry=readRegistry(restored)
 expect(ownerMatrix(restored,track)).toEqual(matrix)
 expect(registry.diagnostics.filter(d=>d.severity==='error')).toEqual([])
 prepareRegistry(registry,{prefix:'alma'})
 expect(registry.tokens.map(t=>t.metadata.id)).toEqual(expect.arrayContaining([base,hover,contextPath(track+'/background',warm)]))
},90000)

it('keeps Gap variants separate from numeric Gap, with independent density overrides and reset',()=>{
 const {config}=initialize({revision:53})
 const owner=geometryRoot+'view'
 const base=owner+'/gap/size/md'
 enableAxis(config,owner,'variant-gap','Gap')
 const spacious=attachOption(config,owner,'variant-gap','Spacious','')
 const id=geometryPath(owner,base,spacious)
 writeGeometryReference(config,{id},'compact','spacing/4')
 writeGeometryReference(config,{id},'comfortable','spacing/8')
 resetGeometryReference(config,id,'compact',base)
 expect(config.components.overrides.find(row=>row.id===id)?.density).toEqual({comfortable:'spacing/8'})
 const restored=initialize({draft:{version:2,config:JSON.parse(JSON.stringify(config))}}).config
 expect(ownerMatrix(restored,owner)).toEqual(ownerMatrix(config,owner))
 const registry=readRegistry(restored)
 expect(registry.diagnostics.filter(d=>d.severity==='error')).toEqual([])
 expect(registry.tokens.map(t=>t.metadata.id)).toEqual(expect.arrayContaining([id,base]))
 prepareRegistry(registry,{prefix:'alma'})
},90000)

import {copyCoordinateSettings} from '../src/editor/themeReuse'
it('preserves independent state edits and stable names when duplicating a coordinate',()=>{
 const {config}=initialize({revision:53})
 const rail=createArchetype(config,'Variant rail')
 const thumb=addElement(config,rail,'Thumb',['background'],'neutral/100')
 const base=thumb+'/background'
 enableAxis(config,rail,'variant-accent','Акцент')
 const warm=attachOption(config,rail,'variant-accent','Warm','')
 const original=contextPath(base,warm)
 expect(original).toBe(thumb+'/'+warm+'/background')
 expect(contextOf(ownerMatrix(config,rail),original)).toBe(warm)
 updateVisualPolicy(config,thumb,p=>{p.enabled=true;p.active=['hover'];p.rows={[thumb+'/'+warm]:{hover:{independent:true,targets:[original]}}}})
 setVariantValue(config,visualId(original,'hover'),'dark','neutral/900')
 const target=attachOption(config,rail,'variant-accent','Copy',warm)
 copyCoordinateSettings(config,rail,warm,target)
 const copy=contextPath(base,target)
 const row=config.themes.extended.facets![rail].states!.rows![thumb+'/'+target].hover!
 expect(row.targets).toEqual([copy])
 expect(row.values![copy].dark).toBe('neutral/900')
 setVariantValue(config,visualId(original,'hover'),'dark','neutral/700')
 expect(row.values![copy].dark).toBe('neutral/900')
})
