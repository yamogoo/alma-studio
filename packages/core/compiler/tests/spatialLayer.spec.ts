import {it,expect} from 'vitest'
import {spatialTokens,spatialValue} from '@alma-tokens/foundations'
import {transformStyle,flattening} from '../src/editor/workbench/motion/transforms'
import {compilePattern,timeline,checkTimeline} from '../src/editor/workbench/motion/patterns'
import {definition} from '../src/editor/workbench/product/contracts/model'
it('selects typed profile tokens and composes projection independently of layer order',()=>{
 expect(spatialTokens({'spatial/depth/base':1},{'spatial/depth/recessed':{token:'spatial/depth/base'}},['spatial/depth/recessed'])).toMatchObject([{value:1}])
 expect(()=>spatialValue('spatial/depth/base',{'spatial/depth/base':{token:'spatial/depth/base'}})).toThrow()
 expect(transformStyle({})).toEqual({})
 expect(transformStyle({translateZ:'spatial/depth/far',rotateX:10,scaleY:2}).transform).toBe('translate3d(0px,0px,-160px) rotateX(10deg) rotateY(0deg) rotateZ(0deg) scale3d(1,2,1)')
 expect(()=>transformStyle({scaleZ:'spatial/depth/base'})).toThrow()
 expect(()=>transformStyle({perspective:0})).toThrow()
 expect(flattening({transformStyle:'preserve-3d',opacity:'.9',overflow:'clip'})).toEqual(['opacity'])
})
it('shares progress and rejects conflicting or inaccessible tracks',()=>{
 const rows=['recess','sheetRise'].map((pattern,i)=>({id:'a'+i,part:'p'+i,pattern,trigger:{source:'open'}}))
 const plan=timeline({},rows)
 expect(plan.blocks[0].start).toBe(plan.blocks[1].start)
 for(const t of [0,.5,.75,.4,1]){
   const [a,b]=plan.blocks.map(block=>block.animation.sample(t))
   expect(-a.translateZ!/80).toBeCloseTo(1-b.translateY!/80)
 }
 const def=definition('d','Layer',rows.map(({part})=>({id:part,name:part,component:'spatialLayer'})))
 def.timeline=rows
 checkTimeline(def,{})
 def.locks['p0.translateZ']='binding'
 expect(()=>checkTimeline(def,{})).toThrow()
 expect(compilePattern({},'flip').sample(1).rotateY).toBe(180)
})
