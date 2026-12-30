import {expect,it} from 'vitest'
import {initialize,generateTokenDocument,intentDefinitions,type IntentOwner} from '../src'
import {metaColorPath,metaColors,saveKeyColors} from '../src/editor/metaColors'
import {activeControlAliases} from '../src/editor/recipeBindings'
import {resolveThemeAxes} from '../src/editor/themeAxes'
import {allThemeAliases} from '../src/editor/domain'
import {gradientRoot} from '../src/editor/gradientRegistry'
import {defaultSurfaceTreatmentPattern} from '../src/editor/surfaceModel'

const ref=metaColorPath('promo')
const extension=(owner:IntentOwner)=>({
  operation:'add' as const,id:'intent-promo-'+owner.toLowerCase(),name:'featured',
  base:owner==='cardSurface'?'neutral':'action',roleRef:ref,
})
const path='theme/default/archetypes/controlSurface/intent/featured/treatment/'
it('requires declared Meta keys and keeps sparse treatment channels local',()=>{
  const pinned=initialize({}).config
  pinned.themes.extended.archetypes={controlSurface:[extension('controlSurface')]}
  expect(()=>intentDefinitions(pinned,'controlSurface')).toThrow(/Invalid Meta Color Role/)
  const {config}=initialize({})
  saveKeyColors(config,[...metaColors(config),{name:'promo',light:'accent/300',dark:'warning/700'}])
  config.themes.extended.archetypes={controlSurface:[extension('controlSurface')],cardSurface:[extension('cardSurface')]}
  config.themes.revision!.surfaces={controlSurface:{
    treatments:['solid','outline','transparent'],states:{focused:{independent:true}},
  }}
  const axes=config.axes!
  for(const mode of ['light','dark'] as const){
    const scoped=resolveThemeAxes(config,{...axes,selection:{...axes.selection,appearance:mode}},allThemeAliases(config))
    const aliases=activeControlAliases(config,scoped.aliases)
    const light=mode==='light'
    const palette=light?'accent/':'warning/'
    for(const treatment of ['outline','transparent']){
      const outline=treatment==='outline'
      for(const prefix of ['card','theme/default/models/surface']){
        const card=prefix==='card'
        const channels=['background','foreground','border'].map(channel=>aliases.find(r=>
          r.id.startsWith(prefix+'/intent/featured/treatment/'+treatment+'/')&&r.id.endsWith('/'+channel))![mode])
        const foreground=card?(light?900:100):(light?800:200)
        const border=card?(outline?(light?800:200):(light?100:800)):500
        expect(channels).toEqual([light?300:700,foreground,border].map(step=>palette+step))
      }
    }
  }
  const pattern=defaultSurfaceTreatmentPattern('outline')
  pattern.strategy='tone-shift'
  pattern.toneOffsets.hover=3
  config.themes.statePattern.treatmentPatterns!.outline=pattern
  const paint={type:'gradient' as const,ref:gradientRoot+'meadow',opacityRef:'opacity/24'}
  const key=path+'transparent/state/hover/background'
  config.axes!.appearance.light.backgroundSources={[key]:paint}
  const doc=generateTokenDocument(config)
  expect(doc.theme.find(t=>t.id===key)?.backgroundSource).toEqual(paint)
  for(const [state,light,dark] of [
    ['default',300,700],['hover',600,400],['pressed',500,500],['focused',400,600],['selected',400,600],
  ] as const){
    const row=doc.theme.find(t=>t.id===path+'outline/state/'+state+'/background')!
    expect([row.light.colorRef,row.dark.colorRef]).toEqual(['accent/'+light,'warning/'+dark])
  }
  expect(doc.contrast.some(r=>r.background===key&&r.mode==='light'&&r.status==='unchecked')).toBe(true)
  const base=path.replace('/featured/','/neutral/')+'transparent/state/hover/background'
  expect(doc.theme.find(t=>t.id===base)?.backgroundSource).toBeUndefined()
},120000)

it('keeps a qualified ControlSurface border binding independent of background derivation',()=>{
  const {config}=initialize({})
  saveKeyColors(config,[...metaColors(config),{name:'promo',light:'accent/300',dark:'warning/700'}])
  const bindings:Record<string,string>={'solid.border':metaColorPath('success')}
  const control={...extension('controlSurface'),bindings:{light:bindings}}
  config.themes.extended.archetypes={controlSurface:[control]}
  const borders=()=>generateTokenDocument(config).theme.filter(t=>t.id.startsWith(path+'solid/state/')&&t.id.endsWith('/border'))
  const bound=borders()
  expect(bound).toHaveLength(5)
  expect(bound.find(t=>t.id.includes('/state/default/'))!.light.colorRef).toBe(metaColors(config).find(r=>r.name==='success')!.light)
  for(const token of bound)expect(token.light.colorRef).toMatch(/^success\//)
  delete control.bindings.light['solid.border']
  const reset=borders()
  expect(reset.map(t=>t.dark)).toEqual(bound.map(t=>t.dark))
  for(const token of reset)expect(token.light.colorRef).toMatch(/^accent\//)
},90000)
