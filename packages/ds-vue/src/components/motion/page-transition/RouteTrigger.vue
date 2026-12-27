<script setup lang="ts">
import {cloneVNode,useSlots} from 'vue'
import {navigate,type RouteBinding} from '@alma-tokens/compiler/editor/workbench/product/contracts/navigation'
import {useRouterScope} from './router'
const props=defineProps<{binding:Omit<RouteBinding,'part'>}>()
const resolve=useRouterScope()
const slots=useSlots()
function Trigger(){
 const child=slots.default?.()[0]
 if(!child)return
 const {scope,action,control,event}=props.binding
 const ctx=resolve(scope)
 if(!ctx)return child
 const state=ctx.state.value
 const key=event==='update:modelValue'?'onUpdate:modelValue':event==='submit'?'onSubmit':'onClick'
 const value=control==='modelValue'?state.active:action==='select'?false:control==='disabled'?
  navigate(ctx.definition.value,state,action)===state:'route' in action&&state.active===action.route
 return cloneVNode(child,{...control&&{[control]:value},[key]:(e:unknown)=>{
   if(e instanceof Event&&e.defaultPrevented)return
   if(event==='submit'&&e instanceof Event)e.preventDefault()
   if(action!=='select')ctx.dispatch(action)
   else if(typeof e==='string')ctx.dispatch({type:'navigate',route:e})
 }})
}
</script>
<template><Trigger/></template>
