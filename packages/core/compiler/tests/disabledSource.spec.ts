import {expect,it} from 'vitest'
import {initialize,buildTheme,generateTokenDocument,newThemeRevision} from '../src'
import {resetInteractiveValue} from '../src/editor/interactiveInheritance'
import {writeAppearanceReference} from '../src/editor/tokenAuthoringMutations'
import {deriveSurfaceBorders} from '../src/editor/surfaceBorder'
import type {ColorToken,ResolvedAlias} from '../src/editor/domain'

const root='theme/default/models/surface/intent/action/treatment/solid/prominence/low/state/'
const seed=root+'default/foreground'
const target=root+'disabled/foreground'
it('uses the adjusted same-channel Default, then honors a mode override until reset',()=>{
 const config=initialize({}).config
 const pattern=config.themes.statePattern.treatmentPatterns!.solid!
 pattern.foregroundToneOffset=2
 pattern.channelToneOffsets!.foreground!.disabled=0
 const read=()=>buildTheme(config,'light').generated.canonicalTheme
 const rows=read()
 const source=rows.find(t=>t.id===seed)!
 const disabled=rows.find(t=>t.id===target)!
 expect([disabled.light,disabled.dark]).toEqual([source.light,source.dark])
 expect(disabled.stateSource).toEqual({light:seed,dark:seed})
 writeAppearanceReference(config,source,'light','neutral/500')
 pattern.channelToneOffsets!.foreground!.disabled=1
 const changed=read().find(t=>t.id===target)!
 expect(changed.light).toBe('neutral/600')
 writeAppearanceReference(config,changed,'light','accent/500')
 expect(read().find(t=>t.id===target)?.light).toBe('accent/500')
 resetInteractiveValue(config,target,'light')
 const doc=generateTokenDocument(config)
 expect(doc.theme.find(t=>t.id===target)?.light.colorRef).toBe(changed.light)
},60000)

it('resolves role aliases on sparse scales, clamps offsets and rejects cycles',()=>{
 const config=initialize({}).config
 const pattern=config.themes.statePattern.treatmentPatterns!.solid!
 pattern.strategy='tone-shift'
 const colors=[25,150,975].map(step=>({name:'ink/'+step,step,hex:'#112233'})) as ColorToken[]
 const row=(id:string,ref:string):ResolvedAlias=>({id,label:id,light:ref,dark:ref})
 const rows=[row(target,'ink/25'),row(seed,'theme/default/meta/color/ink'),row('theme/default/meta/color/ink','ink/150')]
 rows[0].lightOpacityRef='opacity/40'
 const read=()=>deriveSurfaceBorders(config,rows,colors)[0]
 pattern.channelToneOffsets!.foreground!.disabled=1
 expect(read()).toMatchObject({light:'ink/975',dark:'ink/25',lightOpacityRef:'opacity/40'})
 pattern.channelToneOffsets!.foreground!.disabled=-9
 expect(read()).toMatchObject({light:'ink/25',dark:'ink/975'})
 pattern.strategy='alpha-overlay'
 expect(read()).toMatchObject({light:'ink/150',dark:'ink/150'})
 rows[1].dark=target
 expect(read).toThrow(/Cyclic/)
})

it('keeps the exact facet path for ControlSurface and CardSurface in Core 45',()=>{
 const config=newThemeRevision(initialize({}).config)
 const theme=buildTheme(config,'dark').generated.canonicalTheme
 for(const owner of ['controlSurface','cardSurface']){
  const leaves=theme.filter(t=>t.id.startsWith('theme/default/archetypes/'+owner+'/')&&t.id.includes('/state/disabled/')&&t.stateSource)
  expect(leaves.length).toBeGreaterThan(0)
  for(const leaf of leaves)expect(leaf.stateSource?.dark).toEqual(leaf.id.replace('/state/disabled/','/state/default/'))
 }
},60000)

it('keeps strict contrast repair from linking Default back to automatic Disabled',()=>{
 const config=initialize({}).config
 config.axes!.selection.appearance='alma-frost-light'
 config.themes.strictContrast='AAA'
 for(const channel of ['background','foreground']){
  const id=root+'default/'+channel
  writeAppearanceReference(config,{id,label:id,light:'action/0',dark:'action/0'},'light','action/500')
 }
 const doc=generateTokenDocument(config)
 const high=seed.replace('/low/','/high/')
 const foreground=doc.theme.find(row=>row.id===high)!
 expect(foreground.light.colorRef).not.toBe(high.replace('/default/foreground','/disabled/foreground'))
 expect(doc.contrast.find(row=>row.foreground===seed&&row.mode==='light')).toMatchObject({status:'fail',minimum:7})
},30000)
