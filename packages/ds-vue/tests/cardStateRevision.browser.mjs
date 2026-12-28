import assert from 'node:assert/strict'
import {build} from 'vite'
import {chromium} from 'playwright'
import {initialize,readRegistry,webFiles} from '@alma-tokens/compiler'

const {config}=initialize({revision:49})
const registry=readRegistry(config)
const {intents}=registry.surfaceContracts.cardSurface
const {states}=registry.surfaceContracts.controlSurface
const files=webFiles(registry,{prefix:'alma'},{semantic:true,foundations:true,themes:true})
const {output}=await build({logLevel:'error',build:{write:false,cssCodeSplit:false,rollupOptions:{
 input:'tests/cardStateRevision.fixture.ts',preserveEntrySignatures:'strict',
 output:{format:'iife',name:'Cards',inlineDynamicImports:true}}}})
const browser=await chromium.launch()
try{
 const page=await browser.newPage({reducedMotion:'reduce'})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.setContent('<div id="app"></div>')
 await page.addStyleTag({content:output.find(f=>f.fileName.endsWith('.css')).source})
 await page.addStyleTag({content:files['tokens.css']+'\n'+files['themes.css']+'\n*{transition:none!important;animation:none!important}'})
 await page.addScriptTag({content:output.find(f=>f.type==='chunk').code})
 await page.evaluate(([intents,states])=>window.Cards.mountCards(intents,states),[intents,states])
 for(const mode of ['light','dark']){
   const rows=await page.locator('#'+mode+' .alma-interactive-card').evaluateAll(elements=>elements.map(el=>{
     const {intent,treatment,state}=el.dataset
     const key='--alma-color-cardsurface-'+[intent,treatment,state].join('-')+'-'
     const probe=el.appendChild(document.createElement('span'))
     const expected=part=>{
       if(!getComputedStyle(el).getPropertyValue(key+part))throw Error('Missing '+key+part)
       probe.style.color='var('+key+part+')'
       return getComputedStyle(probe).color
     }
     const style=getComputedStyle(el.querySelector('.alma-interactive-card__surface'))
     const actual=[style.backgroundColor,getComputedStyle(el).color,style.borderTopColor]
     const reference=['bg','fg','border'].map(expected)
     probe.remove()
     return {key,actual,reference,disabled:el.disabled,state}
   }))
   assert.equal(rows.length,intents.length*3*states.length)
   assert.equal(new Set(rows.map(r=>r.key)).size,180)
   for(const row of rows){
     assert.deepEqual(row.actual,row.reference,row.key)
     assert.equal(row.disabled,row.state==='disabled')
   }
   console.log('Core 49',mode,rows.length,'InteractiveCard states match exported channels')
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
