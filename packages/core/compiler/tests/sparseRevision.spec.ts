import {projectPalettes,projectCss} from '../src/editor/projectPaint'
import {expect,it} from 'vitest'
import {extendedDocument,stageDocument,tokenQuery,initialize,surfaceContracts,previewSparseMigration,generateTokenDocument,readRegistry,
  resolvePackage,prepareRegistry,productArtifact,exportTokenDocument,importTokenDocument} from '../src'
import {validateDocument} from '../src/editor/dtcg/validator'
import {flatten} from '../src/editor/dtcg/graph'
import {metaColors} from '../src/editor/metaColors'
import {validateSurfacePath} from '../src/editor/surfaceContract'

const root='theme/default/archetypes/'
const card=root+'cardSurface/intent/'
const control=root+'controlSurface/intent/'

it('reviews every converted slot, state and resolved appearance before replacing the source pin',()=>{
  const {config}=initialize({revision:46})
  const original=structuredClone(config)
  const result=previewSparseMigration(config)
  expect(result.conflicts).toEqual([])
  expect(result.inventory?.bindings).toHaveLength(132)
  expect(result.inventory?.states).toHaveLength(30)
  expect(result.inventory?.bindings.filter(id=>id.includes('/input/'))).toHaveLength(26)
  expect(config).toEqual(original)
  const next=result.candidate!
  expect(projectPalettes(next)).toEqual(projectPalettes(config))
  expect(projectCss(next.settings!.interaction!,undefined,'alma',next.themes.revision)).toContain('[data-button-intent="neutral"]')
  const local=next.themes.default!.bindings!.filter(t=>t.id.startsWith('theme/default/composed/card/'))
  expect(local).toHaveLength(3)
  expect(local.find(t=>t.id.endsWith('/background'))?.light).toBe('neutral/50')
  const doc=generateTokenDocument(next)
  expect(doc.issues.filter(i=>i.severity==='error')).toEqual([])
  expect(doc.theme.find(t=>t.id==='theme/default/composed/card/background')?.light.opacityRef).toBe('opacity/80')
  expect(doc.recipes.find(t=>t.owner==='card')?.mapping.surface).toContain('/treatment/solid/')
  expect(doc.theme.find(t=>t.id===card+'neutral/treatment/solid/state/default/background')?.light.colorRef).toBe('neutral/600')
  expect(doc.theme.some(t=>t.id.startsWith(control+'action/')||t.id.includes('/prominence/')||t.id.includes('/treatment/subtle/'))).toBe(false)
  expect(doc.componentRecipes.find(t=>t.id==='Button')?.styles.defaults.intent).toBe('neutral')
  expect(doc.componentRecipes.find(t=>t.id==='InteractiveCard')?.styles.defaults.intent).toBe('item')
  const retired=structuredClone(config)
  retired.themes.surfaceBases!.defaults!['theme/default/models/surface/intent/neutral']='theme/default/meta/color/accent'
  expect(previewSparseMigration(retired).conflicts.join(' ')).toContain('Review retired Neutral base')
  const binding=config.themes.default!.bindings!.find(t=>t.id.includes('/treatment/subtle/'))!
  binding.light='warning/200'
  const conflict=previewSparseMigration(config)
  expect(conflict.candidate).toBeUndefined()
  expect(conflict.conflicts.join()).toContain(binding.id)
  expect(binding.light).toBe('warning/200')
},180000)

it('retains Material as a facet while materializing only applicable Card states across appearances',()=>{
  const {config}=initialize({revision:47})
  const {controlSurface,cardSurface}=surfaceContracts(config)!
  expect(cardSurface.axes).toEqual(['intent','treatment','material','state'])
  expect(cardSurface.treatments).toEqual(['solid','outline','transparent'])
  expect(cardSurface.intents).toEqual(expect.arrayContaining(['neutral','panel','item']))
  expect(controlSurface.intents).toEqual(expect.arrayContaining(['neutral','action-inverse','action-link','action-material','action-contrast']))
  expect(controlSurface.intents).not.toContain('action')
  expect(controlSurface).not.toHaveProperty('prominence')
  expect(()=>validateSurfacePath(card+'panel/treatment/solid/state/hover/background',config.themes.revision!)).toThrow()
  const registry=readRegistry(config)
  const ids=registry.tokens.map(row=>row.metadata.id).filter(path=>path.startsWith(card))
  expect(ids.length).toBeLessThanOrEqual(448)
  expect(ids).toContain(card+'item/treatment/transparent/state/disabled/borderHigh')
  expect(ids.every(path=>!path.includes('/material/')&&(path.startsWith(card+'item/')||path.includes('/state/default/')))).toBe(true)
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
  const path=card+'item/treatment/transparent/state/disabled/borderHigh'
  expect(query({id:path})).toMatchObject({metadata:{id:path}})
  expect(()=>query({write:true})).toThrow()
  const pruned=productArtifact(registry,{mode:'optimized'})
  expect(pruned.registry.tokens.filter(t=>t.metadata.id.startsWith(card))).toHaveLength(ids.length)
  const restored=importTokenDocument(exportTokenDocument(config))
  expect(restored.themes.revision?.version).toBe(47)
  expect(generateTokenDocument(restored).theme).toEqual(generateTokenDocument(config).theme)
},180000)

it('resolves inherited and manual Action inverse and checks typed channel dependencies',()=>{
  const {config}=initialize({revision:47})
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
