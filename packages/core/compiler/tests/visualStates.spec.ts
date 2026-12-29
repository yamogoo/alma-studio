import {it,expect} from 'vitest'
import {initialize,readRegistry,prepareRegistry,webFiles} from '../src'
import {visualId,visualSource,setVariantValue,type VisualStates} from '../src/editor/visualStates'
const dialog='theme/default/archetypes/dialog'
const track='theme/default/archetypes/scrollbar/track'
const accent='theme/default/meta/color/accent'
const background=dialog+'/background'
it('keeps authored base identities and prunes dormant variants across reopen',()=>{
 const {config}=initialize({revision:51})
 const policy:VisualStates={enabled:true,active:['hover','pressed'],rows:{[dialog]:{hover:{independent:true,pattern:true},pressed:{independent:false,source:'hover'}}}}
 const states=config.themes.extended.facets={
   [dialog]:{states:policy},
   [track.slice(0,-6)]:{states:{enabled:true,active:['hover'],rows:{[track]:{hover:{independent:true}}}}},
   [accent]:{states:{enabled:true,active:['hover'],rows:{[accent]:{hover:{independent:true}}}}}
 }
 const hover=visualId(background,'hover')
 setVariantValue(config,hover,'light','accent/500')
 const reopened=initialize({draft:{version:2,config:JSON.parse(JSON.stringify(config))}}).config
 expect(reopened.themes.extended.facets).toEqual(states)
 const registry=readRegistry(reopened)
 const ids=registry.tokens.map(t=>t.metadata.id)
 expect(ids).toEqual(expect.arrayContaining([background,hover,visualId(accent,'hover'),visualId(track+'/background','hover')]))
 expect(ids).not.toContain(visualId(background,'pressed'))
 expect(ids).not.toContain(visualId(track.replace('/track','/thumb')+'/background','hover'))
 expect(registry.diagnostics.filter(d=>d.severity==='error')).toEqual([])
 prepareRegistry(registry,{prefix:'alma'})
 const web=webFiles(registry,{prefix:'alma'},{semantic:true,foundations:true,themes:true,recipes:true,components:true,overrides:false})
 expect(web['themes.css']).toMatch(/dialog[^;]*hover/)
 policy.enabled=false
 expect(readRegistry(config).tokens.some(t=>t.metadata.id===hover)).toBe(false)
 expect(policy.rows![dialog]!.hover!.values![background].light).toBe('accent/500')
},60000)
it('rejects cycles and references to dormant states',()=>{
 const policy:VisualStates={enabled:true,active:['hover','pressed'],rows:{[dialog]:{hover:{independent:false,source:'pressed'},pressed:{independent:false,source:'hover'}}}}
 expect(()=>visualSource(policy,dialog,'hover')).toThrow(/Cyclic/)
 policy.active=['hover']
 expect(()=>visualSource(policy,dialog,'hover')).toThrow(/Missing/)
})

it('keeps one state set across all elements and refuses divergent imports',()=>{
 const {config}=initialize({revision:51})
 const root=track.slice(0,-6)
 const hover:VisualStates={enabled:true,active:['hover']}
 config.themes.extended.facets={[root]:{states:hover},[track]:{states:hover}}
 expect(()=>initialize({draft:{version:2,config}})).toThrow(/Divergent/)
})

import {createArchetype,addElement,addColorChannel,removeElement} from '../src/editor/themeDefinitions'
import {tableAxes,updateVisualPolicy,facetSchema,renameChannel} from '../src/editor/visualStates'
it('preserves role paths in a user-created multipart archetype with local paint and shared states',()=>{
 const {config}=initialize({revision:51})
 const owner=createArchetype(config,'Rail')
 const channels=['background','foreground','border']
 const thumb=addElement(config,owner,'Thumb',channels,'neutral/300')
 const track=addElement(config,owner,'Track',channels,'neutral/100')
 const table=config.themes.extended.tables![thumb]
 const background=table.channels!.background
 updateVisualPolicy(config,thumb,p=>{
   p.enabled=true;p.active=['hover','pressed']
   p.rows={[thumb]:{hover:{independent:true,targets:[background],pattern:true}}}
 })
 const marker=addColorChannel(config,track,'Marker','neutral/500')
 const button=addElement(config,owner,'Action',channels,'neutral/200')
 expect(facetSchema(config,thumb)).toBe(facetSchema(config,button))
 expect(facetSchema(config,track)!.states!.active).toEqual(['hover','pressed'])
 renameChannel(table,'background','Fill',{background:'Background',border:'Border'})
 expect(()=>renameChannel(table,'background','Border',{background:'Background',border:'Border'})).toThrow()
 expect(tableAxes(visualId(background,'hover')).state).toBe('hover')
 setVariantValue(config,visualId(background,'hover'),'light','accent/600')
 const reopened=initialize({draft:{version:2,config:JSON.parse(JSON.stringify(config))}}).config
 expect(reopened.themes.extended.tables![thumb]).toEqual(table)
 const registry=readRegistry(reopened)
 const ids=registry.tokens.map(t=>t.metadata.id).filter(id=>id.startsWith(owner+'/'))
 expect(ids).toHaveLength(11)
 expect(ids).toContain(visualId(background,'hover'))
 expect(ids).toContain(marker)
 expect(ids).not.toContain(visualId(marker,'hover'))
 expect(registry.diagnostics.filter(d=>d.severity==='error')).toEqual([])
 prepareRegistry(registry,{prefix:'alma'})
 const without=removeElement(reopened,button)
 expect(facetSchema(without,track)?.elements).toEqual([thumb,track])
},60000)
