import {expect,it} from 'vitest'
import {initialize,generateTokenDocument,readRegistry,type RecipeCatalog} from '../src'
import {recipeColorReference} from '../src/editor/componentRecipes'
import {CONCRETE_COMPONENTS,RECIPES} from '../src/editor/tokenArchitecture'

it('compiles only the supplied recipes and keeps consumer data out of the config',()=>{
  const config=initialize({}).config
  const snapshot=JSON.stringify(config)
  const empty:RecipeCatalog={components:[],recipes:[]}
  const sample={...structuredClone(RECIPES.find(row=>row.id==='Group')!),id:'Sample'}
  const catalog={...empty,recipes:[sample]}
  expect(generateTokenDocument(config,true,empty).componentRecipes).toEqual([])
  expect(readRegistry(config,'oklch',{recipeCatalog:catalog}).componentRecipes?.map(row=>row.id)).toEqual(['Sample'])
  expect(generateTokenDocument(config,true,empty).componentRecipes).toEqual([])
  expect(()=>generateTokenDocument(config,true,{...empty,recipes:[sample,sample]})).toThrow(/Duplicate component recipe/)
  expect(JSON.stringify(config)).toEqual(snapshot)
},60000)

it('does not infer an action mapping from the public name of a recipe',()=>{
  const component=CONCRETE_COMPONENTS.find(row=>row.id==='button')!
  const source='theme/default/archetypes/controlSurface/intent/action/treatment/solid/state/default/background'
  const local=source.replace('archetypes/','control/button/')
  const catalog:RecipeCatalog={components:[component],recipes:[]}
  const map=(catalog:RecipeCatalog)=>recipeColorReference('button',[],new Set([local]),undefined,catalog)(source,'root')
  expect(map(catalog)).toBe(source)
  expect(map({...catalog,bindings:{Button:{control:'action'}}})).toBe(local)
  expect(map(catalog)).toBe(source)
})
