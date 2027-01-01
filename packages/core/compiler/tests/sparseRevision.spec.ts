import {upgradeSurfaces} from '../src/editor/sparseMigration'
import {expect,it} from 'vitest'
import {extendedDocument,stageDocument,tokenQuery,initialize,surfaceContracts,generateTokenDocument,readRegistry,
  resolvePackage,prepareRegistry,productArtifact,exportTokenDocument,importTokenDocument} from '../src'
import {validateDocument} from '../src/editor/dtcg/validator'
import {flatten} from '../src/editor/dtcg/graph'
import {metaColors} from '../src/editor/metaColors'
import {validateSurfacePath} from '../src/editor/surfaceContract'

const root='theme/default/archetypes/'
const card=root+'cardSurface/intent/'
const control=root+'controlSurface/intent/'

it('does not rewrite palettes, recipes or authored references on reopen',()=>{
  const {config}=initialize({})
  const before=structuredClone(config)
  const restored=initialize({draft:{version:2,config}}).config
  expect(config).toEqual(before)
  expect(restored.colors).toEqual(before.colors)
  expect(restored.components).toEqual(before.components)
  expect(restored.themes).toEqual(before.themes)
},60000)

it('retains Material as a facet while materializing only applicable Card states across appearances',()=>{
  const {config}=initialize({})
  const {controlSurface,cardSurface}=surfaceContracts(config)!
  expect(cardSurface.axes).toEqual(['intent','treatment','material','state'])
  expect(cardSurface.treatments).toEqual(['solid','outline','transparent'])
  expect(cardSurface.intents).toEqual(expect.arrayContaining(['neutral','panel']))
  expect(controlSurface.intents).toEqual(expect.arrayContaining(['neutral','inverse','accent','danger','success','warning','info']))
  expect(controlSurface.intents).toContain('action')
  expect(controlSurface).not.toHaveProperty('prominence')
  expect(()=>validateSurfacePath(card+'panel/treatment/solid/state/hover/background',config.themes.revision!)).not.toThrow()
  const registry=readRegistry(config)
  const ids=registry.tokens.map(row=>row.metadata.id).filter(path=>path.startsWith(card))
  // Core 53 has six physical channels per Card state. Material stays a facet.
  const channels=['background','foreground','foregroundLow','border','borderLow','borderHigh']
  const expected=cardSurface.intents.flatMap(intent=>cardSurface.treatments.flatMap(treatment=>
    cardSurface.statesByIntent![intent].flatMap(state=>channels.map(channel=>
      card+intent+'/treatment/'+treatment+'/state/'+state+'/'+channel))))
  expect(expected).toHaveLength(9*3*6*6)
  expect([...ids].sort()).toEqual(expected.sort())
  expect(ids).toContain(card+'panel/treatment/transparent/state/disabled/borderHigh')
  expect(ids.every(path=>!path.includes('/material/')&&path.includes('/state/'))).toBe(true)
  const pkg=prepareRegistry(registry,{prefix:'alma'})
  let schema:unknown
  for(const appearance of registry.axes.appearance.contexts){
    const document=resolvePackage(pkg,{appearance})
    expect(validateDocument(document)).toEqual([])
    const fields=[...flatten(document)].map(([key,token])=>[key,token.$type]).sort()
    schema??=fields
    expect(fields).toEqual(schema)
  }
  const context={appearance:'light'}
  const extended=extendedDocument(pkg,context)
  const imported=stageDocument(JSON.parse(JSON.stringify(extended)),registry)
  expect(imported.issues).toEqual([])
  expect(imported.rows.length).toBe(registry.tokens.length)
  expect(imported.document).toEqual(extended)
  const query=tokenQuery(pkg,context)
  const path=card+'panel/treatment/transparent/state/disabled/borderHigh'
  expect(query({id:path})).toMatchObject({metadata:{id:path}})
  expect(()=>query({write:true})).toThrow()
  const pruned=productArtifact(registry,{mode:'optimized'})
  expect(pruned.registry.tokens.filter(t=>t.metadata.id.startsWith(card))).toHaveLength(ids.length)
  const restored=importTokenDocument(exportTokenDocument(config))
  expect(restored.themes.revision?.version).toBe(53)
  expect(generateTokenDocument(restored).theme).toEqual(generateTokenDocument(config).theme)
},180000)

it('resolves inherited and manual Action inverse and checks typed channel dependencies',()=>{
  const {config}=initialize({})
  const revision=config.themes.revision!
  const colors=config.themes.default!.meta!.color!
  const inverse=()=>metaColors(config).find(t=>t.name==='action-inverse')!.light
  colors.action.light='action/300'
  expect(inverse()).toBe('action/700')
  revision.manualInverse={light:true}
  colors['action-inverse'].light='accent/900'
  expect(inverse()).toBe('accent/900')
  delete revision.manualInverse
  const page=root+'layout/page/background',view=root+'layout/view/primary/background'
  const basedOn=(ref:string)=>({mode:'basedOn' as const,ref,toneShift:1,opacityShift:-1})
  revision.relative={[view]:{light:basedOn(page)}}
  const doc=generateTokenDocument(config)
  const value=doc.theme.find(t=>t.id===view)!.light
  expect(value.colorRef).not.toBe(doc.theme.find(t=>t.id===page)!.light.colorRef)
  expect(value.opacityRef).toBeDefined()
  expect(doc.theme.find(t=>t.id===root+'icon/primary/foreground')!.light.colorRef).toBe(root+'text/primary/foreground')
  revision.relative[page]={light:basedOn(view)}
  expect(()=>generateTokenDocument(config)).toThrow(/Cyclic/)
  revision.relative[page]={light:basedOn('missing')}
  expect(()=>generateTokenDocument(config)).toThrow(/Invalid channel/)
},90000)

it('keeps the underlying opacity of a retained slot when its old semantic owner retires',()=>{
 const {config}=initialize({revision:46})
 const id='theme/default/control/button/trigger/treatment/solid/state/pressed/foreground'
 const source=config.themes.default!.bindings!.find(row=>row.id===id)!
 const role=config.opacity.find(row=>row.id==='opacity/surface/treatment/subtle/state/pressed/foreground')!
 source.lightOpacityRef=role.id
 const patches=config.themes.revision!.appearanceBindings??={}
 ;(patches['alma-frost-light']??={})[id]={colorRef:source.light,opacityRef:role.id}
 const before=structuredClone(config)
 const result=upgradeSurfaces(config,'new')
 expect(config).toEqual(before)
 expect(result.opacity.some(row=>row.id===role.id)).toBe(false)
 expect(result.themes.default!.bindings!.find(row=>row.id===id)?.lightOpacityRef).toBe(role.reference)
 expect(result.themes.revision!.appearanceBindings!['alma-frost-light'][id].opacityRef).toBe(role.reference)
},60000)
