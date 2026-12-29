import {it,expect} from 'vitest'
import {initialize,readRegistry,webFiles,prepareRegistry,productArtifact} from '../src'
import {createColorToken,addColorChannel} from '../src/editor/themeDefinitions'
import {recipeTokenProblem} from '../src/editor/recipeStyles'
import {reviewThemeRemoval} from '../src/editor/themeRemoval'

it('accepts named and stateful color channels only for color properties',()=>{
 for(const id of ['themes/extends/rail/track/state/hover/background','themes/extends/surface/rail/solid/foreground-ink/selected']){
   expect(recipeTokenProblem('color',id)).toBeUndefined()
   expect(recipeTokenProblem('borderRadius',id)).toBeTruthy()
 }
 for(const id of ['themes/extends/rail/effect','themes/extends/rail/effect-foreground','themes/extends/surface/rail/solid/effect/hover'])
   expect(recipeTokenProblem('color',id)).toBeTruthy()
})

it('retains a shared custom color and its source for two typed recipe consumers',()=>{
 const {config}=initialize({revision:51})
 const signal=createColorToken(config,'Signal','neutral/100')
 const ink=addColorChannel(config,signal,'Ink','neutral/900')
 const sibling=addColorChannel(config,signal,'Marker','neutral/200')
 const base=createColorToken(config,'Shared ink','neutral/800')+'/foreground-value'
 config.themes.revision!.relative={[ink]:{light:{mode:'manual',ref:base}}}
 expect(recipeTokenProblem('borderRadius',ink)).toBeTruthy()
 expect(recipeTokenProblem('color',ink)).toBeUndefined()
 const ref={token:ink}
 const rules=[{when:{size:'md'},set:{root:{color:ref}}}]
 config.components.recipeOverrides={version:1,appearances:{light:{Button:rules,Input:structuredClone(rules)}}}
 const restored=initialize({draft:{version:2,config:JSON.parse(JSON.stringify(config))}}).config
 const all=readRegistry(restored)
 const scoped={...all,componentRecipes:all.componentRecipes!.filter(r=>['Button','Input'].includes(r.id))}
 const artifact=productArtifact(scoped,{mode:'optimized'})
 const narrow=artifact.registry
 expect(narrow.componentRecipes).toHaveLength(2)
 const ids=narrow.tokens.map(t=>t.metadata.id)
 expect(ids).toContain(ink)
 expect(ids).toContain(base)
 expect(ids).not.toContain(sibling)
 prepareRegistry(narrow,{prefix:'alma'})
 const files=webFiles(narrow,{prefix:'alma'})
 for(const component of ['button','input']){
   expect(files['overrides/'+component+'.css']).toContain('--alma-color-extension-signal-foreground-ink')
 }
 const {reasons}=artifact.report
 expect(reasons[ink].kind).toBe('recipe')
 expect(reasons[base]).toEqual({kind:'dependency',via:ink})
 expect(ids).not.toContain(signal+'/foreground-value')
 restored.themes.extended.roles.find(role=>role.path==='shared-ink')!.values['foreground-value']!.light='neutral/600'
 const next=readRegistry(initialize({draft:{version:2,config:structuredClone(restored)}}).config)
 const refreshed={...next,componentRecipes:next.componentRecipes!.filter(r=>['Button','Input'].includes(r.id))}
 const incremental=productArtifact(refreshed,{mode:'optimized'},artifact.index)
 const clean=productArtifact(refreshed,{mode:'optimized'})
 expect(incremental.registry.tokens).toEqual(clean.registry.tokens)
 const updated=webFiles(incremental.registry,{prefix:'alma'})
 expect(updated).toEqual(webFiles(clean.registry,{prefix:'alma'}))
 expect(updated).not.toEqual(files)
 const directory=[{id:'archetypes',label:'Root',tokens:[signal]}]
 const scope={config,directory,id:signal}
 const blocked=reviewThemeRemoval(scope)
 expect(blocked.candidate).toBeUndefined()
 expect(blocked.references).toContain(ink)
 const change={...scope,replace:{[ink]:base}}
 const reviewed=reviewThemeRemoval(change)
 expect(reviewed.conflicts).toEqual([])
 expect(reviewed.changes).toHaveLength(2)
 for(const component of ['Button','Input']){
   const rule=reviewed.candidate!.components.recipeOverrides!.appearances.light[component][0]
   expect(rule.set.root.color).toEqual({token:base})
 }
 expect(ref.token).toBe(ink)
 expect(reviewThemeRemoval({...change,consumers:[{binding:ink}]}).candidate).toBeUndefined()
 config.components.recipeOverrides.appearances.light.Input[0].locked=true
 const locked=reviewThemeRemoval(change)
 expect(locked.candidate).toBeUndefined()
 expect(locked.conflicts.join()).toMatch(/Locked.*Input/)
 expect(ref.token).toBe(ink)
 ref.token='themes/extends/unknown/foreground-ink'
 expect(()=>readRegistry(config)).toThrow(/missing|unknown/i)
},90000)
