import assert from 'node:assert/strict'
import {build} from 'vite'
import {chromium} from 'playwright'
import {initialize,readRegistry,webFiles} from '@alma-tokens/compiler'

const {config}=initialize({revision:51})
const registry=readRegistry(config)
const styles=registry=>webFiles(registry,{prefix:'alma'},{semantic:true,foundations:true,themes:true,recipes:true,components:true})
const files=styles(registry)
const {output}=await build({logLevel:'error',build:{write:false,cssCodeSplit:false,rollupOptions:{
 input:'tests/surfaceSelection.fixture.ts',preserveEntrySignatures:'strict',output:{format:'iife',name:'SelectionFixture',inlineDynamicImports:true}}}})
const browser=await chromium.launch()
try {
 const page=await browser.newPage({reducedMotion:'reduce'})
 const errors=[]
 page.on('pageerror',error=>errors.push(error.message))
 await page.setContent('<div id="app"></div>')
 await page.addStyleTag({content:output.find(f=>f.fileName.endsWith('.css')).source})
 const css=files=>[files['tokens.css'],files['themes.css'],files['components/button.css'],'*{transition:none!important;animation:none!important}'].join('\n')
 const sheet=await page.addStyleTag({content:css(files)})
 await page.addScriptTag({content:output.find(f=>f.type==='chunk').code})
 await page.evaluate(intents=>window.SelectionFixture.mount(intents),registry.surfaceContracts.controlSurface.intents)
 const button=i=>page.locator('.alma-button').nth(i)
 const sample=i=>button(i).evaluate(el=>{
   const style=getComputedStyle(el)
   const swatch=el.ownerDocument.createElement('span')
   swatch.style.background='var(--alma-color-controlsurface-neutral-solid-selected-bg)'
   el.append(swatch)
   const selected=getComputedStyle(swatch).backgroundColor
   swatch.remove()
   return {fill:style.backgroundColor,selected,outline:style.outline,shadow:style.boxShadow,focus:el.matches(':focus-visible'),
      pressed:el.getAttribute('aria-pressed'),checked:el.getAttribute('aria-checked'),ariaSelected:el.getAttribute('aria-selected')}
 })
 const before=await Promise.all([0,1,2,3].map(sample))
 assert.deepEqual(before.map(row=>row.pressed),[null,'false','true',null])
 for(const i of [0,1,2]){
   await page.keyboard.press('Tab')
   const current=await sample(i)
   console.log(i,before[i],current)
   assert.equal(current.focus,true)
   assert.equal(current.pressed,before[i].pressed)
   assert.equal(current.ariaSelected,null)
   assert.equal(current.checked,null)
   assert.notEqual(current.selected,'rgba(0, 0, 0, 0)')
   assert.equal(current.fill,current.selected)
   assert.ok(current.outline!==before[i].outline||current.shadow!==before[i].shadow)
   if(i)assert.deepEqual(await sample(i-1),before[i-1])
 }
 await page.keyboard.press('Tab')
 assert.deepEqual(await sample(2),before[2])
 assert.deepEqual(await sample(3),before[3])
 await page.keyboard.press('Shift+Tab')
 const id='theme/default/archetypes/controlSurface/intent/neutral/treatment/solid/state/selected/background'
 config.themes.revision.relative={[id]:{light:{mode:'manual',ref:'accent/600'}}}
 await sheet.evaluate((node,css)=>{node.textContent=css},css(styles(readRegistry(config))))
 const next=await sample(2)
 assert.notEqual(next.selected,before[2].selected)
 assert.equal(next.fill,next.selected)
 assert.deepEqual(errors,[])
} finally {await browser.close()}
