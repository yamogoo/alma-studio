import {resolveColorSteps,type ColorManifest} from '@alma-tokens/colors'
import type {ResolvedAlias,ThemeBuilderConfig,ThemeMode} from './domain'
import {appearancePath} from './tokenArchitecture'
import {threshold,getStrictContrastMode} from './contrast'

type Choice=NonNullable<ColorManifest['choices']>[number]
type Decision=Omit<Choice,'variable'>&{id:string; mode:ThemeMode}
// Authorship is compiler-only. Serialized and legacy registries cannot prove
// eligibility and deliberately keep their compiled references.
const decisions=new WeakMap<object,Decision[]>()
const root='theme/default/archetypes/'
const card=(intent:string)=>root+'cardSurface/intent/'+intent+'/treatment/solid/state/default/'

export function captureDecisions(document:object,config:ThemeBuilderConfig,mode:ThemeMode,appearance:string,
    aliases:ThemeBuilderConfig['themes']['aliases'],theme:ResolvedAlias[],opacity:(id:string)=>number){
  const {themes}=config
  if(![47,48].includes(themes.revision?.version??0)||appearance!==mode||getStrictContrastMode(themes)!=='AA'
    ||themes.contrast||themes.strictContrastTarget&&themes.strictContrastTarget!=='foreground'
    ||config.colors.light||config.colors.dark||config.colors.recovery)return
  const steps=new Set(resolveColorSteps(config.colors))
  const byId=new Map(theme.map(row=>[appearancePath(row),row]))
  const choices:Decision[]=[]
  const step=(ref:string)=>/^neutral\/\d+$/.test(ref)?Number(ref.split('/')[1]):undefined
  for(const intent of ['neutral','panel','item']){
    const id=card(intent)+'foreground'
    const fg=byId.get(id)
    const original=aliases.find(row=>row.id==='card/intent/'+intent+'/treatment/solid/foreground')
    if(!fg||!original||fg[`${mode}Origin`]==='user'
      ||!['auto','preset'].includes(original[`${mode}Origin`]??'')||fg[`${mode}OpacityRef`]
      ||fg[`${mode}ColorValue`]?.opacityRef||step(fg[mode])===undefined)continue
    const from=step(original[mode])
    if(from===undefined)continue
    const layers:Choice['layers']=[]
    const stack=intent==='item'?['panel','item']:[intent]
    for(const owner of stack){
      const bg=byId.get(card(owner)+'background')
      if(!bg||bg.backgroundSource?.type==='gradient')break
      const value=bg[`${mode}ColorValue`]
      const tone=step(value?.colorRef??bg[mode])
      if(tone===undefined)break
      const alpha=value?.opacityRef??bg[`${mode}OpacityRef`]
      layers.push([tone,alpha?opacity(alpha):1])
    }
    if(layers.length!==stack.length)continue
    // Generated Card intents are first paired on their opaque source before
    // the sparse projection assigns Panel and applies appearance opacity.
    const seed=aliases.find(row=>row.id==='card/intent/'+intent+'/treatment/solid/background')
    const auto=original[`${mode}Origin`]==='auto'
    const preflight=auto&&seed?step(seed[mode]):undefined
    if(auto&&preflight===undefined)continue
    const underlay=mode==='light'?0:1000
    if(![underlay,from,preflight??from,...layers.map(([step])=>step)].every(value=>steps.has(value)))continue
    choices.push({id,mode,role:'neutral',from,preflight,underlay,layers,minimum:threshold('text','AA')})
  }
  decisions.set(document,choices)
}
export function carryDecisions(registry:object,documents:Iterable<object>){
  decisions.set(registry,[...documents].flatMap(doc=>decisions.get(doc)??[]))
}
export function runtimeDecisions(registry:object,prefix:string,names?:Map<string,string>){
  return (decisions.get(registry)??[]).flatMap(({id,mode,...choice})=>{
    if(names&&!names.has(id))return []
    const variable='--'+prefix+'-color-auto-'+mode+'-'+id.split('/')[5]
    return [{id,mode,choice:{variable,...choice}}]
  })
}
