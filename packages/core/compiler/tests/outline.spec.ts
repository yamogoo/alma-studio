import {describe,it,expect} from 'vitest'
import {buildTheme,normalizeEditorConfig,initialize,readRegistry,productRules,emptyProduct} from '../src'
import {resolveProduct} from '@alma-tokens/core-tokens/product'
import {controlPaintState,availableSurface} from '../src/editor/intentPolicy'
import {selectRecipeStyles} from '../src/editor/recipeStyles'
import {semanticAxes} from '../src/semanticPath'

const theme=initialize({}).config
describe('Outline treatment',()=>{
 it('preserves active outline treatments and independent sparse state bindings on reload',()=>{
   const before=JSON.stringify(theme)
   const registry=readRegistry(theme,'oklch',{appearanceIds:['light']})
   expect(Object.keys(registry.componentRecipes!.find(r=>r.id==='Input')!.styles.variants.treatment)).toContain('outline')
   expect(JSON.stringify(theme)).toBe(before)
   const copy=structuredClone(theme)
   const id='opacity/surface/treatment/outline/state/hover/background'
   copy.opacity.find(row=>row.id===id)!.reference='opacity/24'
   const reloaded=normalizeEditorConfig(JSON.parse(JSON.stringify(copy)))
   expect(reloaded.opacity.filter(row=>row.id===id)).toEqual([{id,reference:'opacity/24'}])
   expect(reloaded.themes.default?.bindings).toEqual(copy.themes.default?.bindings)
 },60000)
 for(const independent of [false,true])it('resolves all intents and states with independent Focused '+independent,()=>{
   const config=structuredClone(theme)
   if(independent)config.themes.revision!.surfaces={controlSurface:{states:{focused:{independent:true}}}}
   const registry=readRegistry(config)
   const active=availableSurface(config,'controlSurface').active
   const styles=registry.componentRecipes!.find(r=>r.id==='Button')!.styles
   const opacity=new Map(config.opacity.map(row=>[row.id,row.reference]))
   expect(opacity.get('opacity/surface/treatment/outline/state/default/background')).toBe('opacity/0')
   expect(opacity.get('opacity/surface/treatment/outline/state/default/border')).toBe('opacity/100')
   for(const intent of active)for(const state of styles.statePriority){
     const {root}=selectRecipeStyles(styles,{intent,treatment:'outline',state})
     for(const key of ['background','strokeColor','color']){
       const path=(root[key] as {token:string}).token
       expect(semanticAxes(path)).toMatchObject({intent,treatment:'outline',state:controlPaintState(config.themes.revision!,intent,'outline',state)})
       expect(semanticAxes(path).prominence).toBeUndefined()
     }
     if(state==='focused')expect(root.outlineColor).toBeDefined()
   }
   const result=buildTheme(config,'dark')
   expect(result.contrast.some(pair=>pair.id.includes('/treatment/outline/')&&pair.id.includes('/border|'))).toBe(true)
   const rules=productRules(config,result.generated,emptyProduct())
   expect(resolveProduct(rules,{viewport:700}).components.Button.facets.treatment).toBe('solid')
   const product=emptyProduct()
   product.defaults.button={treatment:'outline'}
   const outlined=productRules(config,result.generated,product)
   expect(JSON.stringify(outlined.recipes.Button.stateBindings)).toContain('/treatment/outline/')
   for(const viewport of [360,1024]){
     const component=resolveProduct(outlined,{viewport}).components.Button
     expect(component.facets.treatment).toBe('outline')
   }
 },60000)
})

it('binds an outline effect to the active state axis and rejects inactive facets',async()=>{
 const {effectCollection}=await import('../src/editor/metaEffects')
 const config=structuredClone(theme)
 const path='theme/default/archetypes/controlSurface/intent/accent/treatment/outline'
 const values={default:{light:'none',dark:'none'}}
 config.themes.default!.surfaceEffects={[path]:values}
 expect(effectCollection(config).tokens[path+'/state/default/effect']).toEqual(values.default)
 config.themes.default!.surfaceEffects={[path+'/prominence/low']:values}
 expect(()=>effectCollection(config)).toThrow(/effect path/)
})
