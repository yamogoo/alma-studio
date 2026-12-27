import {validId,type Definition} from './model'
import {timeline,type Library,type Assignment} from '../../motion/patterns'
import {identityErrors} from './identity'

export const topologies=['horizontal','vertical','depth','free','same'] as const
export const strategies=['instant','parallel','sequential','overlap'] as const
export const actions=['navigate','replace','next','previous','back','forward','reset'] as const
export type Action={type:'navigate'|'replace';route:string}|{type:Exclude<typeof actions[number],'navigate'|'replace'>}
export type TransitionSpec={strategy:typeof strategies[number];incoming?:string;outgoing?:string;delay?:string;policy?:Assignment['policy']}
export type Position={x:number;y:number;depth:number}
export interface Route {
 id:string;name:string;view:string;position?:Position;available?:boolean;allow?:string[];transition?:TransitionSpec
}
export type RouteBinding={part:string;scope?:string;event:'click'|'submit'|'update:modelValue';action:Action|'select';control?:'modelValue'|'pressed'|'disabled'}
export interface RouterDefinition {
 id:string;initial:string;routes:Route[];history?:boolean;outlet?:string;bindings?:RouteBinding[]
 topology:typeof topologies[number];transition:TransitionSpec
 overrides?:Partial<Record<'forward'|'backward'|'replace',TransitionSpec>>
}
export type RouterState={active:string;previous?:string;history:string[];cursor:number;action?:Action['type'];revision:number}
export function startRouter(def:RouterDefinition):RouterState{
 if(!def.routes.some(r=>r.id===def.initial&&r.available!==false))throw Error('Unavailable initial route')
 return {active:def.initial,history:[def.initial],cursor:0,revision:0}
}
export function navigate(def:RouterDefinition,state:RouterState,action:Action):RouterState{
 const {type}=action
 if(!actions.includes(type))throw Error('Unsupported navigation action')
 const active=def.routes.find(r=>r.id===state.active)
 const available=def.routes.filter(r=>r.available!==false)
 if(type==='reset'||!active||active.available===false)return {...startRouter(def),previous:state.active,action:'reset',revision:state.revision+1}
 let {cursor}=state
 let history=state.history.slice()
 const canVisit=(id:string)=>available.some(r=>r.id===id)&&(!active.allow||active.allow.includes(id))
 const browsing=type==='forward'||type==='back'
 let target:string
 if(browsing){
   if(def.history===false)return state
   const step=type==='back'?-1:1
   do{cursor+=step}while(cursor>=0&&cursor<history.length&&!canVisit(history[cursor]))
   target=history[cursor]
 }else if('route' in action)target=action.route
 else target=available[available.indexOf(active)+(type==='next'?1:-1)]?.id
 if(target===state.active||!canVisit(target))return state
 if(!browsing){
   if(type==='replace'||def.history===false)history[cursor]=target
   else{history=history.slice(0,++cursor);history.push(target)}
 }
 return {previous:state.active,active:target,action:type,cursor,history,revision:state.revision+1}
}
export function routePosition(def:RouterDefinition,r:Route):Position{
 const i=def.routes.indexOf(r)
 return {x:def.topology==='horizontal'?i:0,y:def.topology==='vertical'?i:0,depth:def.topology==='depth'?i:0,
  ...def.topology==='free'&&r.position}
}
export function relationship(def:RouterDefinition,a:Route,b:Route){
 const p=routePosition(def,a),q=routePosition(def,b)
 const delta={x:q.x-p.x,y:q.y-p.y,depth:q.depth-p.depth}
 const [axis]=(['x','y','depth'] as const).slice().sort((a,b)=>Math.abs(delta[b])-Math.abs(delta[a]))
 const sign=Math.sign(delta[axis])
 return {delta,axis,sign,distance:Math.hypot(delta.x,delta.y,delta.depth),direction:sign===0?'same':sign>0?'forward':'backward'} as const
}
export function routeTimeline(def:RouterDefinition,state:RouterState,library:Library={},width=1,height=1,direction:'ltr'|'rtl'='ltr'){
 const a=def.routes.find(r=>r.id===state.previous),b=def.routes.find(r=>r.id===state.active)
 if(!a||!b||a===b)return
 const relation=relationship(def,a,b)
 const spec=b.transition??(state.action==='replace'?def.overrides?.replace:undefined)??
   (relation.direction!=='same'?def.overrides?.[relation.direction]:undefined)??def.transition
 if(spec.strategy==='instant')return
 const {axis,sign}=relation
 const x=axis==='x'?sign*width*(direction==='rtl'&&def.topology==='horizontal'?-1:1):0,y=axis==='y'?sign*height:0
 const trigger={source:'navigation',from:a.id,to:b.id}
 const snapshots={incoming:{previous:{x,y,width,height},next:{width,height}},outgoing:{previous:{width,height},next:{x:-x,y:-y,width,height}}}
 return {...timeline(library,[
   {id:'leave',part:'outgoing',pattern:spec.outgoing??'disappear',trigger,policy:spec.policy},
   {id:'enter',part:'incoming',pattern:spec.incoming??'fade',trigger,policy:spec.policy,
    after:spec.strategy==='sequential'?'leave':undefined,delay:spec.strategy==='overlap'?spec.delay??'motion/duration/d80':undefined}
 ],snapshots),relation,policy:spec.policy??'interrupt'}
}
export function checkRoutes(def:RouterDefinition,owner?:Definition,library:Library={}){
 const ids=new Set(def.routes.map(r=>r.id))
 if(!validId(def.id)||!topologies.includes(def.topology)||ids.size!==def.routes.length)throw Error('Invalid router or duplicate routes')
 startRouter(def)
 if(owner){
   const errors=identityErrors(owner.parts)
   if(errors.length)throw Error(errors[0].reason)
   if(def.outlet&&!owner.parts.some(p=>p.id===def.outlet&&p.component==='pageTransition'))throw Error('Missing RouteOutlet')
 }
 for(const r of def.routes){
   if(!validId(r.id)||!validId(r.view)||!r.name.trim()||r.allow?.some(id=>!ids.has(id))||
     r.available!==undefined&&typeof r.available!=='boolean')throw Error('Invalid route '+r.id)
   if((r.position||def.topology==='free')&&![r.position?.x,r.position?.y,r.position?.depth].every(Number.isFinite))throw Error('Missing position '+r.id)
   if(owner){
     const part=owner.parts.find(p=>p.id===r.view)
     const slot=owner.slots.find(s=>s.id===r.view&&s.owner===def.outlet)
     if(!part&&!slot||part&&def.outlet&&!owner.slots.some(s=>s.owner===def.outlet&&(s.content??s.fallback).includes(r.view)))throw Error('Missing route view '+r.view)
     if(part&&['page','sheet'].includes(part.component)&&!part.identity?.addressable)throw Error('Register screen '+r.view)
   }
 }
 const seen=new Set<string>()
 for(const b of def.bindings??[]){
   const key=b.part+'.'+b.event
   if(seen.has(key)||!validId(b.part)||owner&&!owner.parts.some(p=>p.id===b.part)||!['click','submit','update:modelValue'].includes(b.event)||
     b.action==='select'&&b.event!=='update:modelValue'||b.action!=='select'&&(!actions.includes(b.action.type)||!b.scope&&'route' in b.action&&!ids.has(b.action.route))||
     b.control&&(!['modelValue','pressed','disabled'].includes(b.control)||owner?.bindings[b.part+'.'+b.control]))throw Error('Invalid or competing navigation binding '+key)
   seen.add(key)
 }
 for(const transition of [def.transition,...Object.values(def.overrides??{}),...def.routes.flatMap(r=>r.transition?[r.transition]:[])]){
   if(!transition||!strategies.includes(transition.strategy))throw Error('Invalid transition strategy')
   const routes=[{id:'a',name:'a',view:'a'},{id:'b',name:'b',view:'b'}]
   const plan=routeTimeline({...def,transition,routes,overrides:undefined},{active:'b',previous:'a',cursor:0,history:[],revision:0},library)
   if(plan&&transition.strategy==='overlap'&&plan.blocks[1].start>=plan.blocks[0].end)throw Error('Overlap must begin before exit ends')
 }
}
export const routeContract={actions,strategies,topologies,targets:['incoming','outgoing'],anatomy:['root','routeOutlet','incoming','outgoing'],scopes:['local','parent','explicit']}
