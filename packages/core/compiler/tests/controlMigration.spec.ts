import {expect, it} from 'vitest'
import {initialize, readRegistry, reviewControlConsolidation, intentDefinitions} from '../src'

it('reviews only the former Action identity, retaining separate Meta and Card roles on the source pin', () => {
  const {config} = initialize({revision:46})
  const registry = readRegistry(config)
  const definitions = intentDefinitions(config,'controlSurface')
  const action = definitions.find(row => row.name==='action')!
  const original = structuredClone(config)
  const review = reviewControlConsolidation(config,registry)
  expect(review.successor).toMatchObject({name:'neutral',id:action.id,roleRef:action.roleRef})
  expect(review.retired.id).not.toBe(action.id)
  expect(review.retired.roots).toEqual([])
  expect(review.conflicts).toEqual([])
  expect(review.successor.recipes).toContain('Button')
  const path = 'theme/default/archetypes/controlSurface/intent/action/treatment/solid/state/default/background'
  expect(review.moves.get(path)).toBe(path.replace('intent/action','intent/neutral'))
  expect([...review.moves.keys()].some(id => /cardSurface|meta\/color|action-inverse/.test(id))).toBe(false)
  expect(config).toEqual(original)
  expect(()=>reviewControlConsolidation(config,{...registry,coreVersion:45})).toThrow(/Core 46/)
  const legacy=path.replace('intent/action','intent/neutral')
  config.themes.componentOverrides=[path,legacy].map(id=>({id,label:id,light:'accent/500',dark:'accent/500'}))
  expect(reviewControlConsolidation(config,registry).conflicts).toContain('Review retired Neutral binding: '+legacy)
},120000)

it('keeps both source inventories for review when historical Neutral is active', () => {
  const {config} = initialize({revision:46})
  const old = intentDefinitions(config,'controlSurface').find(row=>row.name==='neutral')!
  config.themes.revision!.generation={controlSurface:{[old.roleRef]:{enabled:true}}}
  const registry=readRegistry(config)
  const review=reviewControlConsolidation(config,registry)
  expect(review.retired.roots.length).toBeGreaterThan(0)
  expect(review.retired.recipes).toContain('Button')
  expect(review.conflicts).toContain('Review retired Neutral consumer: Button')
  expect(review.retired.roots.every(id=>!review.moves.has(id))).toBe(true)
  expect(review.successor.roots.every(id=>review.retired.roots.includes(review.moves.get(id)!))).toBe(true)
  expect(reviewControlConsolidation(config,registry)).toEqual(review)
},120000)
