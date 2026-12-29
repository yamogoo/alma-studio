import {computed,inject,provide,type InjectionKey} from 'vue'
import {compositionVariable,type CompositionIntent} from '@alma-tokens/tokens/recipe-facets'
import {dsPrefix} from '@alma-tokens/tokens/prefix'

type Binding = () => string | undefined
const surface:InjectionKey<Binding|null>=Symbol('Surface border separator')

/** The parent recipe supplies a token expression. Never inspect DOM ancestors. */
export function provideSurfaceSeparator(binding:Binding|null){
  provide(surface,binding)
}
export function useSurfaceSeparator(source:()=> 'semantic'|'surface'|undefined){
  const parent=inject(surface,null)
  return computed(()=>source()==='surface'?parent?.():undefined)
}
export function cardSeparator(intent:string,treatment:string,state?:string,compositionIntent?:CompositionIntent){
  const prefix='--'+dsPrefix+'-color-'
  const semantic='var('+compositionVariable(dsPrefix,prefix+'separator-default-border',compositionIntent)+')'
  if(compositionIntent){
    const owner=intent==='item'?'itemsurface':'cardsurface'
    const channel=prefix+owner+'-'+intent+'-'+treatment+'-'+(state??'default')+'-border-separator'
    return 'var('+compositionVariable(dsPrefix,channel,compositionIntent)+', '+semantic+')'
  }
  const card='var('+prefix+'card-'+intent+'-'+treatment+'-border-separator, '+semantic+')'
  return 'var('+prefix+'cardsurface-'+intent+'-'+treatment+'-'+(state??'default')+'-border-separator, '+card+')'
}
