import {it,expect} from 'vitest'
import {buildTheme,initialize,generateTokenDocument,readRegistry,prepareRegistry,webFiles} from '../src'
import {exportTokenDocument,importTokenDocument} from '../src/editor/tokenIo'
import {saveKeyColors,metaColors} from '../src/editor/metaColors'
import {fullSystem} from '../src/editor/dtcg/recipeCss'
import {createArchetype,addElement} from '../src/editor/themeDefinitions'
import {reviewThemeRemoval} from '../src/editor/themeRemoval'
import {tokenClosure} from '../src/editor/dtcg/tokenClosure'
import type {ThemeBuilderConfig} from '../src/editor/domain'

const fresh=()=>initialize({revision:52,starter:'empty'}).config
const reopen=(config:ThemeBuilderConfig)=>initialize({draft:{version:2,config:JSON.parse(JSON.stringify(config))}}).config
function verify(config:ThemeBuilderConfig,expected:string[]){
 expect(config.components.consumerScope).toBe('disconnected')
 expect(config.products).toEqual([])
 const editor=buildTheme(config,'light')
 expect(editor.issues.filter(d=>d.severity==='error').slice(0,3)).toEqual([])
 expect(editor.generated.canonicalTheme.map(row=>row.id).sort()).toEqual([...expected].sort())
 const output=generateTokenDocument(config)
 expect(output.issues.filter(d=>d.severity==='error').slice(0,3)).toEqual([])
 expect(output.theme.map(row=>row.id).sort()).toEqual([...expected].sort())
 expect(output.componentRecipes).toEqual([])
 expect(output.recipes).toEqual([])
 const registry=readRegistry(config)
 expect(registry.diagnostics.filter(d=>d.severity==='error').slice(0,3)).toEqual([])
 expect(registry.componentRecipes??[]).toEqual([])
 const prepared=prepareRegistry(registry,{prefix:'alma'})
 expect(prepared.tokens.length).toBeGreaterThan(0)
 const web=webFiles(registry,{prefix:'alma'})
 expect(Object.keys(web).sort()).toEqual(['themes.css','tokens.css','tokens.scss'])
 expect(registry.tokens.filter(t=>/^theme\/default\/(archetypes|composed)\//.test(t.metadata.id))).toEqual([])
 for(const id of expected)expect(registry.tokens.some(t=>t.metadata.id===id)).toBe(true)
 return registry
}
it('round trips a deliberately empty project, edits two linked definitions and exports only their dependencies',()=>{
 const empty=fresh()
 const blank=verify(empty,[])
 expect(()=>webFiles(blank,{prefix:'alma'},fullSystem)).toThrow(/connected consumer/)
 expect(importTokenDocument(exportTokenDocument(empty)).themes.aliases).toEqual([])
 const config=reopen(empty)
 verify(config,[])
 const rail=createArchetype(config,'Rail')
 const base=addElement(config,rail,'Thumb',['background','border'],'neutral/100')
 const badge=createArchetype(config,'Badge')
 const target=addElement(config,badge,'Mark',['foreground'],'neutral/200')+'/foreground'
 const source=base+'/background'
 config.themes.revision!.relative={[target]:{light:{mode:'manual',ref:source},dark:{mode:'manual',ref:source}}}
 const restored=reopen(importTokenDocument(exportTokenDocument(config)))
 const ids=[target,source,base+'/border']
 const registry=verify(restored,ids)
 const closure=tokenClosure(registry,{prefix:'alma',layers:[]},[target]).map(t=>t.metadata.id)
 expect(closure).toContain(source)
 expect(closure).not.toContain(base+'/border')
 restored.themes.revision!.relative![source]={light:{mode:'manual',ref:target}}
 expect(()=>readRegistry(restored)).toThrow(/cycl/i)
 restored.themes.revision!.relative![source]={light:{mode:'manual',ref:'themes/extends/missing/thumb/background'}}
 expect(()=>buildTheme(restored,'light')).toThrow(/missing|unresolved/i)
},120000)
it('retains Classic by default and refuses disconnection with active consumers or an incompatible pin',()=>{
 expect(()=>initialize({revision:48,starter:'empty'})).toThrow(/52/)
 const connected=initialize({revision:52}).config
 expect(connected.components.consumerScope).toBeUndefined()
 expect(generateTokenDocument(connected).componentRecipes).toHaveLength(14)
 const invalid=fresh()
 invalid.components.enabled=['button']
 expect(()=>generateTokenDocument(invalid)).toThrow(/consumer|button/i)
 expect(()=>importTokenDocument(JSON.stringify({config:invalid}))).toThrow(/consumer|button/i)
 const composition=fresh()
 composition.composition!.mappings.card={surface:'missing'}
 expect(()=>readRegistry(composition)).toThrow(/consumer.*card/i)
 const overrides=fresh()
 overrides.components.recipeOverrides={version:1,appearances:{light:{Input:[{when:{size:'md'},set:{}}]}}}
 expect(()=>generateTokenDocument(overrides,false)).toThrow(/consumer.*light/i)
 const product=fresh()
 product.products.push({id:'checkout',slug:'checkout',name:'Checkout',tokens:[]})
 expect(()=>reopen(product)).toThrow(/consumer.*checkout/i)
 expect(()=>initialize({starter:'empty',draft:{version:2,config:connected}})).toThrow(/draft/i)
},90000)
it('can remove every unreferenced preset as a group without reseeding after save',()=>{
 const config=initialize({revision:52,starter:'tokens'}).config
 const registry=readRegistry(config)
 expect(registry.componentRecipes).toEqual([])
 const consumerPaint=(registry:ReturnType<typeof readRegistry>)=>registry.tokens.map(t=>t.metadata.id)
   .filter(id=>/^theme\/default\/(control|composed)\//.test(id))
 expect(consumerPaint(registry)).toEqual([])
 const owners=[...new Set(registry.tokens.map(row=>row.metadata.id).filter(id=>id.startsWith('theme/default/archetypes/')).map(id=>id.split('/').slice(2,4).join('/')))]
 expect(owners).toContain('archetypes/controlSurface')
 const id='group/test'
 const result=reviewThemeRemoval({config,directory:[{id:'archetypes',label:'Archetypes',tokens:[id]},{id,label:'Test',tokens:owners}],id})
 expect(result.conflicts.slice(0,3)).toEqual([])
 const saved=reopen(result.candidate!)
 const output=readRegistry(saved)
 expect(consumerPaint(output)).toEqual([])
 expect(output.tokens.filter(t=>t.metadata.id.startsWith('theme/default/archetypes/'))).toEqual([])
 expect(saved.themes.extended.organization?.archetypes?.[0].tokens).toEqual([])
 prepareRegistry(output,{prefix:'alma'})
},120000)

it('keeps the first user-defined key color without inventing required roles',()=>{
 const config=fresh()
 saveKeyColors(config,[{name:'ocean',light:'accent/600',dark:'accent/300'}])
 const restored=reopen(config)
 expect(metaColors(restored).map(row=>row.name)).toEqual(['ocean'])
 const tokens=readRegistry(restored).tokens.map(t=>t.metadata.id)
 expect(tokens.some(id=>id.endsWith('/ocean'))).toBe(true)
 expect(tokens.some(id=>id.startsWith('theme/default/archetypes/'))).toBe(false)
},30000)
