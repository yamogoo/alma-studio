import {application} from '../src/editor/workbench/product/contracts/application'
import {paintPalette} from '../src/editor/projectPaint'
import {expect,it} from 'vitest'
import {definition,emptyProduct,intentDefinitions,availableSurface,buildTheme,controlPaintState,initialize,previewControlRow,readRegistry,reviewSurfaceSelection,
  validateSurfaces,type SurfaceSelection} from '../src'

const {config}=initialize({revision:52})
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
 expect(both).toHaveLength(80*7)
 expect(both.some(id=>id.includes('/focused/'))).toBe(false)
 const compact=owner({intents:['neutral','action','accent','inverse']})
 expect(paint(compact)).toHaveLength(40*7)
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
 expect(ids.filter(id=>id.includes('/inputSurface/intent/debug/'))).toHaveLength(3*(5*6+2*3))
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
 expect(independent).toHaveLength(96*7)
 expect(render(sibling)).toEqual(compact)
 const copy=initialize({draft:{version:2,config:JSON.parse(JSON.stringify(next))}}).config
 expect(render(copy)).toEqual(independent)
 delete next.themes.revision!.surfaces
 expect(render(next)).toEqual(full)
 expect(JSON.stringify(sibling)).toBe(baseline)
},120000)

it('reports scoped ProductDS consumers, including inherited facets, overrides and stable intent IDs',()=>{
 const product=emptyProduct()
 const stable=intentDefinitions(config,control).find(row=>row.name==='inverse')!.id
 product.intents={button:{supported:[stable],defaultIntent:stable}}
 const def=definition('bar','Toolbar',[
   {id:'cta',name:'Action',component:'button'},
   {id:'field',name:'Field',component:'input',settings:{intent:'inverse'}},
   {id:'other',name:'Notice',component:'alert',settings:{intent:'inverse'}}
 ])
 def.facets.look={target:'cta.intent',name:'look',choices:['neutral','inverse'],initial:'inverse'}
 def.bindings['cta.intent']={source:'look',map:[{from:'neutral',to:'neutral'},{from:'inverse',to:'inverse'}]}
 def.locks['cta.intent']='binding'
 def.usages=[{id:'basic',title:'Basic',purpose:'Demo',examples:[{id:'one',definitionId:'bar',call:{
    props:{look:'inverse'},slots:{end:[{id:'child',component:'button',props:{intent:'inverse'}}]}
 }}]}]
 def.screenId='toolbar'
 const app=application('demo','Demo',[def])
 app.scenarios.push({id:'sample',name:'Sample',schemaVersion:1,props:{look:'inverse'}})
 product.applications={demo:app}
 product.extends={id:'parent',revision:'51',defaults:{input:{intent:'inverse'}},definitions:{bar:def},overrides:{}}
 product.overrides.bar={'cta.intent':'inverse','field.intent':'inverse'}
 const original=JSON.stringify(product)
 const selection={intents:availableSurface(config,control).active.filter(id=>id!=='inverse')}
 const review=reviewSurfaceSelection({config,products:[product]},control,selection)
 const issues=review.conflicts.join('\n')
 expect(issues).toContain('button.defaultIntent')
 expect(issues).toContain('button.supported')
 expect(issues).toContain('facets.look.choices')
 expect(issues).toContain('bindings.cta.intent.map')
 expect(issues).toContain('applications.demo.scenarios.0.props.look')
 expect(issues).toContain('examples.0.call.props.look')
 expect(issues).toContain('slots.end.0.props.intent')
 expect(issues).toContain('overrides.bar.cta.intent')
 expect(issues).not.toMatch(/field.intent|parts.[12].settings|defaults.input/)
 expect(review.candidate).toBeUndefined()
 expect(JSON.stringify(product)).toBe(original)
 const other=emptyProduct()
 other.defaults.input={intent:'inverse'}
 expect(reviewSurfaceSelection({config,products:[other]},control,selection).candidate).toBeDefined()
},60000)

it('respects protected Low paint when changing visual ownership',()=>{
 const next=owner({})
 const key='theme/default/models/surface/intent/neutral/treatment/solid/prominence/low/state/hover/background'
 next.themes.surfaceModel!.protectedSources={[key]:{dark:'Locked'}}
 expect(()=>previewControlRow(next,'neutral','solid','hover','inherit',[])).toThrow('Protected paint')
 expect(next.themes.revision!.surfaces!.controlSurface!.rows).toBeUndefined()
})

