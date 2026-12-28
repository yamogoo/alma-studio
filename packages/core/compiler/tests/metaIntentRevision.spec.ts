import {expect,it} from 'vitest'
import {flatten} from '../src/editor/dtcg/graph'
import {resolveNames} from '../src/editor/dtcg/naming'
import {exportAppearances} from '../src/editor/tokenIo'
import {prepareRegistry,resolvePackage,registryStylesheet,initialize,buildTheme,intentDefinitions,intentRoleOptions,previewMetaIntentMigration,readRegistry,
  type IntentExtension,type IntentOwner} from '../src'
import {metaColorPath,metaColors,saveKeyColors,renameKeyColor,replaceKeyColor} from '../src/editor/metaColors'
import {activeControlAliases} from '../src/editor/recipeBindings'
import {allThemeAliases} from '../src/editor/domain'
import {resolveThemeAxes} from '../src/editor/themeAxes'

const ref=metaColorPath('promo')
const promo={name:'promo',light:'accent/300',dark:'warning/700'}
const added=(owner:IntentOwner,roleRef:string):IntentExtension=>({
  operation:'add',id:'intent-'+owner.toLowerCase(),name:'featured',
  base:owner==='controlSurface'?'action':'neutral',roleRef
})

it('requires review before enabling Meta references and preserves the old source identity',()=>{
  const {config}=initialize({revision:47})
  saveKeyColors(config,[...metaColors(config),promo])
  config.themes.extended.archetypes={cardSurface:[added('cardSurface','accent')]}
  const original=structuredClone(config)
  expect(intentRoleOptions(config,'cardSurface').map(r=>r.id)).not.toContain(ref)
  const plan=previewMetaIntentMigration(config)
  expect(plan.conflicts).toEqual([])
  const next=plan.candidate!
  expect(next.themes.revision).toMatchObject({version:48,origin:'migration'})
  expect(next.themes.extended).toEqual(config.themes.extended)
  expect(intentDefinitions(next,'cardSurface')).toEqual(intentDefinitions(config,'cardSurface'))
  expect(structuredClone(config)).toEqual(original)
  expect(()=>previewMetaIntentMigration(next)).toThrow('Core 47')
  config.themes.extended.archetypes.cardSurface=[added('cardSurface',ref)]
  expect(previewMetaIntentMigration(config).candidate).toBeUndefined()
},120000)

it('round-trips Meta references, protects deletion and rejects missing and unqualified roles',()=>{
  const {config}=initialize({revision:48})
  const before=intentDefinitions(config,'controlSurface')
  saveKeyColors(config,[...metaColors(config),promo])
  expect(intentDefinitions(config,'controlSurface')).toEqual(before)
  for(const owner of ['cardSurface','controlSurface'] as const){
    expect(intentRoleOptions(config,owner).map(r=>r.id)).toContain(ref)
    for(const role of ['promo',metaColorPath('absent'),'theme/default/meta/color/','theme/default/meta/color/promo/400']){
      config.themes.extended.archetypes={[owner]:[added(owner,role)]}
      expect(()=>intentDefinitions(config,owner)).toThrow(/Invalid Meta Color Role/)
    }
  }
  config.themes.extended.archetypes={cardSurface:[added('cardSurface',ref)],controlSurface:[added('controlSurface',ref)]}
  const restored=initialize({draft:{version:2,config:JSON.parse(JSON.stringify(config))}}).config
  expect(restored.themes.extended).toEqual(config.themes.extended)
  expect(()=>replaceKeyColor(restored,'promo')).toThrow(/replacement/)
  renameKeyColor(restored,'promo','offer')
  for(const owner of ['cardSurface','controlSurface'] as const)
    expect(intentDefinitions(restored,owner).find(row=>row.name==='featured')!.roleRef).toBe(metaColorPath('offer'))
  replaceKeyColor(restored,'offer','warning')
  expect(restored.themes.extended.archetypes!.cardSurface![0].roleRef).toBe(metaColorPath('warning'))
},90000)

