import type {ChannelPaint} from '@alma-tokens/core-tokens/theme'
import {gradientCss,gradientVariant,type PaintLibrary} from '@alma-tokens/tokens/backgrounds'
import {gradientRoot} from './gradientRegistry'
import type {ThemeBuilderConfig} from './domain'
import {isAlias,isObject,type Registry,type SourceToken} from './dtcg/types'
import {paintFields,layerSource,orderedPatches,sameSelector,selectRecipeStyles,type RecipeRule,type RecipeStyles} from './recipeStyles'

// A declaration is the inherited layer stack. Studio edits only the local exception.
export function buttonPaints(config:ThemeBuilderConfig,appearance:string,includeMasked=false){
  const rules=config.components.recipeOverrides?.appearances[appearance]?.Button??[]
  const inherited:RecipeRule[]=[]
  for(const row of config.themeDefinition?.recipes?.button??[]){
    if(row.appearance!==appearance)continue
    const {when,channel,layers}=row
    if(includeMasked||!rules.some(rule=>rule.paint?.channel===channel&&sameSelector(rule.when,when)))
      inherited.push({when:{...when},set:{},paint:{channel,layers}})
  }
  return [...rules,...inherited]
}

export function layerDependencies(paint:ChannelPaint,library:PaintLibrary|undefined,state:string,all=false){
  const ids=new Set<string>()
  for(const layer of paint.layers){
    if(layer.hidden&&!all)continue
    const src=layer.source
    if(layer.opacityRef)ids.add(layer.opacityRef)
    if(src.kind==='color')ids.add(src.token)
    if(src.kind==='gradient'){
      const preset=library?.gradients?.[src.presetId]
      if(!preset)throw Error(state+'.'+paint.channel+'.'+layer.id+' missing '+layerSource(src))
      for(const image of gradientVariant(preset,state)?.layers??preset.layers)
        if(all||!image.hidden)for(const stop of image.stops)ids.add('colors/roles/'+stop.color)
    }
  }
  return [...ids]
}

