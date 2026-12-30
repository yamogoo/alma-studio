import {it,expect} from 'vitest'
import {borderPath,borderPattern,buildTheme,initialize,prepareRegistry,readRegistry,webFiles} from '../src'
import {borderContracts} from '../src/editor/borderPattern'
import {deriveBorderChannels} from '../src/editor/borderChannels'
import {applyColorChanges,colorManifest} from '../src/editor/runtimeColors'
import {scopeRegistry,uiThemeConfig} from '../src/editor/scopeColors'
import {writeAppearanceReference} from '../src/editor/tokenAuthoringMutations'
import {selectRecipeStyles} from '../src/editor/recipeStyles'
import {CARD_SURFACE_ROOT} from '../src/semanticPath'
const cardLevels=['low','high'] as const
const modern=initialize({}).config
const path=CARD_SURFACE_ROOT+'/intent/accent/treatment/outline/state/default/border'
const output=buildTheme(modern,'light').generated
const rows=new Map(output.canonicalTheme.map(t=>[t.id,t]))
it('resolves relative to the effective border in both modes without adding an axis',()=>{
  const bases=[...rows.keys()].filter(id=>id.startsWith(CARD_SURFACE_ROOT+'/')&&id.endsWith('/border'))
  expect(bases.length).toBeGreaterThan(100)
  for(const id of bases)for(const channel of cardLevels){
    const child=rows.get(borderPath(id,channel))!
    expect(child.semanticAxes).toEqual(rows.get(id)!.semanticAxes)
    expect(child.borderDerivation?.source).toBe(id)
    for(const mode of ['light','dark'] as const){
      const base=rows.get(id)!
      expect(child[`${mode}OpacityRef`]).toBe(base[`${mode}OpacityRef`])
    }
  }
  for(const mode of ['light','dark'] as const){
    const tones=cardLevels.map(k=>rows.get(borderPath(path,k))![mode])
    expect(tones.every(tone=>tone.startsWith('accent/'))).toBe(true)
    expect(new Set(tones).size).toBe(2)
  }
})
it('preserves local state changes and the independent separator, and clamps within the source role',()=>{
  const config=structuredClone(modern)
  const hover=path.replace('/default/border','/hover/border')
  writeAppearanceReference(config,rows.get(hover)!,'light','danger/600')
  config.themes.revision!.borderPattern={high:100}
  const next=new Map(buildTheme(config,'light').generated.canonicalTheme.map(t=>[t.id,t]))
  expect(next.get(hover)?.light).toBe('danger/600')
  expect(next.get(hover+'High')?.borderDerivation?.modes.light).toMatchObject({from:'danger/600',status:'boundary'})
  expect(next.get(hover+'High')!.light).toMatch(/^danger\//)
  for(const [id,t] of rows)if(id.includes('/archetypes/separator/')||id===path||id===hover.replace(/border$/,'background'))expect(next.get(id)).toEqual(t)
  expect(next.has(path+'Medium')).toBe(false)
},60000)
it('diagnoses non-tonal bindings, refuses cycles and never makes a transparent stroke visible',()=>{
  const config=structuredClone(modern)
  const graph={colors:[...output.colors,...output.colorRoles],foundations:output.foundations,opacity:config.opacity,
    theme:structuredClone(output.canonicalTheme.filter(t=>!t.borderDerivation))}
  const base=graph.theme.find(t=>t.id===path)!
  base.light='#112233'
  base.lightColorValue={colorRef:base.light,opacityRef:'opacity/0'}
  base.darkColorValue={colorRef:base.dark,opacityRef:'opacity/0'}
  const high=deriveBorderChannels(config,graph).find(t=>t.id===path+'High')!
  expect(high.borderDerivation?.modes.light?.status).toBe('unresolved')
  expect(high.light).toBe(path)
  expect(high.darkOpacityRef).toBe('opacity/0')
  base.lightColorValue.colorRef=path
  expect(()=>deriveBorderChannels(config,graph)).toThrow(/Circular/)
  expect(()=>borderPattern({high:0.5})).toThrow()
  expect(()=>borderContracts({...config.themes.revision!,borderBindings:{input:'separator' as never}})).toThrow()
})
it('tracks runtime role changes through the same palette without touching other roles',()=>{
  const c=structuredClone(modern)
  const manifest=colorManifest(c.colors,'alma')
  c.colors=applyColorChanges(c,manifest,{accent:{hex:'#dd6500'}})
  const next=new Map(buildTheme(c,'light').generated.canonicalTheme.map(t=>[t.id,t]))
  expect(next.get(path+'High')!.lightHex).not.toBe(rows.get(path+'High')!.lightHex)
  const other=path.replace('/accent/','/danger/')
  expect(next.get(other+'High')!.lightHex).toBe(rows.get(other+'High')!.lightHex)
  expect(next.get(path+'High')!.light).toMatch(/^accent\//)
},60000)
it('inherits sparse shifts along the UI lineage and restores them on reset',()=>{
  const c=structuredClone(modern)
  c.themes.revision!.borderPattern={medium:1}
  const child={id:'child',domain:'ui' as const,name:'Child',extends:'parent',values:{},borderPattern:{low:-3}}
  const registry=scopeRegistry(c,[...output.colors,...output.colorRoles],{rootThemes:{},instances:{},definitions:[
    {...child,id:'parent',extends:'dark',borderPattern:{low:-2,high:3}},child
  ]})
  const effective=()=>uiThemeConfig(c,registry,child).draft.themes.revision!.borderPattern
  expect(effective()).toEqual({low:-3,medium:1,high:3})
  expect(child.borderPattern).toEqual({low:-3})
  Reflect.deleteProperty(child.borderPattern,'low')
  expect(effective()?.low).toBe(-2)
})
it('exports CardSurface provenance and restricts control borders to the default channel',()=>{
  const config=structuredClone(modern)
  expect(()=>borderContracts({...config.themes.revision!,borderBindings:{input:'high'}})).toThrow(/Invalid border/)
  expect(()=>borderContracts({...config.themes.revision!,borderBindings:{button:'low'}})).toThrow(/Invalid border/)
  config.themes.revision!.borderBindings={separator:'surface'}
  const registry=readRegistry(config)
  expect(registry.borderContracts?.separator.selected).toBe('surface')
  const id=path
  const high=registry.tokens.find(t=>t.metadata.id===id+'High')
  expect(high?.extensions?.['org.alma.border']).toMatchObject({light:{source:id}})
  const prepared=prepareRegistry(registry,{prefix:'alma'})
  expect(prepared.diagnostics.filter(d=>d.severity==='error')).toEqual([])
  const files=webFiles(registry,{prefix:'alma'},{semantic:true,foundations:true,themes:true,recipes:true,components:true,overrides:true})
  expect(files['tokens.css']).not.toContain('--alma-color-cardsurface-accent-outline-default-border-separator')
  expect(files['tokens.css']).toContain('--alma-color-controlsurface-accent-outline-default-border-separator')
  for(const [name,slot,suffix] of [['Button','strokeColor',''],['Input','borderColor','']]){
    const recipe=registry.componentRecipes!.find(t=>t.id===name)!
    const {root}=selectRecipeStyles(recipe.styles,{intent:name==='Input'?'neutral':'action',treatment:'outline',state:'default'})
    expect((root[slot] as {token:string}).token).toMatch(new RegExp('border'+suffix+'$'))
  }
  const checks=buildTheme(config,'light').contrast
  expect(checks.some(t=>t.foreground.endsWith('/border')&&t.kind==='nonText')).toBe(true)
  expect(checks.some(t=>t.foreground.endsWith('borderSeparator'))).toBe(false)
},90000)