it('uses scoped Meta backgrounds, keeps base tones and gives explicit channels precedence',()=>{
  const {config}=initialize({revision:48})
  saveKeyColors(config,[...metaColors(config),promo])
  const card=added('cardSurface',ref)
  const control=added('controlSurface',ref)
  config.themes.extended.archetypes={cardSurface:[card],controlSurface:[control]}
  const seeds=(appearance:string)=>{
    const axes=config.axes!
    const scoped=resolveThemeAxes(config,{...axes,selection:{...axes.selection,appearance}},allThemeAliases(config))
    const rows=activeControlAliases(config,scoped.aliases)
    const mode=axes.appearance[appearance].colorMode
    return (prefix:string)=>['background','foreground','border'].map(channel=>
      rows.find(r=>r.id.startsWith(prefix+'/intent/featured/treatment/solid/')&&r.id.endsWith('/'+channel))![mode])
  }
  const root='theme/default/models/surface'
  const light=seeds('light')
  expect(light('card')).toEqual(['accent/300','accent/50','accent/600'])
  expect(light(root)).toEqual(['accent/300','accent/950','accent/300'])
  expect(seeds('dark')(root)).toEqual(['warning/700','warning/50','warning/700'])
  control.bindings={light:{'solid.foreground':ref}}
  card.bindings={light:{'solid.border':ref}}
  const override=config.axes!.appearance['alma-frost-light'].colorOverrides
  override[ref]='success/500'
  expect(seeds('alma-frost-light')(root)).toEqual(['success/500','success/500','success/300'])
  expect(seeds('light')('card')).toEqual(['accent/300','accent/50','accent/300'])
  delete override[ref]
  expect(seeds('alma-frost-light')(root)).toEqual(['accent/300','accent/300','accent/300'])
  delete control.bindings
  const registry=readRegistry(config)
  expect(registry.coreVersion).toBe(48)
  const paths=registry.tokens.map(t=>t.metadata.id).filter(p=>p.includes('/intent/featured/'))
  expect(paths.filter(p=>p.includes('/cardSurface/'))).toHaveLength(21)
  expect(paths.filter(p=>p.includes('/controlSurface/'))).toHaveLength(126)
  expect(new Set(paths).size).toBe(147)
  expect(JSON.stringify(registry.surfaceContracts)).toContain(ref)
  const options={prefix:'alma'}
  const prepared=prepareRegistry(registry,options)
  const names=resolveNames(registry.tokens,options).byId
  const css=registryStylesheet(registry,options,'css')
  for(const [appearance,doc] of exportAppearances(config).documents){
    const mode=config.axes!.appearance[appearance].colorMode
    const expected=promo[mode]
    expect(doc.issues.filter(issue=>issue.severity==='error')).toEqual([])
    const tokens=flatten(resolvePackage(prepared,{appearance}))
    for(const owner of ['cardSurface','controlSurface']){
      const path='theme/default/archetypes/'+owner+'/intent/featured/treatment/solid/state/default/background'
      const name=names.get(path)!
      expect(doc.theme.find(t=>t.id===path)![mode]).toMatchObject({colorRef:expected})
      expect(JSON.stringify(tokens.get(name)?.$value)).toContain('/role/'+expected+'/')
      expect(css).toContain('--'+name.replaceAll('.','-')+':')
    }
  }
},120000)

it('keeps inherited tones eligible for strict contrast and reports explicit low contrast bindings',()=>{
  const {config}=initialize({revision:48})
  config.themes.strictContrast='AA'
  saveKeyColors(config,[...metaColors(config),promo])
  const card=added('cardSurface',ref)
  config.themes.extended.archetypes={cardSurface:[card]}
  const stored=()=>initialize({draft:{version:2,config:structuredClone(config)}}).config
  const errors=()=>buildTheme(stored(),'light').validationErrors
  expect(errors().map(row=>row.foreground)).toEqual([])
  card.bindings={light:{'solid.foreground':ref}}
  const failures=errors()
  expect(failures.some(row=>row.appearance==='light'&&row.status==='fail'&&
    row.foreground==='theme/default/archetypes/cardSurface/intent/featured/treatment/solid/state/default/foreground')).toBe(true)
  expect(stored().themes.extended.archetypes!.cardSurface![0].bindings).toEqual(card.bindings)
  delete card.bindings
  expect(errors()).toEqual([])
},120000)
