import {expect,it} from 'vitest'
import {initialize,readRegistry,previewCardStateMigration} from '../src'
import {surfaceContracts,validateSurfacePath} from '../src/editor/surfaceContract'
import {metaColorPath,metaColors,saveKeyColors} from '../src/editor/metaColors'

const root='theme/default/archetypes/cardSurface/intent/'
const channel=root+'panel/treatment/solid/state/hover/foreground'

it('opts in to all CardSurface states without changing either sparse pin',()=>{
  for(const revision of [47,48] as const){
    const {config}=initialize({revision})
    const card=surfaceContracts(config)!.cardSurface
    expect(card.statesByIntent!.panel).toEqual(['default'])
    expect(card.statesByIntent!.item).toEqual(config.themes.states)
    expect(()=>validateSurfacePath(channel,config.themes.revision!)).toThrow('Unavailable CardSurface state')
    if(revision===47)expect(()=>previewCardStateMigration(config)).toThrow('Core 48')
  }
  const {config}=initialize({revision:48})
  const original=structuredClone(config)
  const {candidate,conflicts}=previewCardStateMigration(config)
  expect(conflicts).toEqual([])
  expect(config).toEqual(original)
  expect(candidate!.themes.revision).toEqual({...original.themes.revision,version:49,origin:'migration'})
  const reopened=initialize({draft:{version:2,config:candidate}}).config
  const {cardSurface:card,controlSurface:control}=surfaceContracts(reopened)!
  expect(reopened.themes.revision?.version).toBe(49)
  expect(card.intents).toHaveLength(10)
  for(const name of card.intents)expect(card.statesByIntent![name]).toEqual(control.states)
  expect(card.recipes.Card.states).toEqual(['default'])
  expect(card.recipes.InteractiveCard.states).toEqual(control.states)
},180000)

it('projects all states on stock and added CardSurface intents and keeps manual overrides local',()=>{
  const {config}=initialize({revision:49})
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
    for(const key of ['foreground','background','border','borderLow','borderMedium','borderHigh','borderSeparator'])
      expect(tokens.has(id+key),id+key).toBe(true)
  }
  expect([...tokens.keys()].filter(id=>id.startsWith(root))).toHaveLength(11*3*6*7)
  expect(JSON.stringify(tokens.get(channel)!.variants?.appearance?.light)).toContain('colors/roles/success/500')
  expect(JSON.stringify(tokens.get(channel.replace('/hover/','/default/'))!.variants?.appearance?.light)).not.toContain('colors/roles/success/500')
},180000)
