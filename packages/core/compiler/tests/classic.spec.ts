import {it,expect} from 'vitest'
import {initialize,readRegistry,prepareRegistry,resolvePackage,webFiles} from '../src'
import {metaColors,saveKeyColors} from '../src/editor/metaColors'
import {flatten} from '../src/editor/dtcg/graph'
import {resolveNames} from '../src/editor/dtcg/naming'
import {SURFACE_MODEL_ROOT} from '../src/semanticPath'

it('opts into Classic without changing historical pins or requiring a Link Meta color',()=>{
 const {config}=initialize({revision:50})
 const path=SURFACE_MODEL_ROOT+'/intent/action-link'
 expect(config.themes.revision?.version).toBe(50)
 expect(config.themes.surfaceBases!.defaults![path]).toBe('theme/default/meta/color/action')
 expect(metaColors(config).map(r=>r.name)).not.toContain('action-link')
 saveKeyColors(config,[...metaColors(config),{name:'action-link',light:'accent/200',dark:'accent/600'}])
 const reopened=initialize({draft:{version:2,config:JSON.parse(JSON.stringify(config))}}).config
 expect(metaColors(reopened).find(r=>r.name==='action-link')?.dark).toBe('accent/600')
 expect(initialize({revision:49}).config.themes.surfaceBases!.defaults![path]).toMatch(/action-link$/)
 expect(initialize({}).config.themes.revision).toBeUndefined()
},60000)

