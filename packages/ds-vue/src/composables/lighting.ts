import {inject,provide,toValue,watchEffect,type InjectionKey,type MaybeRefOrGetter} from 'vue'
import type {LightSource,LightPolicy} from '@alma-tokens/tokens/procedural'
import {materialVariable} from '@alma-tokens/tokens/materials'
import {dsPrefix} from '@alma-tokens/tokens/prefix'

export type Light=LightSource&{x:number;y:number}
const cell=256
function cells(x:number,y:number,w:number,h:number,visit:(k:string)=>void){
  for(let i=Math.floor(x/cell);i<=Math.floor((x+w)/cell);i++)
    for(let j=Math.floor(y/cell);j<=Math.floor((y+h)/cell);j++)visit(i+':'+j)
}
export function lightingScope(parent?:ReturnTypeScope){
  const grid=new Map<string,Set<Light>>()
  const listeners=new Set<()=>void>()
  function notify(){for(const fn of listeners)fn()}
  const scope:ReturnTypeScope={
    subscribe(fn){
      listeners.add(fn)
      const detach=parent?.subscribe(fn)
      return ()=>{listeners.delete(fn);detach?.()}
    },
    emit(light){
      const {x,y,radius:r}=light
      if(![x,y,r,light.intensity,light.falloff].every(Number.isFinite)||r<=0||r>4096||light.intensity<0||light.falloff<=0)
        throw Error('Invalid light source')
      const keys:string[]=[]
      cells(x-r,y-r,2*r,2*r,k=>{
        const bucket=grid.get(k)??new Set<Light>()
        bucket.add(light);keys.push(k);grid.set(k,bucket)
      })
      notify()
      return ()=>{
        for(const k of keys){
          const bucket=grid.get(k)
          bucket?.delete(light)
          if(!bucket?.size)grid.delete(k)
        }
        notify()
      }
    },
    near(rect,limit){
      const {left:x,top:y,width:w,height:h}=rect
      const items=new Set<Light>(parent?.near(rect,limit))
      cells(x,y,w,h,k=>grid.get(k)?.forEach(v=>items.add(v)))
      const distance=(l:Light)=>Math.hypot(l.x-Math.max(x,Math.min(l.x,x+w)),l.y-Math.max(y,Math.min(l.y,y+h)))
      return [...items].filter(l=>distance(l)<l.radius).sort((a,b)=>distance(a)-distance(b)||b.intensity-a.intensity).slice(0,limit)
    },
  }
  return scope
}
interface ReturnTypeScope{
  emit(light:Light):()=>void
  near(rect:Pick<DOMRect,'left'|'top'|'width'|'height'>,limit:number):Light[]
  subscribe(fn:()=>void):()=>void
}
const key:InjectionKey<ReturnTypeScope>=Symbol('Alma local lighting')
export const useLightingScope=()=>inject(key,undefined)
export function provideLightingScope(policy:LightPolicy='isolate'){
  const parent=useLightingScope()
  const scope=policy==='inherit'&&parent?parent:lightingScope(policy==='merge'?parent:undefined)
  provide(key,scope)
  return scope
}
export function useLightEmitter(target:MaybeRefOrGetter<HTMLElement|undefined|null>,settings:MaybeRefOrGetter<LightSource|undefined>){
  const scope=useLightingScope()
  watchEffect(cleanup=>{
    const el=toValue(target),source=toValue(settings)
    if(!scope||!source||source.enabled===false||!el)return
    let detach:(()=>void)|undefined
    const values={...source}
    const [u,v]=source.origin??[.5,.5], [dx,dy]=source.offset??[0,0]
    function sync(){
      detach?.()
      const box=el!.getBoundingClientRect()
      if(!box.width||!box.height)return
      const style=getComputedStyle(el!)
      const color=values.color==='resolvedSurface.background'?style.backgroundColor:
        values.color.startsWith('color.')?style.getPropertyValue(materialVariable(dsPrefix+'.'+values.color)).trim():values.color
      if(!color||!CSS.supports('color',color))return
      const intensity=el!.style.getPropertyValue('--motion-intensity')
      detach=scope!.emit({...values,intensity:intensity?Number(intensity):values.intensity,color,x:box.left+u*box.width+dx,y:box.top+v*box.height+dy})
    }
    const resize=new ResizeObserver(sync)
    resize.observe(el)
    const observer=new MutationObserver(sync)
    for(let node:HTMLElement|null=el;node;node=node.parentElement)
      observer.observe(node,{attributes:true,attributeFilter:['class','style','data-theme']})
    window.addEventListener('scroll',sync,true)
    sync()
    cleanup(()=>{
      detach?.();resize.disconnect();observer.disconnect();window.removeEventListener('scroll',sync,true)
    })
  },{flush:'post'})
}
