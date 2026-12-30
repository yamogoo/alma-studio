<script setup lang="ts">
import SpatialLayer from '../SpatialLayer.vue'
import {useRouterScope} from './router'
import {routeTimeline,type RouterDefinition} from '@alma-tokens/compiler/editor/workbench/product/contracts/navigation'
import type {Library} from '@alma-tokens/compiler/editor/workbench/motion/patterns'
import {paint} from '../../../composables/patternPlayback'
import { ark } from '@ark-ui/vue/factory'
import { dsPrefix } from '@alma-tokens/tokens/prefix'

import { computed, onBeforeUnmount, watch } from 'vue'
import { play, timing, useMotionDriver } from '../../../composables/motion'

const props = withDefaults(defineProps<{
  routerScope?:string
  motionLibrary?:Library
  topology?:RouterDefinition['topology']
  strategy?:RouterDefinition['transition']['strategy']
  as?: string
  direction?: 'forward' | 'back' | null
  axis?: 'x' | 'y'
  ready?: boolean
  duration?: number
  inactiveOpacity?: number
}>(), { as: 'div', direction: null, axis: 'x', ready: true })
import {transformStyle} from '@alma-tokens/compiler/editor/workbench/motion/transforms'
const depthPerspective=computed(()=>transformStyle({perspective:'spatial/perspective/default'},props.motionLibrary?.spatial).perspective)
const scope=useRouterScope()
const router=computed(()=>props.routerScope?scope(props.routerScope):undefined)
const active=computed(()=>router.value?.definition.value.routes.find(r=>r.id===router.value?.state.value.active))
const offset = computed(() => props.direction === 'back' ? '-100%' : '100%')
const enabled = computed(() => props.ready && (!!router.value || props.direction !== null) && (props.duration === undefined || props.duration > 0))
const { driver, reduced } = useMotionDriver(enabled)
const running = new Map<Element, (complete: boolean) => void>()
function transition(element: Element, done: () => void, entering: boolean) {
  const el = element as HTMLElement
  const options = timing(el, 'navigation-change')
  if (props.duration !== undefined) options.ms = props.duration
  const css = getComputedStyle(el)
  const sign = (props.direction === 'back' ? -1 : 1) * (entering ? 1 : -1)
  const distance = sign * (props.axis === 'x' && css.direction === 'rtl' ? -100 : 100)
  const offscreen = (props.axis === 'x' ? 'translateX(' : 'translateY(') + distance + '%)'
  const inactive = css.getPropertyValue('--page-inactive-opacity').trim()
  const original = { transform: el.style.transform, opacity: el.style.opacity, pointerEvents: el.style.pointerEvents }
  const frames = (hidden: string, visible: string) => entering ? [hidden, visible] : [visible, hidden]
  const playback = play(driver.value, el, {
    transform: frames(offscreen, css.transform),
    opacity: frames(inactive, css.opacity),
  }, options)
  if (!playback) return done()
  if (!entering) el.style.pointerEvents = 'none'
  function finish(complete: boolean) {
    if (running.get(el) !== finish) return
    running.delete(el)
    playback?.cancel()
    Object.assign(el.style, original)
    if (complete) done()
  }
  running.set(el, finish)
  playback.finished.then(() => finish(true))
}
function cancel(el: Element) { running.get(el)?.(false) }
function settle() { for (const finish of running.values()) finish(true) }
watch(driver, settle)
onBeforeUnmount(settle)
function routeMotion(element:Element,done:()=>void,entering:boolean){
 const ctx=router.value,el=element as HTMLElement
 if(!ctx||!enabled.value||reduced.value||!el.animate)return done()
 const def=ctx.definition.value
 const spec={...def,topology:props.topology??def.topology,transition:{...def.transition,strategy:props.strategy??def.transition.strategy}}
 const plan=routeTimeline(spec,ctx.state.value,props.motionLibrary,el.parentElement!.clientWidth,el.parentElement!.clientHeight,getComputedStyle(el).direction==='rtl'?'rtl':'ltr')
 if(!plan)return done()
 const block=plan.blocks[entering?1:0]
 el.inert=!entering
 el.toggleAttribute('aria-hidden',!entering)
 if(!entering)el.setAttribute('aria-hidden','true')
 const count=Math.ceil(block.animation.length/16)||1
 const animation=el.animate(Array.from({length:count+1},(_,i)=>paint(block.animation.sample(i/count))),{delay:block.start,duration:block.animation.length,fill:'both'})
 function finish(complete:boolean){
   if(running.get(el)!==finish)return
   running.delete(el)
   animation.cancel()
   el.inert=false
   el.removeAttribute('aria-hidden')
   if(complete)done()
 }
 running.set(el,finish)
 animation.finished.then(()=>finish(true),()=>finish(false))
}
watch([()=>router.value?.state.value.revision,()=>props.topology,()=>props.strategy,reduced],settle,{flush:'pre'})
const hooks = computed(() => driver.value ? {
  css: false,
  onEnter: (el: Element, done: () => void) => transition(el, done, true),
  onLeave: (el: Element, done: () => void) => transition(el, done, false),
  onEnterCancelled: cancel,
  onLeaveCancelled: cancel,
} : { css: enabled.value && !reduced.value })
</script>

<template>
  <component
    :is="ark[as as keyof typeof ark]"
    :class="`${dsPrefix}-page-transition`"
    :style="{
      perspective:router?.definition.value.topology==='depth'?depthPerspective:undefined,
      '--page-enter-x': axis === 'x' ? offset : '0%',
      '--page-enter-y': axis === 'y' ? offset : '0%',
      '--page-duration': duration === undefined ? undefined : `${Math.max(0, duration)}ms`,
      '--page-inactive-opacity': inactiveOpacity,
    }"
  >
    <Transition v-if="router" :css="false" @enter="(el,done)=>routeMotion(el,done,true)" @leave="(el,done)=>routeMotion(el,done,false)" @enter-cancelled="cancel" @leave-cancelled="cancel">
      <SpatialLayer v-if="active" :key="active.id" :data-route="active.id"><slot name="routeOutlet" :route="active" :state="router.state.value"><slot :route="active"/></slot></SpatialLayer>
    </Transition>
    <Transition v-else :name="`${dsPrefix}-page`" v-bind="hooks"><slot /></Transition>
  </component>
</template>

<style src="../../../styles/recipes/pageTransition.scss" lang="scss" scoped />
