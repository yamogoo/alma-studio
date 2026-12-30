import {it,expect} from 'vitest'
import {initialize,readRegistry,buildTheme,reviewSurfaceRetirement,applySurfaceDecisions,webFiles} from '../src'
import {writeAppearanceReference,resetAppearanceReference} from '../src/editor/tokenAuthoringMutations'

const base='theme/default/archetypes/'
const key=(owner:string,intent:string)=>base+owner+'/intent/'+intent+'/treatment/solid/state/default/'
const control=key('controlSurface','neutral')
const id=control+'borderSeparator'
const card=key('cardSurface','panel')
const medium=card+'borderMedium'
it('limits emphasis and divider channels to actual owners and preserves scalar Border',()=>{
 const registry=readRegistry(initialize({}).config)
 for(const [owner,n,levels] of [
  ['cardSurface',162,['','Low','High']],['itemSurface',18,['','Low','High']],
  ['inputSurface',30,['','Contrast','Low','Medium','High']],['controlSurface',80,['','Low','Medium','High','Separator']]
 ] as const){
  const paths=registry.tokens.map(t=>t.metadata.id).filter(p=>p.startsWith(base+owner+'/')&&/\/border\w*$/.test(p))
  expect(paths.length).toBe(n*levels.length)
  for(const name of levels)expect(paths.filter(p=>p.endsWith('/border'+name))).toHaveLength(n)
 }
 const css=webFiles(registry,{prefix:'alma'},{semantic:true,foundations:true,themes:true,recipes:true,components:true,overrides:true})['components/button.css']
 expect(css).toMatch(/--alma-control-divider:var\(--alma-[\w-]+border-?separator\)/)
},90000)
it('keeps state-local divider paint independent from fill, outer stroke and foreground on save and reset',()=>{
 const {config}=initialize({})
 const lookup=(c:typeof config)=>new Map(buildTheme(c,'light').generated.canonicalTheme.map(t=>[t.id,t]))
 const before=lookup(config)
 expect(before.get(id)?.light).toBe(control+'foreground')
 writeAppearanceReference(config,before.get(id)!,'light','neutral/600')
 config.themes.revision!.relative![id]!.light={mode:'manual',ref:'neutral/600',opacityRef:'opacity/80'}
 const copy=initialize({draft:{version:2,config:structuredClone(config)}}).config
 const next=lookup(copy)
 expect(next.get(id)?.light).toBe('neutral/600')
 expect(next.get(id)?.lightColorValue?.opacityRef).toBe('opacity/80')
 expect(next.get(id)?.dark).toBe(before.get(id)?.dark)
 for(const channel of ['background','border','foreground'])expect(next.get(control+channel)).toEqual(before.get(control+channel))
 resetAppearanceReference(copy,id,'light')
 expect(lookup(copy).get(id)?.light).toBe(control+'foreground')
},90000)
it('requires explicit destinations for archived Medium consumers and applies only to a validated copy',()=>{
 const {config}=initialize({})
 const revision=config.themes.revision!
 revision.relative={[medium]:{light:{mode:'manual',ref:'neutral/500'}},[id]:{dark:{mode:'manual',ref:medium}}}
 const scope={config}
 const original=structuredClone(scope)
 // A known retired preset entry must come from the supplied source inventory.
 const inventory=[{type:'color' as const,value:{alias:'neutral/500'},
   metadata:{id:medium,sourcePath:medium,owner:'cardSurface',archetype:'cardSurface',property:'borderMedium',
    intent:'panel',treatment:'solid',state:'default',category:'color' as const,layer:'archetype' as const,
    family:'appearance' as const,provenance:'generateTokenDocument.theme'},
   extensions:{'org.alma.border':{light:{channel:'medium'}}}}]
 expect(reviewSurfaceRetirement(scope,[]).uses.every(use=>use.kind==='review')).toBe(true)
 const plan=reviewSurfaceRetirement(scope,inventory)
 expect(plan.uses.map(u=>u.kind).sort()).toEqual(['reference','target'])
 for(const choice of [{},{[medium]:card+'borderLow'}])expect(()=>applySurfaceDecisions(scope,inventory,plan,choice)).toThrow()
 expect(scope).toEqual(original)
 const applied=applySurfaceDecisions(scope,inventory,plan,{[medium]:card+'border'})
 expect(applied.config.themes.revision!.relative![id]?.dark?.ref).toBe(card+'border')
 expect(applied.config.themes.revision!.relative![card+'border']).toEqual(revision.relative[medium])
 expect(scope).toEqual(original)
 revision.version=51 as typeof revision.version
 expect(()=>applySurfaceDecisions(scope,inventory,plan,{})).toThrow(/Unsupported Core/)
 expect(revision.version).toBe(51)
},120000)
