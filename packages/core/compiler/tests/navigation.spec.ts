import {it,expect} from 'vitest'
import {checkRoutes,navigate,relationship,routeTimeline,startRouter,type RouterDefinition} from '../src/editor/workbench/product/contracts/navigation'
const def:RouterDefinition={id:'demo',initial:'a',topology:'horizontal',routes:['a','b','c'].map(id=>({id,name:id,view:id})),transition:{strategy:'parallel',incoming:'slideIn',outgoing:'slideOut'}}
it('keeps sequence, graph and history independent',()=>{
 checkRoutes(def)
 const a=startRouter(def),c=navigate(def,a,{type:'navigate',route:'c'})
 const b=navigate(def,c,{type:'previous'})
 expect(b.active).toBe('b')
 expect(navigate(def,b,{type:'back'}).active).toBe('c')
 expect(navigate(def,c,{type:'back'}).active).toBe('a')
 expect(navigate(def,navigate(def,b,{type:'back'}),{type:'forward'}).active).toBe('b')
 expect(navigate(def,c,{type:'replace',route:'b'}).history).toEqual(['a','b'])
 expect(navigate(def,c,{type:'reset'}).history).toEqual(['a'])
 expect(navigate({...def,routes:def.routes.map(r=>({...r,allow:[]}))},a,{type:'next'})).toBe(a)
 expect(navigate(def,c,{type:'navigate',route:'lost'})).toBe(c)
 expect(()=>checkRoutes({...def,routes:[def.routes[0],def.routes[0]]})).toThrow()
 expect(()=>checkRoutes({...def,topology:'free'})).toThrow()
})
it('uses registered patterns for directional targets and token overlap',()=>{
 const state=navigate(def,startRouter(def),{type:'next'})
 const plan=routeTimeline(def,state,{},200,100)!
 expect(plan.blocks[0].animation.sample(1).x).toBe(-200)
 expect(plan.blocks[1].animation.sample(0).x).toBe(200)
 for(const [strategy,start] of [['parallel',0],['sequential',160],['overlap',80]] as const)
   expect(routeTimeline({...def,transition:{strategy}},state)!.blocks[1].start).toBe(start)
 expect(routeTimeline({...def,overrides:{forward:{strategy:'instant'}}},state)).toBeUndefined()
 for(const [topology,axis] of [['horizontal','x'],['vertical','y'],['depth','depth']] as const)
   expect(relationship({...def,topology},def.routes[0],def.routes[1]).axis).toBe(axis)
 const t=performance.now()
 for(let i=0;i<10000;i++)navigate(def,state,{type:'back'})
 console.log('10k local navigation actions',performance.now()-t)
})
