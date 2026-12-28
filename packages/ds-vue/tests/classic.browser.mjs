import assert from 'node:assert/strict'
import {build} from 'vite'
import {chromium} from 'playwright'
import {initialize,readRegistry,webFiles} from '@alma-tokens/compiler'

const {output}=await build({logLevel:'error',build:{write:false,cssCodeSplit:false,rollupOptions:{
 input:'tests/classic.fixture.ts',preserveEntrySignatures:'strict',output:{format:'iife',name:'Classic',inlineDynamicImports:true}}}})
for(const revision of [50,51]){
 console.log('Classic revision',revision)
const {config}=initialize({revision})
const input=config.themes.revision.input
const statuses=['error','warning','success','info']
const local={light:'accent/800',dark:'accent/100'}
input.assignments={inverse:{solid:Object.fromEntries(statuses.map(status=>[status,{
 fill:{source:'shared'},value:{source:'local',local:{default:local}},
 boundary:{source:'shared',overrides:{hover:{light:'danger/800',dark:'danger/300'}}}
}]))}}
// Shell reference fixture only. The generic preset remains independent.
input.intents={debug:'info',warning:'warning',error:'danger',success:'success'}
const shared={source:'shared'}
for(const intent of Object.keys(input.intents)){
 const solid={},outline={}
 for(const status of statuses){
   const role=status==='error'?'danger':status
   const row=(light,dark)=>({source:'local',local:{default:{light:role+'/'+light,dark:role+'/'+dark}}})
   const fill=row(200,800)
   fill.local.default.opacityRef='opacity/80'
   fill.shifts={hover:1,pressed:0}
   solid[status]={fill,value:row(800,100),boundary:status==='error'?{source:'fill'}:row(600,400),message:row(700,300)}
   const link=status==='info'?{source:'off'}:shared
   outline[status]={fill:link,value:link,boundary:link,message:link}
 }
 input.assignments[intent]={solid,outline}
}
const registry=readRegistry(config)
assert.equal(registry.tokens.filter(t=>t.metadata.owner==='feedback').length,28)
const {controlSurface,inputSurface,cardSurface}=registry.surfaceContracts
const files=webFiles(registry,{prefix:'alma'},{semantic:true,foundations:true,themes:true,recipes:true,components:true})
const browser=await chromium.launch()
try{
 const page=await browser.newPage({reducedMotion:'reduce'})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.setContent('<div id="app"></div>')
 await page.addStyleTag({content:output.find(f=>f.fileName.endsWith('.css')).source})
 await page.addStyleTag({content:[files['tokens.css'],files['themes.css'],files['components/input.css'],'*{transition:none!important;animation:none!important}'].join('\n')})
 await page.addScriptTag({content:output.find(f=>f.type==='chunk').code})
 await page.evaluate(args=>window.Classic.mount(...args),[controlSurface.intents,inputSurface.intents,cardSurface.intents,revision])
 const field=(intent,treatment,status)=>page.locator('.alma-input[data-intent="'+intent+'"][data-treatment="'+treatment+'"][data-validation="'+status+'"]')
 const paint=el=>{
   const text=el.querySelector('input')
   const root=getComputedStyle(el),placeholder=getComputedStyle(text,'::placeholder')
   return {fill:root.backgroundColor,border:root.borderColor,text:getComputedStyle(text).color,
     message:getComputedStyle(el.querySelector('.alma-input__message')??el).color,
     placeholder:placeholder.color,opacity:placeholder.opacity,invalid:text.getAttribute('aria-invalid')}
 }
 for(const intent of ['neutral','inverse'])for(const status of statuses){
   const raw=status==='error'?'invalid':status
   const treatment=intent==='neutral'?'outline':'solid'
   const base=await field(intent,treatment,'none').evaluate(paint)
   const active=field(intent,treatment,raw)
   const result=await active.evaluate(paint)
   console.log(intent,status,base,result)
   assert.equal(result.invalid,status==='error'?'true':null)
   assert.equal(result.placeholder,base.placeholder)
   assert.equal(result.opacity,'1')
   assert.notEqual(result.border,base.border)
   if(intent==='neutral'){
     assert.equal(result.text,base.text)
     assert.equal(result.fill,base.fill)
   }else{
     assert.notEqual(result.fill,base.fill)
     assert.notEqual(result.text,base.text)
   }
   await active.locator('input').fill('Text')
   assert.equal((await active.evaluate(paint)).text,result.text)
 }
 for(const intent of Object.keys(input.intents)){
   for(const status of statuses){
     const raw=status==='error'?'invalid':status
     for(const treatment of ['solid','outline']){
       const el=field(intent,treatment,raw)
       const base=await field(intent,treatment,'none').evaluate(paint)
       const active=await el.evaluate(paint)
       assert.equal(active.invalid,status==='error'?'true':null)
       assert.equal(base.invalid,null)
       assert.equal(active.placeholder,base.placeholder)
       if(status==='info'&&treatment==='outline')assert.deepEqual(active,base)
       if(treatment==='solid'&&status==='error'){
         assert.equal(active.fill,active.border)
         assert.ok(parseFloat(await el.evaluate(node=>getComputedStyle(node).borderTopWidth))>0)

         const sample=async phase=>{
          const buf=await el.screenshot()
          const pixels=await page.evaluate(async base64=>{
           const img=new Image()
           img.src='data:image/png;base64,'+base64
           await img.decode()
           const canvas=document.createElement('canvas')
           canvas.width=img.width;canvas.height=img.height
           const ctx=canvas.getContext('2d')
           ctx.drawImage(img,0,0)
           const sample=y=>Array.from(ctx.getImageData(img.width>>1,y,1,1).data)
           return [sample(0),sample(4)]
          },buf.toString('base64'))
          assert.deepEqual(pixels[0],pixels[1],intent+' '+phase)
          console.log('EDGE',JSON.stringify({intent,phase,pixels}))
         }
         await sample('default')
         await el.hover()
         const hover=await el.evaluate(paint)
         assert.notEqual(hover.fill,active.fill)
         assert.equal(hover.fill,hover.border)
         await sample('hover')
         await page.mouse.down()
         const pressed=await el.evaluate(paint)
         assert.equal(pressed.fill,active.fill)
         assert.equal(pressed.fill,pressed.border)
         await sample('pressed')
         await page.mouse.up()
         await page.mouse.move(0,0)
         await el.locator('input').blur()
       }
       console.log(intent,status,treatment,JSON.stringify(active))
     }
   }
 }
 assert.equal(await page.getByLabel('Readonly',{exact:true}).isEditable(),false)
 const search=page.locator('.alma-search-input')
 assert.equal(await search.getAttribute('data-treatment'),'outline')
 assert.equal((await search.evaluate(paint)).border,(await field('neutral','outline','invalid').evaluate(paint)).border)
 const disabled=page.locator('.alma-input[data-disabled]')
 assert.equal(await disabled.getAttribute('data-validation'),'invalid')
 assert.ok(await disabled.locator('input').isDisabled())
 const cards=await page.locator('.alma-interactive-card').evaluateAll(rows=>rows.map(el=>[el.dataset.intent,getComputedStyle(el.querySelector('.alma-card-title')).color,getComputedStyle(el.querySelector('.alma-card-description')).color]))
 console.log(cards)
 assert.equal(cards.length,cardSurface.intents.length)
 assert.ok(cards.some(([,title,description])=>title!==description))
 assert.deepEqual(errors,[])
}finally{await browser.close()}
}
