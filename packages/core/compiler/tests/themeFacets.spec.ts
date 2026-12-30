import {it,expect} from 'vitest'
import {generateTokenDocument,initialize,prepareRegistry,readRegistry} from '../src'
import {tokenClosure} from '../src/editor/dtcg/tokenClosure'
import {addElement,createArchetype,addColorChannel} from '../src/editor/themeDefinitions'
import {setVariantValue,updateVisualPolicy,visualId,facetSchema} from '../src/editor/visualStates'
import {enableAxis,attachOption,attachPair,contextPath,facetCoordinates,renameOption} from '../src/editor/themeFacets'

it('projects only reviewed pairs across old and new elements without changing the preset default',()=>{
 const {config}=initialize({revision:53})
 const rail=createArchetype(config,'Rail')
 const thumb=addElement(config,rail,'Thumb',['background','border'],'neutral/100')
 const track=addElement(config,rail,'Track',['background'],'neutral/200')
 updateVisualPolicy(config,thumb,p=>{p.enabled=true;p.active=['hover','pressed']})
 enableAxis(config,rail,'intent')
 enableAxis(config,rail,'treatment')
 const vivid=attachOption(config,rail,'intent','Vivid','')
 const tint=attachOption(config,rail,'treatment','Tinted',vivid)
 expect(facetCoordinates(config,thumb)).toHaveLength(9)
 expect(()=>attachOption(config,rail,'intent','Vivid',tint)).toThrow(/duplicate/i)
 attachPair(config,rail,'default','tinted',tint)
 const extra=addElement(config,rail,'Action',['background'],'neutral/300')
 for(const id of [track,thumb,extra])expect(facetCoordinates(config,id)).toHaveLength(12)
 const caution=attachOption(config,rail,'intent','Caution',tint)
 attachPair(config,rail,'caution','default',vivid)
 renameOption(config,rail,'intent','caution','Alert')
 for(const id of [track,thumb,extra]){
   expect(facetCoordinates(config,id)).toHaveLength(18)
   expect(facetCoordinates(config,id)).toEqual(facetCoordinates(config,rail))
 }
 const marker=addColorChannel(config,thumb,'Marker','neutral/100')
 const part=thumb+'/'+caution
 const base=contextPath(thumb+'/border',caution)
 const hover=visualId(base,'hover')
 updateVisualPolicy(config,thumb,p=>{p.rows={[part]:{hover:{independent:true,targets:[base]}}}})
 setVariantValue(config,hover,'light',track+'/background')
 const restored=initialize({draft:{version:2,config:JSON.parse(JSON.stringify(config))}}).config
 const registry=readRegistry(restored)
 expect(registry.diagnostics.filter(d=>d.severity==='error')).toEqual([])
 prepareRegistry(registry,{prefix:'alma'})
 const ids=registry.tokens.map(t=>t.metadata.id)
 expect(ids).toEqual(expect.arrayContaining([base,hover,contextPath(marker,caution),marker,thumb+'/border']))
 const closure=tokenClosure(registry,{prefix:'alma',layers:[]},[hover]).map(t=>t.metadata.id)
 expect(closure).toContain(track+'/background')
 expect(closure).not.toContain(extra+'/background')
 expect(closure).not.toContain(contextPath(marker,caution))
 expect(facetSchema(restored,thumb)?.matrix).toEqual(facetSchema(config,rail)?.matrix)
},90000)

it('keeps reversed creation sparse and rejects invalid imports before applying the matrix',()=>{
 const {config}=initialize({revision:53})
 const owner='theme/default/archetypes/scrollbar'
 enableAxis(config,owner,'treatment')
 const tinted=attachOption(config,owner,'treatment','Tinted','')
 enableAxis(config,owner,'intent')
 const pair=attachOption(config,owner,'intent','Caution',tinted)
 const context=facetSchema(config,owner)!.matrix!
 expect(facetCoordinates(config,owner)).toHaveLength(3)
 expect(generateTokenDocument(config).theme.find(t=>t.id===contextPath(owner+'/thumb/border',pair))!.light.colorRef).toBe(contextPath(owner+'/thumb/border',tinted))
 context.pairs[tinted].parent=pair
 expect(()=>initialize({draft:{version:2,config}})).toThrow(/cycle|cyclic/i)
},60000)

it('rejects imported copies containing a second identity and preserves the original axis after invalid writes',()=>{
 const {config}=initialize({revision:53})
 const rail=createArchetype(config,'Rail')
 const thumb=addElement(config,rail,'Thumb',['background'],'neutral/100')
 enableAxis(config,rail,'intent')
 const before=JSON.stringify(config)
 expect(()=>attachOption(config,rail,'intent','Bad','missing')).toThrow()
 expect(JSON.stringify(config)).toBe(before)
 const base=thumb+'/background'
 const key=attachOption(config,rail,'intent','Caution','','caution',{[base]:{light:'neutral/200',dark:'neutral/300'}})
 const pair=facetSchema(config,rail)!.matrix!.pairs[key]
 Object.assign(pair.copy![base],{id:base})
 expect(()=>initialize({draft:{version:2,config}})).toThrow(/copied paint/)
},15000)
