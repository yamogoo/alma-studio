import {inject,computed,provide,shallowRef,watch,type InjectionKey,type ComputedRef,type Ref} from 'vue'
import {navigate,startRouter,type RouterDefinition,type RouterState,type Action} from '@alma-tokens/compiler/editor/workbench/product/contracts/navigation'
export interface RouterContext {
 definition:ComputedRef<RouterDefinition>
 state:Readonly<Ref<RouterState>>
 parent?:RouterContext
 dispatch:(action:Action)=>void
}
const key:InjectionKey<RouterContext>=Symbol('router')
export function useRouterScope(){
 const local=inject(key,undefined)
 return (scope?:string)=>{
   if(!scope||scope==='local')return local
   if(scope==='parent')return local?.parent
   for(let ctx=local;ctx;ctx=ctx.parent)if(ctx.definition.value.id===scope)return ctx
 }
}
export function provideRouter(read:()=>RouterDefinition){
 const definition=computed(read)
 const state=shallowRef(startRouter(read()))
 const dispatch=(action:Action)=>{state.value=navigate(read(),state.value,action)}
 const router:RouterContext={parent:useRouterScope()(),definition,state:computed(()=>state.value),dispatch}
 watch(()=>[read().id,read().initial,...read().routes.map(r=>r.id+':'+r.available)],(next,old)=>{
   if(next[0]!==old[0]||next[1]!==old[1]||!read().routes.some(r=>r.id===state.value.active&&r.available!==false))dispatch({type:'reset'})
 })
 provide(key,router)
 return router
}
