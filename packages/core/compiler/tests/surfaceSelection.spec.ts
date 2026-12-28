import {paintPalette} from '../src/editor/projectPaint'
import {expect,it} from 'vitest'
import {availableSurface,buildTheme,controlPaintState,initialize,previewControlRow,readRegistry,reviewSurfaceSelection,
  validateSurfaces,type SurfaceSelection} from '../src'

const {config}=initialize({revision:51})
const control='controlSurface'
const owner=(selection:SurfaceSelection)=>{
 const next=structuredClone(config)
 next.themes.revision!.surfaces={controlSurface:selection}
 return next
}
it('resolves Studio paint from the independent source without losing the focus event',()=>{
 const ids:string[]=[]
 const result=paintPalette(id=>{ids.push(id);return {r:1,g:1,b:1,a:1}},'light',config.themes.revision)
 expect(ids.some(id=>id.includes('/focused/'))).toBe(false)
 expect(ids.filter(id=>id.endsWith('/selected/background'))).toHaveLength(2)
 expect(result['focused-background']).toBe(result['selected-background'])
})
const root='theme/default/archetypes/controlSurface/intent/neutral/treatment/solid/state/'
it('keeps the supported inventory and checks explicit axes on the opt-in pin',()=>{
 const {active,supported,treatments}=availableSurface(config,control)
 expect(active).toEqual(['action','neutral','accent','danger','success','warning','info','inverse'])
 expect(supported).toContain('custom')
 expect(treatments).toEqual(['solid','outline'])
 for(const selection of [{intents:[]},{intents:['neutral','neutral']},{intents:['unknown']},{intents:['neutral']},{treatments:['outline']}] as SurfaceSelection[])
   expect(()=>validateSurfaces(owner(selection))).toThrow()
 const custom=owner({intents:['neutral','accent','premium']})
 custom.themes.extended.archetypes={controlSurface:[{operation:'add',id:'intent-premium',name:'premium',base:'neutral'}]}
 expect(availableSurface(custom,control).active).toContain('premium')
 validateSurfaces(custom)
 expect(availableSurface(config,control).active).toEqual(active)
})
it('reviews replacements without mutating the source and retains the approval on reactivation',()=>{
 const selection:SurfaceSelection={intents:['neutral'],treatments:['solid']}
 const plan=(replacement?:string)=>reviewSurfaceSelection({config},control,selection,replacement)
 expect(plan().conflicts.join()).toContain('accent')
 const candidate=plan('neutral').candidate!
 expect(candidate).toBeDefined()
 expect(config.themes.revision!.surfaces).toBeUndefined()
 const restored=reviewSurfaceSelection({config:candidate},control,{}).candidate!
 expect(restored.themes.revision!.surfaces?.controlSurface?.selectionIntent).toBe('neutral')
 expect(availableSurface(restored,control)).toEqual(availableSurface(config,control))
},90000)
it('resolves chains, rejects invalid state links and keeps local bindings through reactivation and reopen',()=>{
 const aliases=buildTheme(config,'light').generated.canonicalTheme
 const link=(value:typeof config,state:'hover'|'focused'|'selected',action:Parameters<typeof previewControlRow>[4])=>
   previewControlRow(value,'neutral','solid',state,action,aliases)
 const source=(value:typeof config)=>controlPaintState(value.themes.revision!,'neutral','solid','focused')
 expect(source(config)).toBe('selected')
 const chain=link(config,'selected','hover')
 expect(source(chain)).toBe('hover')
 expect(()=>link(chain,'hover','focused')).toThrow(/Cyclic/)
 expect(()=>link(config,'focused','focused')).toThrow()
 expect(()=>previewControlRow(config,'neutral','solid','focused','independent',[])).toThrow(/Missing/)
 const separate=link(config,'focused','independent')
 expect(source(separate)).toBe('focused')
 const mappings=separate.themes.revision!.relative!
 expect(mappings[root+'focused/background']).toBeDefined()
 mappings[root+'focused/background'].light={mode:'manual',ref:'accent/600',opacityRef:'opacity/80'}
 const dormant=link(separate,'focused','inherit')
 const reopened=initialize({draft:{version:2,config:JSON.parse(JSON.stringify(dormant))}}).config
 expect(source(reopened)).toBe('selected')
 const again=link(reopened,'focused','independent')
 expect(again.themes.revision!.relative).toEqual(mappings)
 expect(source(link(again,'focused','reset'))).toBe('selected')
 const paint=(value:typeof config)=>buildTheme(value,'light').generated.canonicalTheme.find(row=>row.id===root+'focused/background')
 expect(paint(reopened)).toBeUndefined()
 expect(paint(again)?.light).toEqual('accent/600')
},90000)
it('emits independent channels only and preserves Focus recipe behavior across alternating systems',()=>{
 const paint=(next:typeof config)=>{
   const registry=readRegistry(next)
   const controls=registry.tokens.filter(t=>t.metadata.owner===control)
   const button=registry.componentRecipes!.find(row=>row.id==='Button')!
   expect(button.styles.compoundVariants!.find(v=>v.when.state==='focused')!.set.root.background).toMatchObject({token:expect.stringContaining('/selected/')})
   return controls.map(t=>t.metadata.id)
 }
 const both=paint(config)
 expect(both).toHaveLength(240)
 expect(both.some(id=>id.includes('/focused/'))).toBe(false)
 const compact=owner({intents:['neutral','action','accent','inverse']})
 expect(paint(compact)).toHaveLength(120)
 expect(paint(config)).toEqual(both)
},120000)