it('keeps the field seed available when the matching control is deactivated',()=>{
 const project=owner({})
 project.themes.revision!.input!.intents={local:'info'}
 const intents=availableSurface(project,control).active.filter(id=>id!=='info')
 const plan=reviewSurfaceSelection({config:project},control,{intents})
 expect(plan.conflicts).toEqual([])
 const tokens=readRegistry(plan.candidate!).tokens.map(t=>t.metadata.id)
 expect(tokens.some(id=>id.includes('/inputSurface/intent/local/'))).toBe(true)
 expect(tokens.some(id=>id.includes('/controlSurface/intent/info/'))).toBe(false)
},60000)

it('initializes only unowned appearances when Focus first becomes independent',()=>{
 const next=owner({})
 const id=root+'focused/background'
 const key=id.replace('archetypes/controlSurface','models/surface').replace('/state/','/prominence/low/state/')
 next.themes.stateOverrides={[key]:{light:'info/500',dark:'neutral/600',lightOrigin:'user',darkOrigin:'auto'}}
 const aliases=buildTheme(next,'light').generated.canonicalTheme
 const changed=previewControlRow(next,'neutral','solid','focused','independent',aliases)
 expect(changed.themes.revision!.relative![id].light).toBeUndefined()
 expect(changed.themes.revision!.relative![id].dark).toBeDefined()
 expect(changed.themes.stateOverrides).toEqual(next.themes.stateOverrides)
},60000)

it('restores only supported implicit opacity roots without removing authored data',()=>{
 const next=owner({treatments:['solid']})
 const reopen=()=>initialize({draft:{version:2,config:JSON.parse(JSON.stringify(next))}}).config
 expect(reopen().opacity).toEqual(next.opacity)
 const explicit={id:'opacity/surface/treatment/subtle/state/default/root',reference:'opacity/80'}
 next.opacity.push(explicit)
 expect(reopen().opacity).toEqual(next.opacity)
},30000)

it('reviews projected choices and dynamic screen state through their actual part owner',()=>{
 const product=emptyProduct()
 const def=definition('toolbar','Toolbar',[
   {id:'button',name:'Action',component:'button'},
   {id:'query',name:'Search',component:'input'},
 ])
 def.facets.enabled={name:'enabled',choices:[true,false],initial:false,projectionInput:true}
 def.projections={
   emphasize:{source:'enabled',target:'button.intent',value:'inverse'},
   search:{source:'enabled',target:'query.intent',value:'inverse'},
 }
 def.facets.edge={name:'edge',target:'button.treatment',choices:['outline','solid'],initial:'solid'}
 def.screenId='toolbar'
 product.definitions[def.id]=def
 const app=application('demo','Demo',[def])
 app.schema.fields=[{id:'style',name:'style',source:{type:'enum',choices:['outline','solid'],initial:'outline'}},
   {id:'unrelated',name:'unrelated',source:{type:'string',initial:'outline'}}]
 app.bindings.push({screen:def.id,property:'edge',direction:'read',field:'style'})
 app.scenarios.push({id:'example',name:'Example',schemaVersion:1,state:[{field:'style',op:'set',value:'outline'}]})
 app.actions.push({screen:def.id,id:'reset',event:'reset',patches:[{field:'style',op:'set',value:'outline'}]})
 product.applications={demo:app}
 const before=JSON.stringify(product)
 const current=availableSurface(config,control)
 const review=reviewSurfaceSelection({config,products:[product]},control,{
   intents:current.active.filter(name=>name!=='inverse'),treatments:['solid'],
 })
 const issues=review.conflicts.join('\n')
 expect(issues).toContain('projections.emphasize.value')
 expect(issues).not.toContain('projections.search')
 expect(issues).toContain('schema.fields.0.source.initial')
 expect(issues).toContain('scenarios.0.state.0.value')
 expect(issues).toContain('actions.0.patches.0.value')
 expect(issues).not.toContain('schema.fields.1')
 expect(review.candidate).toBeUndefined()
 expect(JSON.stringify(product)).toBe(before)
},60000)
