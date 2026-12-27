import assert from 'node:assert/strict'
import {build} from 'vite'
import {chromium} from 'playwright'
const result=await build({logLevel:'error',build:{write:false,lib:{entry:'src/composables/proceduralRenderer.ts',formats:['iife'],name:'AlmaRenderer'}}})
const {output}=Array.isArray(result)?result[0]:result
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:1024,height:900}})
 await page.addScriptTag({content:output.find(f=>f.type==='chunk').code})
 const {procedure,systemProcedures}=await import('@alma-tokens/tokens/procedural')
 const effects=Object.values(systemProcedures).map(p=>procedure({...p.procedure,playback:'static'}))
 const client=await page.context().newCDPSession(page)
 await client.send('Performance.enable')
 const cpu=async()=>(await client.send('Performance.getMetrics')).metrics.find(m=>m.name==='TaskDuration').value
 const first=await page.evaluate(async effects=>{
   const errors=[],counters=window.counts={draws:0,contexts:0,links:0,frames:0}
   const gl=WebGL2RenderingContext.prototype
   for(const [method,key] of [['drawArrays','draws'],['linkProgram','links']]){
     const prev=gl[method]
     gl[method]=function(...args){counters[key]++;return prev.apply(this,args)}
   }
   const original=HTMLCanvasElement.prototype.getContext
   HTMLCanvasElement.prototype.getContext=function(...args){
     if(args[0]==='webgl2')counters.contexts++
     return original.apply(this,args)
   }
   const frame=window.requestAnimationFrame.bind(window)
   window.requestAnimationFrame=f=>frame(t=>{counters.frames++;f(t)})
   window.framesFor=async n=>{while(n--)await new Promise(frame)}
   window.create=()=>{
     const host=document.createElement('div')
     host.style.cssText='display:inline-block;width:64px;height:48px'
     document.body.append(host)
     const renderer=AlmaRenderer.mountProcedure(host,undefined,(type,reason)=>{
       if(type==='standard'||reason)errors.push(reason)
     })
     return {host,set:(p)=>renderer.set(p,{quality:'medium',resolution:1,paused:false,frame:0}),dispose(){renderer.destroy();host.remove()}}
   }
   const layer=create(),images=new Set()
   for(const effect of effects){
     layer.set(effect)
     await framesFor(4)
     if(errors.length)break
     const canvas=layer.host.firstChild
     images.add(canvas.toDataURL())
     const before=counters.draws
     await framesFor(2)
     if(before!==counters.draws)errors.push('static redraw')
   }
   layer.dispose()
   return {errors,unique:images.size,...counters}
 },effects)
 console.log(first)
 assert.deepEqual(first.errors,[])
 assert.equal(first.unique,34)
 assert.equal(first.contexts,1)
 assert.equal(first.links,1)
 for(const playback of ['static','animated','interactive'])for(const count of [1,10,50,100]){
   const start=await cpu()
   const stats=await page.evaluate(async({count,effect})=>{
     const before={...counts},items=Array.from({length:count},create)
     const start=performance.now()
     items.forEach(item=>item.set(effect))
     await framesFor(5)
     if(effect.playback==='interactive')document.body.dispatchEvent(new PointerEvent('pointermove',{clientX:48,clientY:24}))
     await framesFor(12)
     const elapsed=performance.now()-start
     items.forEach(item=>item.dispose())
     const draws=counts.draws
     await framesFor(3)
     return {elapsed,fps:17000/elapsed,...Object.fromEntries(Object.keys(counts).map(k=>[k,counts[k]-before[k]])),leaks:counts.draws-draws}
   },{count,effect:{...effects[9],playback}})
   console.log(JSON.stringify({playback,count,cpuMs:1000*(await cpu()-start),...stats}))
   assert.equal(stats.leaks,0)
   assert.equal(stats.contexts,1)
   assert.equal(stats.links,1)
   assert.ok(stats.draws>=count)
 }
}finally{await browser.close()}
