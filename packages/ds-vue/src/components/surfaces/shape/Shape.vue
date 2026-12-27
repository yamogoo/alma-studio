<script lang="ts">
const targets=new WeakMap<Element,(width:number,height:number)=>void>()
let observer:ResizeObserver|undefined
function observe(element:HTMLElement,update:(width:number,height:number)=>void){
  targets.set(element,update)
  if(typeof ResizeObserver!=='undefined'){
    observer??=new ResizeObserver(entries=>{
      for(const entry of entries)targets.get(entry.target)?.(entry.contentRect.width,entry.contentRect.height)
    })
    observer.observe(element)
  }
  update(element.clientWidth,element.clientHeight)
  return ()=>{observer?.unobserve(element);targets.delete(element)}
}
</script>
<script setup lang="ts">
import {resolveCorner} from '@alma-tokens/tokens/corners'
import {computed,ref,watchEffect,useId} from 'vue'
import {validateShape,makeShape,resolveShape,shapeStyle,shapePresets,type ParametersMap,type ShapeAsset} from '@alma-tokens/tokens/shapes'
import {materialVariable as publicCssName} from '@alma-tokens/tokens/materials'
import {dsPrefix} from '@alma-tokens/tokens/prefix'
import {useCardSurface} from '../../../composables/cardSurface'
import {useAlmaTheme} from '../../../composables/useAlmaTheme'
import type {CardTreatment} from '../../../composables/cardSurface'
import Surface from '../surface/Surface.vue'
const props=defineProps<{
  shape?:string|ShapeAsset; parameters?:ParametersMap; clipContent?:boolean; safeContent?:boolean
  intent?:string;treatment?:CardTreatment;material?:string;borderWidth?:number;borderStyle?:'solid'|'dashed'|'dotted'
}>()
const channels=useCardSurface({get intent(){return props.intent??'neutral'},get treatment(){return props.treatment??'solid'}})
const host=ref<HTMLElement>()
const {theme,mode,density}=useAlmaTheme()
const asset=computed(()=>{
  const config=theme.value.overrides
  const key=props.shape??'default'
  const binding=typeof key==='string'?config.shapeBindings?.[key]:undefined
  const id=binding?.ref??key
  const definition=typeof id==='object'?id:config.shapes?.[id]??shapePresets[id]??
    (id==='default'?makeShape('corners','Rectangle'):undefined)
  if(!definition)throw Error('Unknown shape '+id)
  const result={...definition,parameters:{...definition.parameters,...binding?.parameters,...props.parameters}}
  validateShape(result)
  return result
})
const bounds=ref([0,0])
const revision=ref(0)
const clipId='shape-'+useId()
const cssOnly=computed(()=>asset.value.generator==='corners'&&asset.value.scale==='fixed'&&
  ['topLeft','topRight','bottomRight','bottomLeft'].every(k=>['convex','sharp'].includes(String(asset.value.parameters[k]))))
