import {it,expect} from 'vitest'
import {initialize,generateTokenDocument,readRegistry,prepareRegistry,webFiles} from '../src'
import {tokenClosure} from '../src/editor/dtcg/tokenClosure'
import {writeAppearanceReference,resetAppearanceReference,appearanceColorIsOverridden} from '../src/editor/tokenAuthoringMutations'
import {createArchetype,addElement} from '../src/editor/themeDefinitions'
import {updateVisualPolicy,visualId,setVariantValue} from '../src/editor/visualStates'
import type {ResolvedAlias,ThemeBuilderConfig} from '../src/editor/domain'

const root='theme/default/archetypes/'
const text=root+'text/primary/foreground'
const secondary=root+'text/secondary/foreground'
const icon=root+'icon/primary/foreground'
const control=root+'controlSurface/intent/neutral/treatment/solid/state/hover/background'
const fresh=()=>initialize({revision:51}).config
const write=(config:ThemeBuilderConfig,id:string,ref:string)=>writeAppearanceReference(config,{id,light:ref,dark:ref,label:id} as ResolvedAlias,'light',ref)
function fields(config:ThemeBuilderConfig){
 const rows=generateTokenDocument(config).theme
 return (id:string)=>rows.find(t=>t.id===id)!
}
it('edits one mode of a preset alias, reopens and restores the original link',()=>{
 const config=fresh()
 const original=fields(config)
 for(const role of ['primary','secondary','disabled']){
  const path=root+'icon/'+role+'/foreground'
  expect(original(path).light.colorRef).toBe(path.replace('/icon/','/text/'))
 }
 write(config,icon,secondary)
 const draft=initialize({draft:{version:2,config:JSON.parse(JSON.stringify(config))}}).config
 const linked=fields(draft)
 expect(linked(icon).light.colorRef).toBe(secondary)
 expect(linked(icon).dark.colorRef).toBe(text)
 expect(linked(text)).toEqual(original(text))
 write(draft,icon,'#126abc')
 expect(fields(draft)(icon).light.colorRef).toBe('#126abc')
 expect(appearanceColorIsOverridden(draft,icon,'light')).toBe(true)
 resetAppearanceReference(draft,icon,'light',false)
 write(draft,text,'accent/600')
 const restored=fields(draft)
 expect(restored(icon).light.colorRef).toBe(text)
 expect(restored(text).light.colorRef).toBe('accent/600')
 expect(appearanceColorIsOverridden(draft,icon,'light')).toBe(false)
},90000)
it('retains the transitive dependency across a custom element, state and surface facet',()=>{
 const config=fresh()
 const rail=createArchetype(config,'Rail')
 const thumb=addElement(config,rail,'Thumb',['background','border'],'neutral/100')
 const hover=visualId(thumb+'/border','hover')
 updateVisualPolicy(config,rail,p=>{
  p.enabled=true;p.active=['hover'];p.rows={[thumb]:{hover:{independent:true}}}
 })
 setVariantValue(config,hover,'light',control)
 write(config,icon,hover)
 write(config,thumb+'/background',secondary)
 const registry=readRegistry(config)
 expect(registry.diagnostics.filter(d=>d.severity==='error')).toEqual([])
 prepareRegistry(registry,{prefix:'alma'})
 const ids=tokenClosure(registry,{prefix:'alma',layers:[]},[icon]).map(t=>t.metadata.id)
 expect(ids).toEqual(expect.arrayContaining([icon,hover,control,text]))
 expect(ids).not.toContain(thumb+'/background')
 const web=webFiles(registry,{prefix:'alma'},{semantic:true,foundations:true,themes:true,recipes:true,components:true,overrides:false})
 expect(web['themes.css']).toMatch(/icon[^;]*primary[^;]*var\([^;]*rail[^;]*hover/i)
},90000)
it('rejects missing, non-color and cyclic dependencies per appearance',()=>{
 for(const [ref,error] of [[root+'gone/marker',/missing|unresolved/i],['opacity/80',/incompatible|invalid/i],[icon,/cycle|cyclic/i]] as const){
  const config=fresh()
  config.themes.revision!.relative={[text]:{light:{mode:'manual',ref}}}
  expect(()=>fields(config)).toThrow(error)
 }
},60000)
it('preserves both alpha operands and allows a detached translucent source in Classic',()=>{
 const config=fresh()
 const dialog=root+'dialog/background'
 const feedback=root+'feedback/warning/state/default/foreground'
 config.themes.revision!.relative={
   [dialog]:{light:{mode:'manual',ref:'accent/500',opacityRef:'opacity/80'}},
   [icon]:{light:{mode:'manual',ref:dialog,opacityRef:'opacity/48'}},
   [feedback]:{light:{mode:'manual',ref:'#FFFFFF80',opacityRef:'opacity/48'}}
 }
 const registry=readRegistry(config)
 expect(registry.diagnostics.filter(d=>d.severity==='error')).toEqual([])
 prepareRegistry(registry,{prefix:'alma'})
 const css=webFiles(registry,{prefix:'alma'},{semantic:true,foundations:true,themes:true,recipes:true,components:true,overrides:false})['themes.css']
 expect(css).toMatch(/icon[^;]*primary[^;]*from var\([^;]*dialog[^;]*alpha \* var\([^;]*48/i)
 const ids=tokenClosure(registry,{prefix:'alma',layers:[]},[icon]).map(t=>t.metadata.id)
 expect(ids).toEqual(expect.arrayContaining([dialog,'opacity/48','opacity/80']))
},60000)
