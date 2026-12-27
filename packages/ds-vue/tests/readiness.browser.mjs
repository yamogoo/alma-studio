import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {build} from 'vite'
import {chromium} from 'playwright'

// Use the axe engine installed with the Storybook accessibility addon.
const require=createRequire(import.meta.url)
const axe=createRequire(require.resolve('@storybook/addon-a11y')).resolve('axe-core/axe.min.js')
const {output}=await build({logLevel:'error',build:{write:false,cssCodeSplit:false,rollupOptions:{
 input:'tests/readiness.fixture.ts',output:{format:'iife',inlineDynamicImports:true}
}}})
const browser=await chromium.launch()
const violations=[]
try{
 const page=await browser.newPage({viewport:{width:880,height:720},reducedMotion:'reduce',hasTouch:true})
 const errors=[]
 page.on('pageerror',error=>errors.push(error.message))
 await page.setContent('<!doctype html><html lang="en"><title>Reference workspaces</title><body><div id="app"></div></body></html>')
 await page.addStyleTag({content:output.find(row=>row.fileName.endsWith('.css')).source})
 await page.addScriptTag({content:output.find(row=>row.type==='chunk').code})
 await page.addScriptTag({path:axe})
 const trigger=page.getByRole('button',{name:'Open account'})
 const dialog=page.getByRole('dialog',{name:'Sign in'})
 const search=page.getByRole('textbox',{name:'Find file'})
 async function scan(scene){
  const result=await page.evaluate(async()=>{
   const {violations,incomplete,passes}=await window.axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}})
   return {checks:passes.length,review:incomplete.map(v=>v.id),violations:violations.map(v=>[v.id,v.nodes.map(n=>[n.target,n.failureSummary])])}
  })
  console.log(JSON.stringify({scene,...result}))
  violations.push(...result.violations)
 }
 await search.focus()
 for(const mode of ['light','dark']){
  await page.evaluate(mode=>document.documentElement.dataset.theme=mode,mode)
  assert.equal(await search.evaluate(el=>el===document.activeElement),true)
  await scan(mode)
 }
 await trigger.focus()
 await page.keyboard.press('Enter')
 await dialog.waitFor()
 await page.getByRole('textbox',{name:'Email'}).waitFor()
 await page.waitForFunction(()=>document.activeElement?.closest('[role=dialog]'))
 await scan('dialog')
 await page.keyboard.press('Escape')
 await dialog.waitFor({state:'hidden'})
 await page.waitForFunction(()=>document.activeElement?.textContent.trim()==='Open account')
 await page.setViewportSize({width:320,height:680})
 await page.evaluate(()=>document.documentElement.dataset.theme='light')
 await page.emulateMedia({forcedColors:'active',reducedMotion:'reduce'})
 await trigger.tap()
 await dialog.waitFor()
 await page.keyboard.press('Escape')
 await dialog.waitFor({state:'hidden'})
 const stop=page.getByRole('button',{name:'Stop'})
 const bounds=await stop.boundingBox()
 assert.ok(bounds.width>=24&&bounds.height>=24)
 await scan('forced colors 320px')
 assert.deepEqual(errors,[])
 assert.deepEqual(violations,[])
}finally{await browser.close()}