watchEffect(cleanup=>{
  if(!host.value||cssOnly.value)return
  const remove=observe(host.value,(w,h)=>{bounds.value=[w,h]})
  const observer=new MutationObserver(()=>revision.value++)
  if(asset.value.generator==='squircle')observer.observe(host.value,{attributes:true,attributeFilter:['style']})
  cleanup(()=>{observer.disconnect();remove()})
})
watchEffect(cleanup=>{
  if(!host.value||cssOnly.value||!Object.values(asset.value.parameters).some(v=>/^(sizing|opacity)\./.test(String(v))))return
  const observer=new MutationObserver(()=>revision.value++)
  for(let el=host.value.parentElement;el;el=el.parentElement)
    observer.observe(el,{attributes:true,attributeFilter:['class','style','data-theme','data-density']})
  cleanup(()=>observer.disconnect())
})
const variable=(ref:string)=>publicCssName(dsPrefix+'.'+ref)
const contour=computed(()=>{
  const [w,h]=bounds.value
  if(!host.value||!w||!h||cssOnly.value)return
  void revision.value
  void mode.value
  void density.value
  const motion=host.value.style.getPropertyValue('--motion-smoothing')
  const shape=asset.value.generator==='squircle'&&motion?{...asset.value,parameters:{...asset.value.parameters,cornerSmoothing:Number(motion)}}:asset.value
  return resolveShape(shape,w,h,path=>{
    const value=getComputedStyle(host.value!).getPropertyValue(variable(path)).trim()
    if(path.startsWith('opacity.alpha.')&&/^[.\d]+%?$/.test(value))return parseFloat(value)/(value.endsWith('%')?100:1)
    if(!/^[.\d]+px$/.test(value))throw Error('Unresolved radius '+path)
    return Number.parseFloat(value)
  })
})
const points=computed(()=>contour.value?.points.map(point=>point.join(',')).join(' '))
const angular=computed(()=>!!contour.value&&!contour.value.radii)
const clip=computed(()=>{
  if(cssOnly.value||(!contour.value&&asset.value.generator==='squircle')){
    const values=asset.value.parameters
    const geometry=theme.value.overrides.cornerGeometry
    const corner=resolveCorner(geometry,'shape',1,css=>!!host.value&&CSS.supports('corner-shape',css))
    return {cornerShape:corner.strategy==='native'?corner.css:undefined,borderRadius:['topLeft','topRight','bottomRight','bottomLeft'].map(k=>{
      const radius=values[k+'Radius']
      const css=typeof radius==='string'?'var('+variable(radius)+')':radius+'px'
      return values[k]==='sharp'?'0':corner.factor===1||radius==='sizing.radius.full'?css:'calc('+css+' * '+corner.factor+')'
    }).join(' ')}
  }
  if(!contour.value)return {}
  if(contour.value.path&&!CSS.supports('clip-path','path("M0 0 L1 0 L1 1 Z")'))return {clipPath:'url(#'+clipId+')'}
  if(angular.value&&(asset.value.vector||!CSS.supports('clip-path','polygon(0 0,100% 0,0 100%)')))
    return {clipPath:'url(#'+clipId+')'}
  return shapeStyle(contour.value)
})
const border=computed(()=>props.borderWidth===undefined?
  props.treatment==='outline'?'var(--'+dsPrefix+'-sizing-strokewidth-2)':'0px':Math.max(0,props.borderWidth)+'px')
const safe=computed(()=>{
  const b=asset.value.content
  if(!b||!props.safeContent)return {}
  const box=contour.value?.content
  return box?{left:box.x+'px',top:box.y+'px',width:box.width+'px',height:box.height+'px'}:
    {left:b.x*100+'%',top:b.y*100+'%',width:b.width*100+'%',height:b.height*100+'%'}
})
</script>
<template>
 <div ref="host" class="shape" :data-shape="asset.generator" :style="[channels,{'--_shape-width':border,'--_shape-line':borderStyle??'solid'}]">
  <Surface class="paint" :style="clip" :intent="intent??'neutral'" :treatment="treatment??'solid'" :material="material" :data-contour="angular||undefined">
   <svg v-if="angular" aria-hidden="true" class="stroke" :viewBox="'0 0 '+bounds.join(' ')">
    <defs><clipPath :id="clipId"><path v-if="contour?.path" :d="contour.path"/><polygon v-else :points="points" /></clipPath></defs>
    <component :is="contour?.path?'path':'polygon'" :d="contour?.path" :points="contour?.path?undefined:points" fill="none" stroke="var(--_card-border)" stroke-linejoin="round"
      :stroke-dasharray="borderStyle==='dashed'?'6 4':borderStyle==='dotted'?'1 3':undefined" />
   </svg>
  </Surface>
  <div class="content" :style="(clipContent??asset.generator==='squircle')?{...clip,overflow:'hidden'}:undefined">
    <div class="region" :style="safe"><slot/></div>
  </div>
 </div>
</template>
<style scoped>
.shape {position:relative;isolation:isolate;display:grid;min-width:0}
.shape>.paint,.stroke{position:absolute;inset:0;inline-size:100%;block-size:100%;box-sizing:border-box;pointer-events:none}
.shape>.paint{padding:0;box-shadow:none;border:var(--_shape-width) var(--_shape-line) var(--_card-border);overflow:hidden}
.shape>.paint[data-contour]{border:0;border-radius:0}
.stroke{stroke-width:calc(2 * var(--_shape-width))}
.content{color:var(--_card-default-fg,inherit);position:relative;display:grid;min-width:0}
.region{position:relative;display:grid;place-items:center}
@media(forced-colors:active){.stroke>polygon,.stroke>path{stroke:CanvasText}}
</style>
