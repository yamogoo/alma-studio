import {expect,it} from 'vitest'
import {initialize,readRegistry} from '../src'
import {createArchetype,addElement,elementName} from '../src/editor/themeDefinitions'
import {reviewThemeRemoval} from '../src/editor/themeRemoval'
import {editElement} from '../src/editor/themeReuse'
import {editDefinition,scrollRoot,updateVisualPolicy,setVariantValue,visualId} from '../src/editor/visualStates'
import {enableAxis,attachOption,facetCoordinates} from '../src/editor/themeFacets'
import type {ThemeBuilderConfig} from '../src/editor/domain'

const reopen=(config:ThemeBuilderConfig)=>initialize({draft:{version:2,config:JSON.parse(JSON.stringify(config))}}).config
it('keeps element identity on rename and move, rebases only internal edges on duplicate',()=>{
 const {config}=initialize({revision:51})
 const rail=createArchetype(config,'Rail')
 const thumb=addElement(config,rail,'Thumb',['background','border'],'neutral/100')
 const track=addElement(config,rail,'Track',['background'],'neutral/200')
 const base=thumb+'/background',border=thumb+'/border'
 editDefinition(config,thumb).names={background:'Fill'}
 enableAxis(config,rail,'intent')
 attachOption(config,rail,'intent','Vivid','')
 updateVisualPolicy(config,thumb,p=>{
   p.enabled=true
   p.active=['hover']
   p.rows={[thumb]:{hover:{independent:true,targets:[border]}}}
 })
 setVariantValue(config,visualId(border,'hover'),'light',base)
 config.themes.revision!.relative={[base]:{light:{mode:'manual',ref:track+'/background'}}}
 const original=JSON.stringify(config)
 expect(()=>editElement(config,thumb,'rename',' TRACK ')).toThrow(/already used/)
 expect(()=>editElement(config,thumb,'up')).toThrow(/adjacent/)
 const renamed=editElement(config,thumb,'rename','media').config
 const moved=reopen(editElement(renamed,thumb,'down').config)
 expect(elementName(moved,thumb)).toBe('media')
 expect(moved.themes.extended.facets![rail].elements).toEqual([track,thumb])
 expect(moved.themes.extended.roles).toEqual(config.themes.extended.roles)
 expect(readRegistry(moved).tokens).toEqual(readRegistry(config).tokens)
 const result=editElement(moved,thumb,'duplicate','Grip')
 const next=reopen(result.config),copy=result.id
 const ext=next.themes.extended
 expect(ext.tables![copy].names).toEqual({background:'Fill'})
 expect(ext.facets![rail].states!.rows![copy].hover).toEqual({independent:true,targets:[copy+'/border'],values:{[copy+'/border']:{light:copy+'/background'}}})
 expect(next.themes.revision!.relative![copy+'/background']).toEqual(config.themes.revision!.relative![base])
 expect(facetCoordinates(next,copy)).toEqual(facetCoordinates(next,thumb))
 expect(new Set(ext.roles.map(r=>r.id)).size).toBe(3)
 expect(new Set(ext.roles.flatMap(r=>Object.values(r.channelIds!))).size).toBe(5)
 expect(readRegistry(next).diagnostics.filter(d=>d.severity==='error')).toEqual([])
 expect(JSON.stringify(config)).toBe(original)
},90000)

it('renames, reorders, resets and copies Scrollbar without modifying preset bindings',()=>{
 const {config}=initialize({revision:51})
 const thumb=scrollRoot+'/thumb',track=scrollRoot+'/track'
 const renamed=editElement(config,thumb,'rename','Slider').config
 const moved=editElement(renamed,thumb,'up').config
 expect(moved.themes.extended.facets![scrollRoot].elements).toEqual([thumb,track])
 expect(elementName(moved,thumb)).toBe('Slider')
 const reset=editElement(moved,thumb,'reset').config
 expect(elementName(reset,thumb)).toBe('Thumb')
 const {config:copy,id}=editElement(reset,thumb,'duplicate','Grip')
 const reopened=reopen(copy)
 expect(reopened.themes.aliases).toEqual(config.themes.aliases)
 expect(reopened.themes.extended.facets![scrollRoot].elements).toEqual([thumb,id,track])
 expect(Object.keys(reopened.themes.extended.tables![id].channels!)).toEqual(['background','border'])
 const role=reopened.themes.extended.roles.find(r=>r.path==='local/scrollbar/grip')!
 for(const k of role.channels){
   const {light,dark}=config.themes.aliases.find(a=>a.exportId===thumb+'/'+k)!
   expect(role.values[k]).toMatchObject({light,dark})
 }
 expect(readRegistry(reopened).diagnostics.filter(d=>d.severity==='error')).toEqual([])
},60000)

it('ignores path-shaped display names during dependency review and retains actual dormant edges',()=>{
 const {config}=initialize({revision:51})
 const rail=createArchetype(config,'Rail')
 const thumb=addElement(config,rail,'Thumb',['background'],'neutral/100')
 const ink=thumb+'/background'
 const other=createArchetype(config,ink,'other')
 const mark=addElement(config,other,'Mark',['foreground'],'neutral/200')
 editDefinition(config,mark).names={foreground:ink}
 const ext=config.themes.extended
 ext.roles.find(role=>role.path==='other/mark')!.label=ink
 enableAxis(config,other,'intent')
 attachOption(config,other,'intent',ink,'','vivid')
 const directory=[{id:'archetypes',label:'Root',tokens:[rail,other]}]
 const review=()=>reviewThemeRemoval({config,directory,id:rail})
 const result=review()
 expect(result.conflicts).toEqual([])
 const kept=result.candidate!.themes.extended
 expect(kept.facets![other].label).toBe(ink)
 expect(kept.facets![other].matrix!.axes.intent!.labels.vivid).toBe(ink)
 expect(kept.roles[0].label).toBe(ink)
 expect(kept.tables![mark].names!.foreground).toBe(ink)
 updateVisualPolicy(config,other,p=>{
   p.enabled=false
   p.active=['hover']
   p.rows={[mark]:{hover:{independent:true,values:{[mark+'/foreground']:{light:ink}}}}}
 })
 expect(review().conflicts.join(' ')).toContain(ink)
},90000)
