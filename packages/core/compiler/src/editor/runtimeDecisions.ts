import {isClassicVersion} from '@alma-tokens/tokens/recipe-facets'
import {resolveColorSteps,type ColorManifest} from '@alma-tokens/colors'
import {isSparseVersion} from '@alma-tokens/tokens/recipe-facets'
import {surfaceInput} from './domain'
import {SURFACE_MODEL_ROOT} from '../semanticPath'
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
    aliases:ThemeBuilderConfig['themes']['aliases'],base:ResolvedAlias[],theme:ResolvedAlias[],opacity:(id:string)=>number){
  const {themes}=config
  if(!isSparseVersion(themes.revision?.version)||appearance!==mode||getStrictContrastMode(themes)!=='AA'
    ||themes.contrast||themes.strictContrastTarget&&themes.strictContrastTarget!=='foreground'
    ||config.colors.light||config.colors.dark||config.colors.recovery)return
  const steps=new Set(resolveColorSteps(config.colors))
  const byId=new Map(theme.map(row=>[appearancePath(row),row]))
  const surface=(intent:string)=>isClassicVersion(themes.revision?.version)&&intent==='item'
    ?card(intent).replace('cardSurface/','itemSurface/'):card(intent)
  const choices:Decision[]=[]
  const step=(ref:string)=>/^neutral\/\d+$/.test(ref)?Number(ref.split('/')[1]):undefined
  for(const intent of ['neutral','panel','item']){
    const id=surface(intent)+'foreground'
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
      const bg=byId.get(surface(owner)+'background')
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
  // The neutral Solid Input uses ControlSurface directly. Its pressed
  // foreground is paired against the opaque Low source before projection.
  const model=SURFACE_MODEL_ROOT+'/intent/neutral/treatment/solid/prominence/low/state/pressed/'
  const inputs=surfaceInput(base)
  const source=inputs?.find(row=>appearancePath(row)===model+'foreground')
  const fill=inputs?.find(row=>appearancePath(row)===model+'background')
  const control=root+'controlSurface/intent/neutral/treatment/solid/state/pressed/'
  const id=control+'foreground',fg=byId.get(id),bg=byId.get(control+'background')
  const roleStep=(row:ResolvedAlias)=>{
    const ref=row[`${mode}ColorValue`]?.colorRef??row[mode]
    return /^action\/\d+$/.test(ref)?Number(ref.split('/')[1]):undefined
  }
  const alpha=(row:ResolvedAlias)=>{
    const ref=row[`${mode}ColorValue`]?.opacityRef??row[`${mode}OpacityRef`]
    return ref?opacity(ref):1
  }
  if(source&&fill&&fg&&bg&&source[`${mode}Origin`]==='auto'&&fg[`${mode}Origin`]==='auto'
    &&!bg.backgroundSource&&!fill.backgroundSource&&roleStep(fg)!==undefined
    &&alpha(source)===1&&alpha(fill)===1&&alpha(fg)===1){
    const from=roleStep(source),preflight=roleStep(fill),tone=roleStep(bg),underlay=mode==='light'?0:1000
    if(from!==undefined&&preflight!==undefined&&tone!==undefined&&[from,preflight,tone,underlay].every(n=>steps.has(n)))
      choices.push({id,mode,role:'action',from,preflight,underlay,layers:[[tone,alpha(bg)]],minimum:threshold('text','AA')})
  }
  decisions.set(document,choices)
}
export function carryDecisions(registry:object,documents:Iterable<object>){
  decisions.set(registry,[...documents].flatMap(doc=>decisions.get(doc)??[]))
}
export function runtimeDecisions(registry:object,prefix:string,names?:Map<string,string>){
  return (decisions.get(registry)??[]).flatMap(({id,mode,...choice})=>{
    if(names&&!names.has(id))return []
    const part=id.startsWith(root+'controlSurface/')?'control-pressed':id.split('/')[5]
    const variable='--'+prefix+'-color-auto-'+mode+'-'+part
    return [{id,mode,choice:{variable,...choice}}]
  })
}
