import {expect, it} from 'vitest'
import {applyConfiguration,initialize,intentDefinitions,intentRoleOptions,reviewExtensions,
  surfaceContracts,readRegistry,type IntentExtension} from '../src'
import {colorPrimitiveName} from '../src/editor/domain'

it('isolates Vue extension patches from Core surface contracts',()=>{
  const {config}=initialize({})
  const before=structuredClone(config)
  const palette=colorPrimitiveName(config.colors.sources[0].name)
  const effective=applyConfiguration(config,{extends:{roles:{promo:palette},tokens:{ink:{path:'color.role.promo.500'}}}})
  expect(config).toEqual(before)
  expect(effective.themes).toEqual(config.themes)
  expect(surfaceContracts(effective)).toEqual(surfaceContracts(config))
  expect(effective.colors).toEqual(config.colors)
},90000)

it('does not infer sparse intents from palette assignments, Vue names or additional sources',()=>{
  const {config}=initialize({})
  const before=surfaceContracts(config)
  config.colors.roles={...config.colors.roles,promo:'lime'}
  config.colors.sources.push({...config.colors.sources[0],role:'News',id:'news-id',name:'News'})
  expect(surfaceContracts(config)).toEqual(before)
  const owner='controlSurface'
  const options=intentRoleOptions(config,owner)
  expect(options).toContainEqual({id:'neutral',name:'neutral'})
  for(const roleRef of ['promo','news-id','action:link','none','']){
    expect(options.some(row=>row.id===roleRef)).toBe(false)
    const add={operation:'add',id:'intent-featured',name:'featured',base:'action'} as const
    for(const entry of [{...add,roleRef},{...add,bindings:{dark:{'solid.border':roleRef}}}]){
      config.themes.extended.archetypes={controlSurface:[entry]}
      expect(()=>intentDefinitions(config,owner)).toThrow(/Invalid Meta Color Role/)
    }
  }
},60000)

it.each(['controlSurface','cardSurface'] as const)('materializes only an explicitly selected %s extension',owner=>{
  const {config}=initialize({})
  const base=intentDefinitions(config,owner).find(row=>row.name==='neutral')!.id
  const entry:IntentExtension={operation:'add',id:'intent-featured',name:'featured',base,roleRef:'accent'}
  const {candidate,conflicts}=reviewExtensions({config},owner,[entry])
  expect(conflicts).toEqual([])
  expect(candidate!.themes.extended.archetypes?.[owner]).toEqual([entry])
  expect(config.themes.extended.archetypes).toBeUndefined()
  const registry=readRegistry(candidate!)
  const added=registry.tokens.filter(row=>row.metadata.id.includes('/intent/featured/'))
  // Core 53 owns derived control borders and owner-specific state sets.
  // Assert the entire neutral projection rather than a dense Cartesian product.
  expect(registry.coreVersion).toBe(53)
  const from='/'+owner+'/intent/neutral/'
  const expected=registry.tokens.map(row=>row.metadata.id).filter(id=>id.includes(from))
    .map(id=>id.replace(from,'/'+owner+'/intent/featured/'))
  expect(expected).toHaveLength(owner==='controlSurface'?70:108)
  expect(added.map(row=>row.metadata.id).sort()).toEqual(expected.sort())
  expect(added.every(row=>row.metadata.owner===owner)).toBe(true)
  expect(intentDefinitions(candidate!,owner).find(row=>row.name==='featured')).toMatchObject({roleRef:'accent',sourceId:base})
},120000)

it('reopens sparse bindings without seeding retired aliases or rewriting control slots',()=>{
  const {config}=initialize({})
  const reopen=(config:unknown)=>initialize({draft:{version:2,config:structuredClone(config)}}).config
  const first=reopen(config)
  expect(first.themes).toEqual(config.themes)
  expect(reopen(first).themes).toEqual(config.themes)
},60000)
