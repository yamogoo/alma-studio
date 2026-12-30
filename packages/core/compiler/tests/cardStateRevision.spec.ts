import {expect,it} from 'vitest'
import {initialize,readRegistry} from '../src'
import {surfaceContracts} from '../src/editor/surfaceContract'
import {metaColorPath,metaColors,saveKeyColors} from '../src/editor/metaColors'

const root='theme/default/archetypes/cardSurface/intent/'
const channel=root+'panel/treatment/solid/state/hover/foreground'

it('retains the available CardSurface states and recipe restrictions on reopen',()=>{
  const {config}=initialize({})
  const reopened=initialize({draft:{version:2,config:structuredClone(config)}}).config
  expect(reopened.themes).toEqual(config.themes)
  const {cardSurface:card,controlSurface:control}=surfaceContracts(reopened)!
  expect(card.intents).toHaveLength(9)
  for(const name of card.intents)expect(card.statesByIntent![name]).toEqual(control.states)
  expect(card.recipes.Card.states).toEqual(['default'])
  expect(card.recipes.InteractiveCard.states).toEqual(control.states)
},180000)

it('projects all states on stock and added CardSurface intents and keeps manual overrides local',()=>{
  const {config}=initialize({})
  saveKeyColors(config,[...metaColors(config),{name:'promo',light:'accent/300',dark:'warning/700'}])
  config.themes.extended.archetypes={cardSurface:[{
    operation:'add',id:'intent-featured',name:'featured',base:'neutral',roleRef:metaColorPath('promo')
  }]}
  config.themes.revision!.relative={[channel]:{light:{mode:'manual',ref:'success/500'}}}
  const registry=readRegistry(config)
  const tokens=new Map(registry.tokens.map(t=>[t.metadata.id,t]))
  const {cardSurface:card,controlSurface:control}=surfaceContracts(config)!
  expect(card.intents).toContain('featured')
  for(const name of card.intents)for(const treatment of card.treatments)for(const state of control.states){
    const id=root+name+'/treatment/'+treatment+'/state/'+state+'/'
    for(const key of ['foreground','background','border','borderLow','borderMedium','borderHigh','borderSeparator','foregroundLow'])
      expect(tokens.has(id+key),id+key).toBe(true)
  }
  expect([...tokens.keys()].filter(id=>id.startsWith(root))).toHaveLength(10*3*6*8)
  expect(JSON.stringify(tokens.get(channel)!.variants?.appearance?.light)).toContain('colors/roles/success/500')
  expect(JSON.stringify(tokens.get(channel.replace('/hover/','/default/'))!.variants?.appearance?.light)).not.toContain('colors/roles/success/500')
},180000)
