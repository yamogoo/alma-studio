import {expect,it} from 'vitest'
import {surfaceMaterialTarget,deliverMaterials,initialize,readRegistry,normalizeEditorConfig,moduleOverrides} from '../src'
import {resolveMaterial,validateMaterials,type MaterialConfig} from '@alma-tokens/tokens/materials'
import {visualModules,moduleThemeAliases,generateColors,generateColorRoles} from '../src/editor/domain'
import {emptyScopes} from '../src/editor/themeScopes'
import {scopeRegistry,uiThemeConfig} from '../src/editor/scopeColors'

it('restricts material assignments to declared background parts in the active revision',()=>{
 const config=initialize({revision:45}).config
 const root='theme/default/archetypes/'
 for(const [name,owner,part] of [['controlSurface','Button','root'],['cardSurface','Surface','root'],['popover','Popover','Content'],['sidebar','Sidebar','root']]){
   expect(surfaceMaterialTarget(config,root+name,'background')).toEqual({owner,part})
   for(const channel of ['foreground','border','effect','icon'])expect(surfaceMaterialTarget(config,root+name,channel)).toBeUndefined()
 }
 for(const name of ['input','icon','tooltip','text','custom/popover'])expect(surfaceMaterialTarget(config,root+name,'background')).toBeUndefined()
 expect(surfaceMaterialTarget(initialize({}).config,root+'controlSurface','background')).toBeUndefined()
})
it('resolves a single assignment in paint order with mode, locks, and dependency closure',()=>{
 const config:MaterialConfig={materials:{lens:{extends:'liquidGlass'},mist:{kind:'frostedGlass'},stack:{layers:['lens','mist']}},
   modes:{dark:{materials:{mist:{frost:.5}}}},materialRecipes:{Surface:{material:'stack',locked:{material:true}}}}
 validateMaterials(config)
 expect(resolveMaterial(config,'Surface','dark',{material:'none'})).toMatchObject({id:'stack',layers:[
   {id:'lens',kind:'liquidGlass'},{id:'mist',values:{frost:.5}}]})
 const graph:Record<string,string[]>={}
 expect(deliverMaterials(config,graph,{}).config.materials).toEqual(config.materials)
 expect(graph['material:stack']).toEqual(['material:lens','material:mist'])
 expect(()=>validateMaterials({materials:{bad:{layers:null as unknown as string[]}}})).toThrow()
 for(const layers of [['lens'],['lens','missing'],['mist','lens'],['stack','mist']]){
   config.materials!.stack.layers=layers
   expect(()=>validateMaterials(config)).toThrow()
 }
})
it('keeps module roles opt-in, separate from meta colors, paired in each appearance and inherited after reset',()=>{
 const config=initialize({revision:45}).config
 const palette=generateColors(config.colors)
 const colors=[...palette,...generateColorRoles(config.colors,palette)]
 const modules=config.themes.modules
 const count=moduleThemeAliases(modules).length
 for(const id of visualModules)modules[id]={enabled:true}
 const scopes=emptyScopes()
 ;(config.themes.default??={}).scopes=scopes
 scopes.definitions.push({domain:'ui',id:'local',name:'Local',extends:'dark',values:{}})
 const key='map/background'
 const overrides=moduleOverrides(config,'map','local')
 overrides.write(key,'dark','neutral/700')
 function current(){
   const registry=scopeRegistry(config,colors)
   expect(registry.authoring('local').color[key]).toBeUndefined()
   return uiThemeConfig(config,registry,registry.lookup('ui','local')).draft
 }
 expect(moduleThemeAliases(current().themes.modules).find(r=>r.id===key)?.dark).toBe('neutral/700')
 overrides.reset(key)
 expect(moduleThemeAliases(current().themes.modules).find(r=>r.id===key)?.dark).toBe('neutral/950')
 const draft=normalizeEditorConfig(config)
 expect(moduleThemeAliases(draft.themes.modules)).toHaveLength(count+16)
 const registry=readRegistry(draft)
 expect(registry.tokens.filter(t=>t.metadata.id.startsWith('theme/modules/map/'))).toHaveLength(2)
 expect(registry.diagnostics.filter(d=>d.severity==='error')).toEqual([])
 expect(registry.surfaceContracts?.tooltip.defaultIntent).toBe('inverse')
},120000)

import {evaluateContrast,type ContrastGraph} from '../src/editor/contrast'
import {createEffect,effectCollection,effectInUse,effectStyle,saveEffect} from '../src/editor/metaEffects'
it('measures APCA on the composited colors without overriding WCAG outcomes',()=>{
 const root='theme/default/archetypes/tooltip/'
 const graph:ContrastGraph={theme:[
   {id:root+'background',label:'Background',light:'neutral/0',dark:'neutral/1000'},
   {id:root+'foreground',label:'Foreground',light:'neutral/1000',dark:'neutral/0'}
 ],colors:[{id:'black',name:'neutral/1000',step:1000,hex:'#000000'},{id:'white',name:'neutral/0',step:0,hex:'#ffffff'}],opacity:[],foundations:[]}
 const wcag=evaluateContrast(graph)
 const checks=evaluateContrast({...graph,validator:'apca'})
 expect(checks.map(({apca,...check})=>check)).toEqual(wcag)
 expect(checks.find(c=>c.mode==='light')?.apca).toBeCloseTo(106.04)
 expect(checks.find(c=>c.mode==='dark')?.apca).toBeCloseTo(-107.88)
})
it('keeps a paired effect path, resolves layers and blocks circular references',()=>{
 const config=initialize({revision:45}).config
 const path='theme/default/archetypes/tooltip'
 saveEffect(config,'glow/edge',createEffect('glow','Edge'))
 saveEffect(config,'blur/defocus',createEffect('blur','Defocus'))
 saveEffect(config,'shadow/raised',{...createEffect('shadow','Raised'),layers:['glow/edge','blur/defocus']})
 config.themes.default!.surfaceEffects={[path]:{default:{light:'shadow/raised'}}}
 const {library,tokens}=effectCollection(config)
 expect(tokens[path+'/effect'].dark).toBe('none')
 expect(effectInUse(config,'glow/edge')).toBe(true)
 const style=effectStyle(library['shadow/raised'],'light',()=>'black',library)
 expect(style.filter).toBe('blur(12px)')
 expect(style.boxShadow).toContain(', 0 0 ')
 library['glow/edge'].layers=['shadow/raised']
 expect(()=>effectCollection(config)).toThrow(/effect layer/)
})
