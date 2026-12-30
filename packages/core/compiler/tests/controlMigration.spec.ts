import {expect,it} from 'vitest'
import {initialize,intentDefinitions,readRegistry} from '../src'

it('keeps current Action and Neutral identities distinct after export and reopen',()=>{
  const {config}=initialize({})
  const before=structuredClone(config)
  const definitions=intentDefinitions(config,'controlSurface')
  const ids=['action','neutral'].map(name=>definitions.find(row=>row.name===name)!.id)
  expect(new Set(ids).size).toBe(2)
  const registry=readRegistry(config)
  for(const name of ['action','neutral']){
    const path='theme/default/archetypes/controlSurface/intent/'+name+'/treatment/solid/state/default/background'
    expect(registry.tokens.filter(t=>t.metadata.id===path)).toHaveLength(1)
    expect(registry.componentRecipes!.find(row=>row.id==='Button')!.styles.variants.intent).toHaveProperty(name)
  }
  const restored=initialize({draft:{version:2,config}}).config
  expect(intentDefinitions(restored,'controlSurface')).toEqual(definitions)
  expect(config).toEqual(before)
},60000)

it('does not silently consolidate two authored control sources from an unsupported pin',()=>{
  const config={themes:{revision:{version:46},componentOverrides:['action','neutral'].map(intent=>({
    id:'theme/default/archetypes/controlSurface/intent/'+intent+'/treatment/solid/state/default/background',
    light:intent==='action'?'accent/500':'neutral/500',
  }))}}
  const original=structuredClone(config)
  expect(()=>initialize({draft:{version:2,config}})).toThrow(/Unsupported Core 46/)
  expect(config).toEqual(original)
})