it('keeps inactive field and card links editable, and validates broken targets on restoration',()=>{
 const next=owner({})
 const revision=next.themes.revision!
 const card='theme/default/archetypes/cardSurface/intent/accent/treatment/solid/state/default/background'
 const input='theme/default/archetypes/inputSurface/intent/inverse/treatment/solid/state/default/background'
 revision.surfaces={cardSurface:{intents:['neutral','panel']},inputSurface:{intents:['neutral']}}
 revision.relative={
   [card]:{light:{mode:'manual',ref:'neutral/200'}},
   [input]:{light:{mode:'manual',ref:'missing/200'}}
 }
 const dormant=readRegistry(next).tokens.map(t=>t.metadata.id)
 expect(dormant).not.toContain(card)
 expect(dormant).not.toContain(input)
 const blocked=reviewSurfaceSelection({config:next},'inputSurface',{})
 expect(blocked.candidate).toBeUndefined()
 expect(blocked.conflicts.join()).toContain('missing/200')
 const restored=reviewSurfaceSelection({config:next},'cardSurface',{}).candidate!
 expect(restored.themes.revision?.relative).toEqual(revision.relative)
 expect(buildTheme(restored,'light').generated.canonicalTheme.find(t=>t.id===card)?.light).toBe('neutral/200')
},90000)

it('generates five field states on all active treatments even when controls inherit Focus',()=>{
 const next=owner({treatments:['solid']})
 next.themes.revision!.input!.intents={debug:'info'}
 const reg=readRegistry(next)
 const ids=reg.tokens.map(t=>t.metadata.id)
 expect(ids.filter(id=>id.includes('/inputSurface/intent/debug/'))).toHaveLength(63)
 expect(ids.some(id=>id.includes('/inputSurface/intent/debug/treatment/transparent/state/focused/'))).toBe(true)
 expect(ids.some(id=>id.includes('/inputSurface/')&&id.includes('/state/selected/'))).toBe(false)
 expect(ids.some(id=>id.includes('/controlSurface/intent/input-debug/'))).toBe(false)
 expect(ids.some(id=>id.includes('/controlSurface/')&&id.includes('/state/focused/'))).toBe(false)
},90000)

it('invalidates both axes on one editable object in both orders and leaves its sibling unchanged',()=>{
 const sibling=owner({treatments:['solid']})
 const baseline=JSON.stringify(sibling)
 const render=(next:typeof config)=>{
   const {generated}=buildTheme(next,'light')
   return generated.canonicalTheme.filter(t=>t.id.includes('/controlSurface/')).map(t=>[t.id,t.light,t.dark])
 }
 const compact=render(sibling)
 const full=render(config)
 const next=structuredClone(config)
 next.themes.revision!.surfaces={controlSurface:{treatments:['solid']}}
 expect(render(next)).toEqual(compact)
 next.themes.revision!.surfaces={controlSurface:{states:{focused:{independent:true}}}}
 const independent=render(next)
 expect(independent).toHaveLength(288)
 expect(render(sibling)).toEqual(compact)
 const copy=initialize({draft:{version:2,config:JSON.parse(JSON.stringify(next))}}).config
 expect(render(copy)).toEqual(independent)
 delete next.themes.revision!.surfaces
 expect(render(next)).toEqual(full)
 expect(JSON.stringify(sibling)).toBe(baseline)
},120000)