type Context={
  registry:Registry; appearance:string; prefix:string; styles:RecipeStyles
  tokens:Map<string,SourceToken>; names:Map<string,string>; inline:boolean
}
export function paintPatches(rules:RecipeRule[],ctx:Context){
  const {styles,appearance,prefix,tokens,names,registry}=ctx
  const plain=orderedPatches(rules.filter(r=>!r.paint))
  const patches:RecipeRule[]=[]
  for(const rule of rules){
    if(!rule.paint)continue
    const {when,paint:{channel,layers}}=rule
    const field=paintFields[channel]
    const path='Button.'+appearance+'.'+when.intent+'.'+when.treatment+'.'+when.state+'.'+channel
    if(registry.coreVersion!==53||!styles.statePriority.includes(when.state)||
      ['intent','treatment','prominence'].some(k=>styles.variants[k]? !Object.hasOwn(styles.variants[k],when[k]):when[k]!==undefined))
      throw Error(path+' unsupported recipe scope')
    for(const other of rules){
      if(other!==rule&&other.paint?.channel===channel&&sameSelector(other.when,when))throw Error(path+' duplicate paint')
      if(!other.set.root?.[field]||Object.keys(when).some(k=>other.when[k]&&other.when[k]!==when[k]))continue
      if(other.locked||Object.keys(other.when).some(k=>!(k in when)))throw Error(path+' locked or size-dependent base')
    }
    const selected=selectRecipeStyles({...styles,compoundVariants:[...styles.compoundVariants,...plain.filter(r=>!r.condition)]},when)
    const base=selected.root?.[field]
    if(typeof base!=='object'||!('token' in base))throw Error(path+' missing scalar base')
    const images:string[]=[]
    let color='transparent'
    for(const layer of [...layers].reverse()){
      const at=path+'.'+layer.id
      const src=layer.source
      const id=layerSource(src)??base.token
      function variable(key:string,kind:'color'|'opacity'){
        const token=tokens.get(key)??(layer.hidden?registry.tokens.find(t=>t.metadata.id===key):undefined)
        const name=names.get(key)
        if((!layer.hidden&&!name)||!token||
          (token&&(kind==='color'?token.type!=='color':token.semanticType!=='opacity')))
          throw Error(at+' missing or invalid '+kind+' '+key)
        return name!
      }
      const opacity=layer.opacityRef&&variable(layer.opacityRef,'opacity')
      if(src.kind==='gradient'){
        const preset=registry.backgrounds?.gradients?.[src.presetId]
        if(!preset)throw Error(at+' missing '+id)
        const variant=gradientVariant(preset,when.state)
        const stack=variant?.layers??preset.layers
        const visible=stack.filter(image=>!image.hidden)
        if(opacity&&visible.length>1)throw Error(at+' group opacity unsupported for '+id)
        for(const image of visible)for(const stop of image.stops)
          variable('colors/roles/'+stop.color,'color')
        if(layer.hidden||!visible.length)continue
        images.unshift(ctx.inline||opacity?gradientCss({name:preset.name,layers:stack},prefix,opacity):
          'var(--'+prefix+'-'+(variant?.layers?'state-'+when.state+'-':'')+'gradient-'+src.presetId+')')
        continue
      }
      const name=variable(id,'color')
      if(layer.hidden)continue
      if(tokens.get(id)?.extensions?.['org.alma.background'])throw Error(at+' special paint cannot be stacked '+id)
      const ref='var('+name+')'
      const value=src.kind==='base'&&channel==='background'?'var(--'+prefix+'-button-bg, '+ref+')':ref
      const scaled=opacity?'color-mix(in srgb, '+value+' calc(100% * var('+opacity+')), transparent)':value
      if(channel==='background'){
        if(color==='transparent'&&!images.length)color=scaled
        else images.unshift('linear-gradient('+scaled+', '+scaled+')')
      }else if(color==='transparent')color=scaled
      else{
        // Mix opaque RGB by the effective coverage, leaving the lower alpha intact.
        const seen=new Set<string>()
        function alphaOf(key:string):string{
          const token=tokens.get(key)
          if(!token||seen.has(key))throw Error(at+' cyclic or missing '+key)
          seen.add(key)
          const v=token.variants?.appearance?.[appearance]??token.value
          if(isAlias(v))return alphaOf(v.alias)
          if(!isObject(v))throw Error(at+' unsupported color '+key)
          const alpha=v.alpha??1
          if(isAlias(alpha))return 'var('+variable(alpha.alias,'opacity')+')'
          if(typeof alpha!=='number'||alpha<0||alpha>1)throw Error(at+' unsupported alpha '+key)
          return String(alpha)
        }
        const weight='calc(100% * '+alphaOf(id)+(opacity?' * var('+opacity+')':'')+')'
        color='color-mix(in srgb, rgb(from '+value+' r g b / 1) '+weight+', '+color+')'
      }
    }
    const root=channel==='background'?{backgroundColor:color,...images.length&&{backgroundImage:images.join(', ')}}:{[field]:color}
    patches.push({when,set:{root}})
  }
  return [...plain,...patches]
}

// A scoped sheet can inline the preset, but must retain variables used by
// legacy surfaces and typed backgrounds. Full-library export stays unchanged.
export function scopedPaints(registry:Registry){
  const lib=registry.backgrounds
  if(!lib?.gradients)return registry
  const retained=new Set<string>()
  for(const entries of Object.values(lib.appearances))
    for(const binding of Object.values(entries))if(binding.gradient)retained.add(binding.gradient)
  for(const token of registry.tokens){
    const uses=token.extensions?.['org.alma.background']
    if(isObject(uses))for(const use of Object.values(uses))
      if(isObject(use)&&typeof use.ref==='string'&&use.ref.startsWith(gradientRoot))retained.add(use.ref.slice(gradientRoot.length))
  }
  const gradients=Object.fromEntries(Object.entries(lib.gradients).filter(([id])=>retained.has(id)))
  return {...registry,backgrounds:{...lib,gradients}}
}
