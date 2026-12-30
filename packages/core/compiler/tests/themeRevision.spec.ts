import { expect, it } from 'vitest'
import {
  initialize, normalizeEditorConfig, generateTokenDocument, themeTypography, effectiveIntents,
  intentDefinitions, patternStep, surfaceAxes,
} from '../src'
import { themeRegistry, emptyScopes } from '../src/editor/themeScopes'
import { generateTypography, generateColors } from '../src/editor/domain'
import { resolveThemeAxes } from '../src/editor/themeAxes'
import { colorManifest } from '../src/editor/runtimeColors'
import { createColorRuntime } from '@alma-tokens/colors'

const fresh=()=>initialize({}).config
it('resolves geometry once for light and dark, with independent inherited font sizes and reset',()=>{
  const config=fresh(),foundation=structuredClone(config.typography)
  const geometry={typography:{base:{fontFamily:'Geist'},roles:{code:{fontFamily:'Geist Mono'}},sizes:{'body-md':{fontSize:22}}}}
  config.themes.default={...config.themes.default,geometry}
  for(const appearance of ['light','dark']){
    const axes=config.axes!
    const effective=resolveThemeAxes(config,{...axes,selection:{...axes.selection,appearance}},[]).typography
    const rows=generateTypography(effective)
    expect(rows.find(row=>row.id==='body-md')).toMatchObject({fontSize:22,fontFamily:'Geist'})
    expect(rows.filter(row=>row.role==='code').every(row=>row.fontFamily==='Geist Mono')).toBe(true)
  }
  const registry=themeRegistry([{domain:'ui',name:'Light',id:'light',values:{}},{domain:'syntax',id:'day',name:'Day',values:{}}],
    {...emptyScopes(),definitions:[
      {domain:'ui',id:'parent',name:'Parent',geometry,values:{}},
      {domain:'ui',id:'child',name:'Child',extends:'parent',geometry:{typography:{roles:{body:{fontFamily:'Override'}}}},values:{}}
    ]},new Set())
  const child=registry.lookup('ui','child')
  const inspect=()=>themeTypography(config.typography,registry.lineage(child))
  expect(inspect().provenance['body-md.fontFamily']).toBe('child.roles')
  delete child.geometry
  expect(inspect().provenance['body-md.fontFamily']).toBe('parent.base')
  expect(config.typography).toEqual(foundation)
  expect(generateTokenDocument(config,false).typography.find(row=>row.id==='body-md')?.fontSize).toBe(22)
  expect(()=>themeTypography(foundation,[{id:'bad',geometry:{typography:{base:{fontWeight:0}}}}])).toThrow()
},30000)

it('restores flags independently, validates defaults and restricts ProductDS without rewriting the local source',()=>{
  const c=fresh()
  const active=()=>intentDefinitions(c,'controlSurface').filter(d=>d.active).map(d=>d.name)
  const defaults=active()
  expect(defaults).toEqual(expect.arrayContaining(['neutral','action','inverse']))
  const revision=c.themes.revision!
  revision.surfaces={controlSurface:{intents:['neutral','action','accent']}}
  expect(active()).toEqual(expect.arrayContaining(['action','neutral','accent']))
  expect(active()).not.toContain('inverse')
  expect(intentDefinitions(c,'cardSurface').find(d=>d.name==='neutral')?.active).toBe(true)
  delete revision.surfaces
  expect(active()).toEqual(defaults)
  const available=intentDefinitions(c,'controlSurface')
  const ui={supported:['action','accent'],defaultIntent:'accent'}
  expect(effectiveIntents(available,ui,{supported:['accent']}).values).toEqual(['accent'])
  expect(()=>effectiveIntents(available,ui,{supported:[]})).toThrow(/Empty/)
  expect(()=>effectiveIntents(available,ui,{supported:['action']})).toThrow(/default/)
  expect(()=>effectiveIntents(available,ui,{supported:['danger']})).toThrow(/expand/)
  expect(ui.supported).toEqual(['action','accent'])
})
it('rejects retired prominence without changing the current pin',()=>{
  const config=fresh()
  const revision=config.themes.revision!
  expect(surfaceAxes('controlSurface',revision)).toEqual(['intent','treatment','state'])
  expect(surfaceAxes('cardSurface',revision)).toEqual(['intent','treatment','material','state'])
  revision.prominence={enabled:true,defaultValue:'low'}
  expect(()=>surfaceAxes('controlSurface',revision)).toThrow(/Core 52 has no Surface Prominence/)
  expect(revision.version).toBe(52)
  expect(revision.prominence).toEqual({enabled:true,defaultValue:'low'})
})
it('traverses registered steps without assuming equal spacing',()=>{
  const steps=[0,15,110,230,500,750,1000]
  expect(patternStep(steps,15,1,'forward')).toBe(110)
  expect(patternStep(steps,15,1,'reverse')).toBe(500)
  expect(patternStep(steps,15,-1,'reverse')).toBe(1000)
  expect(patternStep(steps,15,0,'reverse')).toBe(750)
  expect(patternStep(steps,15,99,'reverse')).toBe(0)
})
it('retains distributions through config serialization and runtime seed changes',()=>{
  const c=fresh()
  c.colors.profile='hct'
  c.colors.distribution={type:'power',exponent:2}
  const config=normalizeEditorConfig(JSON.parse(JSON.stringify(c)))
  expect(config.schemaVersion).toBe(c.schemaVersion)
  const manifest=colorManifest(config.colors,'alma')
  const runtime=createColorRuntime({manifest})
  runtime.set('accent','#284761')
  const source=config.colors.sources.find(s=>s.id===manifest.roles.accent.seedId)!
  const tokens=generateColors({...config.colors,sources:[{...source,hex:'#284761'}]})
  expect(tokens.some(t=>t.supplemental&&t.step===550)).toBe(true)
  expect(runtime.getScale('accent').solid).toEqual(Object.fromEntries(tokens.map(row=>[row.step,row.hex])))
})

