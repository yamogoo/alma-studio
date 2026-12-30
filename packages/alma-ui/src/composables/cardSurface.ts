import {recipeColor,surfacePaintTokens,type SurfacePaintTokens,compositionVariable,isClassicVersion,type CompositionIntent} from '@alma-tokens/tokens/recipe-facets'
import {itemOnlyCardStates} from '@alma-tokens/tokens/recipe-facets'
import {dsPrefix} from '@alma-tokens/tokens/prefix'
import {computed} from 'vue'
import {useAlmaTheme} from './useAlmaTheme'

export function useCardIntent(props:{intent?:string}, profile:'panel'|'item'){
  const {theme}=useAlmaTheme()
  return computed(()=>props.intent??(theme.value.overrides.cardSurface?.revision!==undefined?profile:'neutral'))
}

export function cardState(revision:47|49|50|51|undefined,intent:string,state:string){
  return itemOnlyCardStates(revision) && intent!=='item' ? 'default' : state
}

export type ItemPaintState='default'|'hover'|'pressed'|'focused'|'selected'|'disabled'
export type CardTreatment='solid'|'subtle'|'outline'|'transparent'

/** CSS consumes the compiler's resolved channels. Material and geometry stay independent. */
export function useCardSurface(props:SurfacePaintTokens & {intent?:string;treatment?:string;compositionIntent?:CompositionIntent;fillOpacity?:number;paintState?:ItemPaintState},interactive=false){
  const {theme}=useAlmaTheme()
  return computed(()=>{
    if(!theme.value.overrides.controlSurface&&(theme.value.overrides.cardSurface?.revision??0)<49&&(!props.intent||interactive)&&props.treatment!=='transparent')return
    const intent=props.intent??'neutral',treatment=props.treatment??'solid'
    if(props.compositionIntent && (!isClassicVersion(theme.value.overrides.cardSurface?.revision) || !['panel','item'].includes(intent)))
      throw Error('Composition intent requires a Classic Panel or Item source')
    // The adapter sheet supplies the complete state matrix for a reviewed pair.
    // Inline preset declarations would shadow those live token references.
    if(interactive&&theme.value.overrides.cardSurface?.interactivePairs?.some(
      pair=>pair.intent===intent&&pair.treatment===treatment))return {}
    const isItem=isClassicVersion(theme.value.overrides.cardSurface?.revision)&&intent==='item'
    if(!/^[a-z][a-z0-9-]*$/.test(intent)||!isItem&&theme.value.overrides.cardSurface&&!theme.value.overrides.cardSurface.intents.includes(intent))throw Error('Invalid CardSurface Intent')
    const revision=theme.value.overrides.cardSurface?.revision
    const sparse=revision!==undefined
    const card=theme.value.overrides.cardSurface
    const allowed=isItem?card?.itemTreatments:card?.treatments
    if(allowed&&!allowed.some(value=>value===treatment))throw Error('Inactive '+(isItem?'Item':'Card')+'Surface treatment '+treatment)
    if(sparse&&treatment==='subtle')throw Error('Subtle requires a local recipe binding')
    const result:Record<string,string>={}
    if (props.fillOpacity !== undefined) result['--_surface-alpha'] = String(Math.max(0, Math.min(1, props.fillOpacity)))
    for(const state of interactive?['default','hover','pressed','focused','selected','disabled']:['default']){
      const coordinate=cardState(revision,intent,props.paintState??state)
      const source='--'+dsPrefix+(isItem?'-color-itemsurface-':'-color-cardsurface-')+intent+'-'+treatment+'-'+coordinate+'-'
      const root=compositionVariable(dsPrefix,source,props.compositionIntent)
      const legacy='--'+dsPrefix+'-color-card-'+intent+'-'+treatment+'-'
      const color=(suffix:string,fallback:string)=>sparse?'var('+root+suffix+', '+fallback+')':'var('+root+suffix+', var('+legacy+suffix+', '+fallback+'))'
      const key='--_card-'+state+'-'
      result[key+'bg']='var('+root+'bg-paint-color, '+color('bg','transparent')+')'
      result[key+'fg']=color('fg','inherit')
      if (props.backgroundToken !== undefined || props.foregroundToken !== undefined || props.opacityToken !== undefined) {
        const paint = surfacePaintTokens(dsPrefix, isItem ? 'itemsurface.item' : 'cardsurface.panel',
          props.compositionIntent, props, result[key+'bg'])
        if (paint.backgroundColor) result[key+'bg']=paint.backgroundColor
        if (paint.color) result[key+'fg']=paint.color
      }
      if(isClassicVersion(revision)&&!isItem)result[key+'description']=color('fg-low',result[key+'fg'])
      result[key+'border']=color('border','transparent')
      for(const part of ['image','size','position','repeat','paint-opacity'])
        result[key+part]='var('+root+'bg-'+part+', '+(part==='image'?'none':part==='paint-opacity'?'1':'initial')+')'
    }
    return result
  })
}

export function sectionPaint(props:SurfacePaintTokens & {compositionIntent?:CompositionIntent}) {
  const variable = (channel:string) => 'var('+compositionVariable(dsPrefix,
    '--'+dsPrefix+'-color-cardsurface-panel-solid-default-'+channel,props.compositionIntent)+')'
  const paint = surfacePaintTokens(dsPrefix,'cardsurface.panel',props.compositionIntent,props,variable('bg'))
  return { backgroundColor:paint.backgroundColor, color:paint.color ?? (props.compositionIntent ? variable('fg-low') : undefined) }
}

// The standalone Sass profile provides its own semantic defaults. Only a
// connected Classic profile supplies these additional public token channels.
export function useClassicPaint(owner:'sidebar'|'avatar'|'tag', background:string, foreground:string,
  intent?:()=>CompositionIntent|undefined) {
  const {theme} = useAlmaTheme()
  return computed(()=>{
    const {cardSurface,controlSurface} = theme.value.overrides
    const revision = owner === 'sidebar' ? cardSurface?.revision : controlSurface?.revision
    if (!isClassicVersion(revision)) return
    const channel = (path:string) => recipeColor(dsPrefix,dsPrefix+'.color.'+path,intent?.())
    return {
      ['--_'+owner+'-bg']:channel(background),
      ['--_'+owner+'-fg']:channel(foreground),
    }
  })
}
