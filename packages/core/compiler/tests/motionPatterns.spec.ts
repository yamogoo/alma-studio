import {expect,it} from 'vitest'
import {easing,easingTokens,sampleEasing} from '../src/editor/workbench/motion/easing'
import {compilePattern,timeline,resolvePattern,regroup,triggered,type Assignment,type Library} from '../src/editor/workbench/motion/patterns'
import {cubicBezier} from 'motion-utils'
it('samples cached provider curves and invalidates dependent aliases',()=>{
 const tokens={standard:'alias',alias:'easeOut'}
 const first=easing('standard',tokens)
 expect(first).toBe(easing('alias',tokens))
 tokens.alias='easeIn'
 expect(first(.25)).not.toBe(easing('standard',tokens)(.25))
 expect(sampleEasing('easeOut')).toBe(sampleEasing('easeOut'))
 expect(easing([.3,1,.6,1.5])(.75)).toBeCloseTo(cubicBezier(.3,1,.6,1.5)(.75),10)
 expect(easing({steps:4,direction:'end'})(.33)).toBe(.25)
 expect(()=>easing([2,1,.6,1])).toThrow()
 expect(()=>easing('loop',{loop:'loop'})).toThrow()
 expect(easingTokens({})['motion/easing/enter']).toMatchObject({$type:'cubicBezier'})
})
it('preserves shared segments through extraction and sparse key overrides',()=>{
 const lib:Library={patterns:{custom:{name:'Variation',base:'popIn',tracks:{transform:{frames:{peak:{values:{scale:1.25}}}}}}}}
 const c=compilePattern(lib,'custom')
 expect(c.sample(.65)).toMatchObject({opacity:1,scale:1.25,y:0})
 expect(c.sample(.2).blur).toBeGreaterThan(0)
 const pattern=resolvePattern(lib,'custom')
 regroup(pattern,'transform','y','position')
 expect(()=>regroup(pattern,'position','y','alpha')).toThrow()
 regroup(pattern,'position','y','transform')
 expect(compilePattern({patterns:{test:pattern}},'test').sample(.55)).toEqual(c.sample(.55))
 expect(()=>resolvePattern({patterns:{a:{name:'a',base:'a'}}},'a')).toThrow()
 expect(()=>compilePattern({},'press',{amount:'opacity/4'})).toThrow()
 expect(compilePattern({tokens:{'motion/scale/small':.5}},'press',{amount:'motion/scale/small'}).sample(1).scale).toBe(.5)
})
it('plans compatible concurrent and sequential assignments and refuses local keyframes',()=>{
 const a:Assignment={id:'a',trigger:{source:'pressed',to:true},part:'root',pattern:'press'}
 const b={...a,id:'b',pattern:'release'}
 expect(triggered(a.trigger,'pressed',false,true)).toBe(true)
 expect(()=>timeline({},[a,b])).toThrow()
 expect(()=>timeline({},[{...a,tracks:{}} as Assignment])).toThrow()
 expect(timeline({},[a,{...b,after:'a'}]).duration).toBe(240)
 expect(timeline({},[a,{...b,pattern:'fade'}]).duration).toBe(160)
 const start=performance.now()
 for(let i=0;i<1000;i++)easing([.3,i/1000,.6,1])
 const cold=performance.now()
 const fn=easing([.3,0,.6,1]),named=easing('easeIn'),pattern=compilePattern({},'popIn')
 for(let i=0;i<10000;i++)easing([.3,0,.6,1])
 const cached=performance.now()
 let sum=0
 for(let i=0;i<10000;i++)sum+=fn((i%100)/100)
 const cubic=performance.now()
 for(let i=0;i<10000;i++)sum+=named((i%100)/100)
 const n=performance.now()
 for(let i=0;i<10000;i++)sum+=pattern.sample((i%100)/100).scale!
 expect(sum).toBeGreaterThan(0)
 console.log({cold1000:cold-start,cached10000:cached-cold,cubic10000:cubic-cached,named10000:n-cubic,hybrid10000:performance.now()-n})
})