it('resolves field dependencies to public channels on the current revision',()=>{
  const config=initialize({}).config
  const original=structuredClone(config)
  const doc=generateTokenDocument(config,false)
  expect(config).toEqual(original)
  const bindings=doc.theme.filter(t=>t.id.includes('/inputSurface/')&&t.id.endsWith('/border'))
  expect(bindings.length).toBeGreaterThan(0)
  for(const row of bindings)for(const mode of ['light','dark'] as const){
    expect(row[mode].colorRef).toBeTruthy()
    expect(row[mode].colorRef).not.toMatch(/control\/input|prominence/)
  }
},30000)
it('exposes neutral on both control and field surfaces without obsolete paths',()=>{
  const config=fresh()
  const document=generateTokenDocument(config,true)
  const paths=document.theme.map(r=>r.id)
  for(const owner of ['controlSurface','inputSurface'])
    expect(paths).toContain('theme/default/archetypes/'+owner+'/intent/neutral/treatment/solid/state/default/background')
  expect(paths.some(p=>p.includes('/control/input/'))).toBe(false)
  expect(paths.filter(p=>p.includes('/prominence/'))).toHaveLength(0)
  expect(JSON.stringify(document.componentRecipes)).not.toContain('prominence')
  expect(document.issues.filter(i=>i.severity==='error')).toEqual([])
  expect(document.contrast.filter(c=>c.foreground.includes('/inputSurface/')&&c.status==='unchecked')).toEqual([])
  expect(document.colorRoles.some(r=>r.name==='neutral/500')).toBe(true)
  expect(paths.some(p=>p.includes('/controlSurface/intent/inverse/'))).toBe(true)
},30000)

import {writeAppearanceReference,resetAppearanceReference} from '../src/editor/tokenAuthoringMutations'
import {buildTheme} from '../src/editor/engine/theme'
it('edits a single Panel treatment through the matrix and keeps action ceilings independent',()=>{
 const config=initialize({}).config
 const root='theme/default/archetypes/'
 const panel=root+'cardSurface/intent/panel/treatment/'
 const subtle=panel+'outline/state/default/background'
 const solid=panel+'solid/state/default/background'
 const action=root+'controlSurface/intent/neutral/treatment/solid/state/default/background'
 const row=buildTheme(config,'light').generated.canonicalTheme.find(r=>r.id===subtle)!
 writeAppearanceReference(config,row,'light','accent/100')
 config.themes.revision!.actionBackgroundLimit={dark:'opacity/24'}
 const before=generateTokenDocument(config,false)
 const lookup=(id:string)=>before.theme.find(row=>row.id===id)!
 expect(lookup(subtle).light.colorRef).toBe('accent/100')
 expect(lookup(subtle).dark.colorRef).toBe(row.dark)
 expect(lookup(solid).light.colorRef).toBe('neutral/50')
 expect(lookup(action).light.opacityRef).toBe('opacity/48')
 config.axes!.selection.appearance='dark'
 const dark=generateTokenDocument(config,false)
 expect(dark.theme.find(row=>row.id===action)?.dark.opacityRef).toBe('opacity/24')
 resetAppearanceReference(config,subtle,'light')
 delete config.themes.revision!.actionBackgroundLimit
 const after=generateTokenDocument(config,false)
 expect(after.theme.find(row=>row.id===subtle)?.light.colorRef).toBe(row.light)
 expect(after.theme.find(row=>row.id===action)?.dark.opacityRef).toBe('opacity/48')
},30000)