it('shares the Classic owner graph across the registry, Web and DTCG',()=>{
 const registry=readRegistry(initialize({revision:50}).config)
 expect(registry.coreVersion).toBe(50)
 const ids=registry.tokens.map(t=>t.metadata.id)
 expect(ids.filter(id=>id.includes('/controlSurface/')&&/border[A-Z]/.test(id))).toEqual([])
 expect(ids.filter(id=>id.startsWith('theme/default/archetypes/feedback/'))).toHaveLength(28)
 expect(ids.some(id=>id.includes('cardSurface/intent/item/'))).toBe(false)
 expect(ids.filter(id=>id.includes('/itemSurface/')&&id.endsWith('/background'))).toHaveLength(18)
 expect(ids.filter(id=>id.includes('/cardSurface/')&&id.endsWith('/foregroundLow'))).toHaveLength(162)
 const names=resolveNames(registry.tokens,{prefix:'alma'}).byId
 const web=webFiles(registry,{prefix:'alma'},{semantic:true,foundations:true,themes:true,recipes:true,components:true,overrides:false})
 const prepared=prepareRegistry(registry,{prefix:'alma'})
 for(const appearance of registry.axes.appearance.contexts){
  const doc=flatten(resolvePackage(prepared,{appearance}))
  for(const [id,name] of names)if(/\/(itemSurface|cardSurface|inputSurface|feedback)\//.test(id))expect(doc.has(name),id).toBe(true)
 }
 expect(web['themes.css']).toContain('feedback-error-border-focused')
},120000)

import {appliedField,feedbackStatuses,validationPattern,validatePattern,feedbackChannels,fieldStates,type AppliedGroup} from '../src/editor/validationPattern'
import {previewClassicMigration} from '../src'

it('uses the same typed Validation source for linked and mixed destinations',()=>{
 const {config}=initialize({revision:50})
 const pattern=validationPattern(config)
 const input=config.themes.revision!.input!
 const rule={light:'danger/400',dark:'danger/700',opacityRef:'opacity/0'}
 const groups:Partial<Record<typeof feedbackStatuses[number],AppliedGroup>>={}
 input.assignments={inverse:{transparent:groups}}
 for(const status of feedbackStatuses){
  const source=pattern[status]!
  groups[status]={
   fill:{source:'shared'},value:{source:'local',local:{default:rule}},
   boundary:{source:'shared',overrides:{hover:rule}},
  }
  const selected=(key:'fill'|'value'|'boundary'|'message',state:typeof fieldStates[number])=>
    appliedField(config,'inverse','transparent',status,key,state)
  expect(selected('boundary','hover').paint).toBe(rule)
  expect(selected('value','pressed').paint).toBe(rule)
  expect(selected('fill','focused').id).toContain('/state/default/background')
  expect(selected('boundary','pressed').id).toContain('/state/default/border')
  expect(selected('message','disabled').origin).toBe('disabled')
  const link=selected('fill','hover').id
  source.background.hover!.light='neutral/500'
  expect(selected('fill','hover').id).toBe(link)
  expect(selected('fill','hover').id).toContain('/'+status+'/state/hover/background')
  expect(selected('value','hover').paint).toEqual(rule)
  delete groups[status]!.boundary!.source
  expect(selected('boundary','hover').origin).toBe('overridden')
  delete groups[status]!.boundary!.overrides
  expect(selected('boundary','hover').origin).toBe('inherited')
  expect(selected('boundary','hover').id).toContain('/state/hover/border')
  groups[status]!.boundary={source:'off'}
  expect(selected('boundary','hover').id).toBeUndefined()
  validatePattern(config)
  groups[status]!.boundary={source:'shared',channel:'foreground'}
  expect(()=>validatePattern(config)).toThrow(/Incompatible/)
  delete groups[status]!.boundary
  expect(feedbackChannels.map(c=>Object.keys(source[c]).length)).toEqual([3,1,3])
 }
 const restored=initialize({draft:{version:2,config:JSON.parse(JSON.stringify(config))}}).config
 expect(validationPattern(restored)).toEqual(pattern)
 expect(restored.themes.revision?.input).toEqual(input)
 delete pattern.error!.border.hover
 expect(()=>validatePattern(config)).toThrow(/Missing/)
},60000)

it('keeps migration explicit, reversible and lossless for Item sources',()=>{
 const {config}=initialize({revision:49})
 const before=structuredClone(config)
 const plan=previewClassicMigration(config)
 expect(plan.conflicts).toEqual([])
 expect(plan.candidate?.themes.revision?.version).toBe(50)
 expect(plan.changes.filter(s=>s.includes('itemSurface/'))).toHaveLength(504)
 expect(metaColors(plan.candidate!).find(r=>r.name==='action-link')).toEqual(metaColors(config).find(r=>r.name==='action-link'))
 expect(config).toEqual(before)
 config.themes.revision!.borderBindings={button:'low'}
 expect(previewClassicMigration(config).candidate).toBeUndefined()
},120000)

it('keeps a local linked edge on the current fill, including opacity and zero shifts',()=>{
 const {config}=initialize({revision:50})
 const group:AppliedGroup={
  fill:{source:'local',local:{default:{light:'danger/500',dark:'danger/500',opacityRef:'opacity/80'}},shifts:{hover:1,pressed:0}},
  boundary:{source:'fill'},
 }
 config.themes.revision!.input!.assignments={neutral:{solid:{error:group}}}
 const read=(part:'boundary'|'fill',state:'default'|'hover'|'pressed')=>appliedField(config,'neutral','solid','error',part,state)
 validatePattern(config)
 expect(read('boundary','hover').paint).toEqual({light:'danger/600',dark:'danger/400',opacityRef:'opacity/80'})
 expect(read('boundary','pressed').paint).toEqual(read('fill','default').paint)
 group.boundary!.overrides={hover:{light:'danger/800',dark:'danger/200'}}
 expect(read('boundary','hover').paint?.light).toBe('danger/800')
 delete group.boundary!.overrides
 expect(read('boundary','hover').id).toBe(read('fill','hover').id)
 group.fill={source:'off'}
 expect(()=>read('boundary','hover')).toThrow(/Unresolved/)
 group.fill={source:'fill'}
 expect(()=>validatePattern(config)).toThrow(/Fill can only/)
},60000)

import {semanticAxes} from '../src/semanticPath'
import {contrastRegistry} from '../src/editor/contrast'
it('recognizes the field and row interaction axes before applying the existing inactive policy',()=>{
 for(const owner of ['itemSurface','inputSurface']){
   for(const state of fieldStates){
     const root='theme/default/archetypes/'+owner+'/intent/neutral/treatment/outline/state/'+state+'/'
     const tokens=['background','border','foreground'].map(channel=>({id:root+channel,label:channel,light:'neutral/600',dark:'neutral/200'}))
     expect(semanticAxes(tokens[0].id)).toMatchObject({intent:'neutral',treatment:'outline',state})
     const pairs=contrastRegistry(tokens).pairs.filter(p=>p.foreground.startsWith(root))
     expect(pairs.map(p=>p.kind).sort()).toEqual(['nonText','text'])
     for(const pair of pairs)expect(pair.inactive).toBe(state==='disabled')
   }
 }
})

it('validates feedback opacity against the active foundation before committing an edit',()=>{
 const {config}=initialize({revision:51})
 const shared=validationPattern(config).error!.background.default!
 const exception={light:'danger/600',dark:'danger/300',opacityRef:'opacity/80'}
 const local={...exception}
 config.themes.revision!.input!.assignments={neutral:{outline:{error:{
   fill:{source:'local',local:{default:local}},boundary:{overrides:{hover:exception}},
 }}}}
 for(const paint of [shared,local,exception]){
   paint.opacityRef='opacity/0'
   validatePattern(config)
   for(const bad of ['danger/600','opacity/999','',false]){
     Object.assign(paint,{opacityRef:bad})
     expect(()=>validatePattern(config)).toThrow(/Invalid Validation opacity .*error/)
   }
   paint.opacityRef='opacity/80'
 }
 validatePattern(config)
},60000)

import {buildTheme} from '../src'
import {feedbackId,inputSurfaceRoot} from '../src/editor/validationPattern'

it('checks supporting text against Page and inherited value ink against the actual interaction fill',()=>{
  const {config}=initialize({revision:51})
  const status=validationPattern(config).warning!
  expect(status.foreground.default!.light).toBe('warning/800')
  expect(status.border.default!.light).toBe('warning/800')
  expect(appliedField(config,'neutral','outline','warning','boundary','pressed').id)
    .toBe(feedbackId('warning','border','default'))
  const inverse=inputSurfaceRoot+'intent/inverse/treatment/solid/state/'
  const page='theme/default/archetypes/layout/page/background'
  const {contrast,generated}=buildTheme(config,'light')
  const pairs=contrast.filter(p=>p.mode==='light')
  for(const foreground of [inverse+'default/foregroundSubtle',feedbackId('warning','foreground','default')]){
    expect(pairs.filter(p=>p.foreground===foreground)).toMatchObject([{background:page,status:'pass'}])
  }
  for(const channel of ['foreground','foregroundPlaceholder']){
    const ink=pairs.filter(p=>p.foreground===inverse+'default/'+channel)
    expect(ink.map(p=>p.background).sort()).toEqual(fieldStates.filter(s=>s!=='disabled').map(s=>inverse+s+'/background').sort())
    expect(ink.every(p=>p.status==='pass')).toBe(true)
  }
  const legacy=contrastRegistry(generated.canonicalTheme,undefined,50).pairs
  expect(legacy.find(p=>p.foreground===inverse+'default/foregroundSubtle')?.background).toBe(inverse+'default/background')
  status.foreground.default!.light='warning/700'
  const reopened=initialize({draft:{version:2,config:JSON.parse(JSON.stringify(config))}}).config
  expect(validationPattern(reopened).warning!.foreground.default!.light).toBe('warning/700')
  expect(buildTheme(reopened,'light').contrast).toContainEqual(expect.objectContaining({
    foreground:feedbackId('warning','foreground','default'),background:page,mode:'light',status:'fail',
  }))
},90000)
