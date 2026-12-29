import {build} from 'vite'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {initialize,readRegistry,webFiles} from '@alma-tokens/compiler'
import {writeFileSync} from 'node:fs'

const registry=readRegistry(initialize({revision:51}).config)
const {controlSurface,inputSurface,cardSurface}=registry.surfaceContracts
const files=webFiles(registry,{prefix:'alma'},{semantic:true,foundations:true,themes:true,recipes:true,components:true})
const {output}=await build({logLevel:'error',build:{write:false,cssCodeSplit:false,rollupOptions:{
 input:'tests/nestedControls.fixture.ts',preserveEntrySignatures:'strict',output:{format:'iife',name:'Nested',inlineDynamicImports:true}}}})
const browser=await chromium.launch()
const results=[]
try{
 const page=await browser.newPage({viewport:{width:960,height:680},reducedMotion:'reduce'})
 const errors=[]
 page.setDefaultTimeout(7500)
 page.on('pageerror',e=>errors.push(e.message))
 await page.setContent('<div id="app"></div>')
 await page.addStyleTag({content:output.find(f=>f.fileName.endsWith('.css')).source})
 await page.addStyleTag({content:[files['tokens.css'],files['themes.css'],files['components/button.css'],
   '*{transition:none!important;animation:none!important}[data-case]{padding:16px}'].join('\n')})
 await page.addScriptTag({content:output.find(f=>f.type==='chunk').code})
 await page.evaluate(args=>window.Nested.mount(...args),[controlSurface.intents,inputSurface.intents,cardSurface.intents])
 const host=page.locator('#app [data-theme]').first()
 const cases=host.locator('[data-case]')
 assert.equal(await cases.count(),9)
 const paint=el=>el.evaluate(n=>{
   const style=getComputedStyle(n)
   return [style.backgroundColor,style.color,style.borderTopColor]
 })
 for(const mode of registry.axes.appearance.contexts){
   await host.evaluate((node,mode)=>{
     node.dataset.theme=mode
     node.style.background='var(--alma-color-layout-page-bg)'
     node.parentElement.style.background=getComputedStyle(node).getPropertyValue('--alma-color-layout-canvas-bg')
   },mode)
   for(const section of await cases.all()){
     const context=await section.getAttribute('data-case')
     const panel=section.locator('[data-region=Panel]')
     const row=section.locator('[data-list-row]')
     const menu=row.getByRole('button',{name:'Settings'})
     const slider=row.getByRole('slider')
     const toggle=row.getByRole('switch')
     const save=row.getByRole('button',{name:'Save',exact:true})
     const thumb=row.locator('.alma-switch__control')
     await section.getByText('Before',{exact:true}).focus()
     await page.mouse.move(1,1)
     const initial=await Promise.all([panel,row,menu,save].map(paint))
     const cues=[]
     await section.scrollIntoViewIfNeeded()
     const capture=async name=>{
       if(process.env.SHOTS)await section.screenshot({path:process.env.SHOTS+'/'+mode+'-'+context+'-'+name+'.png'})
     }
     await capture('initial')
     for(const [name,control] of [['menu',menu],['slider',slider],['switch',toggle],['button',save]]){
       await page.keyboard.press('Tab')
       assert.ok(await control.evaluate(n=>n.matches(':focus-visible')),mode+' '+context+' '+name)
       const target=name==='switch'?thumb:control
       const cue=await target.evaluate(async n=>{
         await new Promise(resolve=>requestAnimationFrame(resolve))
         const s=getComputedStyle(n)
         return {width:s.outlineWidth,style:s.outlineStyle,color:s.outlineColor,offset:s.outlineOffset,shadow:s.boxShadow}
       })
       const bounds=await section.boundingBox()
       const {x,y,width,height}=await target.boundingBox()
       assert.ok(y>=bounds.y&&y+height<=bounds.y+bounds.height)
       cues.push({name,...cue,rect:[x-bounds.x,y-bounds.y,width,height]})
       await capture(name)
       if(name==='slider'){
         const value=Number(await slider.inputValue())
         await page.keyboard.press('ArrowRight')
         assert.equal(Number(await slider.inputValue()),value+1)
         await page.keyboard.press('ArrowLeft')
         assert.equal(Number(await slider.inputValue()),value)
       }
       if(name==='switch'){
         const checked=await toggle.isChecked()
         for(const expected of [!checked,checked]){
           await page.keyboard.press('Space')
           await page.waitForFunction(([context,expected])=>document.querySelector('[data-case="'+context+'"] [role=switch]').checked===expected,[context,expected])
         }
       }
       assert.deepEqual(await Promise.all([panel,row].map(paint)),initial.slice(0,2))
     }
     assert.deepEqual(await paint(menu),initial[2])
     results.push({mode,context,initial,cues})
     assert.ok(cues.every(c=>c.style==='solid'&&parseFloat(c.width)>0),mode+' '+context+' missing outline')
     assert.equal(new Set(cues.map(c=>c.color)).size,1,mode+' '+context+' shared focus color')
   }
   console.log(mode,results.filter(item=>item.mode===mode).length,'Panel and Item combinations')
 }
 assert.deepEqual(errors,[])
 assert.equal(results.length,36)
 console.log('Keyboard paint samples',JSON.stringify(results[0]))
}finally{
 if(process.env.SHOTS)writeFileSync(process.env.SHOTS+'/nested.json',JSON.stringify(results,null,2))
 await browser.close()
}