it('preserves appearance-specific Button foreground values through project reopen',()=>{
 const legacy=initialize({}).config
 const next=initialize({draft:{version:2,config:structuredClone(legacy)}}).config
 for(const [appearance,role,state] of [
   ['light','warning','hover'],['dark','accent','pressed'],
   ['alma-frost-light','accent','pressed'],['alma-frost-dark','warning','default'],
 ] as const){
   legacy.axes!.selection.appearance=next.axes!.selection.appearance=appearance
   const mode=legacy.axes!.appearance[appearance].colorMode
   const original=generateTokenDocument(legacy,false)
   const restored=generateTokenDocument(next,false)
   const slot='theme/default/archetypes/controlSurface/intent/'+role+'/treatment/solid/state/'+state+'/foreground'
   const source=original.theme.find(row=>row.id===slot)
   expect(source).toBeDefined()
   expect(restored.theme.find(row=>row.id===slot)?.[mode]).toEqual(source![mode])
   expect(restored.issues.filter(i=>i.path===slot+'/'+mode)).toEqual([])
 }
},90000)

import {inputIntents} from '../src'
import {selectRecipeStyles} from '../src/editor/recipeStyles'
import {appliedField,fieldStates} from '../src/editor/validationPattern'
it('preserves independent field presentation, validation and disabled precedence after reopen',()=>{
 const config=fresh()
 const input=config.themes.revision!.input!
 input.assignments={neutral:{solid:{error:{fill:{source:'local',local:{default:{light:'danger/500',dark:'danger/400'}}}}}}}
 expect(inputIntents(config).names).toEqual(['neutral','inverse'])
 expect(inputIntents(config,{supported:['inverse']}).names).toEqual(['inverse'])
 expect(()=>inputIntents(config,{supported:['action']})).toThrow(/Unavailable/)
 const restored=initialize({draft:{version:2,config:structuredClone(config)}}).config
 expect(restored.themes.revision!.input).toEqual(input)
 const field=generateTokenDocument(restored).componentRecipes.find(r=>r.id==='Input')!.styles
 expect(field.defaults).toMatchObject({intent:'neutral',presentation:'primary'})
 expect(Object.keys(field.variants.intent).sort()).toEqual(['inverse','neutral'])
 const background=(selection:Record<string,string>)=>selectRecipeStyles(field,selection).root.background
 expect([...field.statePriority].sort()).toEqual([...fieldStates].sort())
 for(const state of fieldStates){
   const fallback=background({state})
   expect(fallback).toEqual({token:'theme/default/archetypes/inputSurface/intent/neutral/treatment/solid/state/'+state+'/background'})
   for(const presentation of ['plain','primary'])expect(background({state,presentation})).toEqual(fallback)
   expect(background({state,intent:'inverse'})).toEqual({token:'theme/default/archetypes/inputSurface/intent/inverse/treatment/solid/state/'+state+'/background'})
   const invalid=background({state,validation:'invalid'})
   const {id}=appliedField(restored,'neutral','solid','error','fill',state)
   expect(invalid).toEqual(id?{token:id}:fallback)
   if(state==='disabled')expect(invalid).toEqual(fallback)
   if(state==='default')expect(invalid).not.toEqual(fallback)
 }
 expect(()=>background({intent:'action'})).toThrow(/Unavailable/)
},60000)

it('snapshots reactive palette distributions before creating the editor runtime',()=>{
  const colors=fresh().colors
  colors.distribution=new Proxy({type:'power' as const,exponent:1.6},{})
  colors.sources[0].distribution=new Proxy({type:'linear' as const,reverse:true},{})
  for(const mode of ['light','dark'] as const){
    const manifest=colorManifest(colors,'alma',undefined,mode)
    expect(manifest.seeds[colors.sources[0].id].distribution).toEqual({type:'linear',reverse:true})
    expect(Object.values(manifest.seeds).some(seed=>seed.distribution?.exponent===1.6)).toBe(true)
    const runtime=createColorRuntime({manifest})
    runtime.destroy()
    expect(manifest.seeds[colors.sources[0].id].distribution).not.toBe(colors.sources[0].distribution)
  }
})
