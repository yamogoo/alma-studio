import {build} from 'vite'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {initialize,readRegistry,webFiles} from '@alma-tokens/compiler'

const registry=readRegistry(initialize({revision:51}).config)
const {controlSurface,inputSurface,cardSurface}=registry.surfaceContracts
const files=webFiles(registry,{prefix:'alma'},{semantic:true,foundations:true,themes:true,recipes:true,components:true})
const {output}=await build({logLevel:'error',build:{write:false,cssCodeSplit:false,rollupOptions:{
 input:'tests/surfaceCoverage.fixture.ts',preserveEntrySignatures:'strict',output:{format:'iife',name:'Coverage',inlineDynamicImports:true}}}})
const browser=await chromium.launch()
try{
 const page=await browser.newPage({viewport:{width:1200,height:900},reducedMotion:'reduce'})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.setContent('<div id="app"></div>')
 await page.addStyleTag({content:output.find(f=>f.fileName.endsWith('.css')).source})
 await page.addStyleTag({content:[files['tokens.css'],files['themes.css'],files['components/input.css'],files['components/button.css'],
    '*{transition:none!important;animation:none!important}.cases{display:grid;grid-template-columns:repeat(6,1fr);gap:10px}'].join('\n')})
 await page.addScriptTag({content:output.find(f=>f.type==='chunk').code})
 await page.evaluate(args=>window.Coverage.mount(...args),[controlSurface.intents,inputSurface.intents,cardSurface.intents])
 const host=page.locator('#app [data-theme]').first()
 await page.getByText('Before',{exact:true}).focus()
 await page.keyboard.press('Tab')
 const radio=page.locator('.alma-segmented-control input[type=radio]').first()
 assert.ok(await radio.isChecked())
 assert.ok(await radio.evaluate(node=>node.matches(':focus-visible')))
 await page.keyboard.press('Tab')
 assert.ok(await radio.isChecked())
 for(const mode of registry.axes.appearance.contexts){
   const samples=await host.evaluate(async (host,mode)=>{
     host.dataset.theme=mode
     host.style.background='var(--alma-color-layout-page-bg)'
     await new Promise(r=>requestAnimationFrame(r))
     const ctx=document.createElement('canvas').getContext('2d')
     const rgba=color=>{
       ctx.clearRect(0,0,1,1)
       ctx.fillStyle=color
       ctx.fillRect(0,0,1,1)
       return Array.from(ctx.getImageData(0,0,1,1).data)
     }
     const style=(el,part)=>getComputedStyle(el,part)
     const inspect=el=>{
       const s=style(el)
       return {tag:el.tagName,classes:el.className,state:el.dataset.state,fill:rgba(s.backgroundColor),ink:rgba(s.color),
         border:rgba(s.borderTopColor),width:s.borderTopWidth,outline:s.outline,shadow:s.boxShadow,opacity:s.opacity}
     }
     const controls=Array.from(host.querySelectorAll('input,textarea,.alma-input,.alma-input-stepper__button,.alma-select__trigger,.alma-link,.alma-segmented-control__item'),
       el=>({...inspect(el),invalid:el.getAttribute('aria-invalid'),placeholder:el.placeholder?[style(el,'::placeholder').color,style(el,'::placeholder').opacity]:null}))
     const cards=Array.from(host.querySelectorAll('.cases .alma-interactive-card'),el=>{
       const title=el.querySelector('.alma-card-title'),description=el.querySelector('.alma-card-description')
       const key='--alma-color-cardsurface-'+el.dataset.intent+'-'+el.dataset.treatment+'-'+el.dataset.state+'-'
       const channel=id=>{
         const prop=style(el).getPropertyValue(key+id)
         if(!prop)throw Error('Missing '+key+id)
         return rgba(prop)
       }
       const face=el.querySelector('.alma-interactive-card__surface')
       return {...inspect(face),outline:style(el).outline,state:el.dataset.state,key,primary:rgba(style(title).color),low:rgba(style(description).color),
         primaryToken:channel('fg'),lowToken:channel('fg-low'),fillToken:channel('bg')}
     })
     const planes=Object.fromEntries(['page','canvas','view-primary'].map(name=>{
       const token=style(host).getPropertyValue('--alma-color-layout-'+name+'-bg')
       if(!token)throw Error('Unresolved layout plane '+name)
       return [name,rgba(token)]
     }))
     // Page can be translucent, especially in Frost. Paint it over the
     // active Canvas, then use the same stack for the contrast sample.
     const canvas=style(host).getPropertyValue('--alma-color-layout-canvas-bg')
     host.parentElement.style.backgroundColor=canvas
     const page=style(host).backgroundColor
     ctx.clearRect(0,0,1,1)
     for(const color of [canvas,page]){
       ctx.fillStyle=color
       ctx.fillRect(0,0,1,1)
     }
     const backdrop=Array.from(ctx.getImageData(0,0,1,1).data)
     return {mode,planes,page:rgba(page),controls,cards,backdrop}
   },mode)
   const section=host.locator('.feedback-fields')
   const fields=section.locator('.alma-input')
   assert.equal(await fields.count(),7)
   const marks=await fields.evaluateAll(nodes=>nodes.map(el=>({
     status:el.dataset.validation,invalid:el.querySelector('input').getAttribute('aria-invalid'),
     boundary:getComputedStyle(el).borderTopColor,
   })))
   for(const [index,mark] of marks.entries()){
     assert.equal(mark.status,'info')
     assert.notEqual(mark.invalid,'true')
     if(index!==1)assert.equal(mark.boundary,marks[0].boundary)
   }
   const before=section.getByRole('button',{name:'Before fields'})
   await before.focus()
   await page.keyboard.press('Tab')
   const readonly=fields.first().locator('input')
   assert.ok(await readonly.evaluate(el=>el.readOnly&&el.matches(':focus-visible')))
   await page.keyboard.type('wrong')
   assert.equal(await readonly.inputValue(),'Read only')
   const ring=await fields.first().evaluate(el=>{
     const style=getComputedStyle(el)
     return {outline:style.outlineStyle,width:parseFloat(style.outlineWidth),color:style.outlineColor,border:style.borderTopColor}
   })
   assert.equal(ring.outline,'solid')
   assert.ok(ring.width>0)
   assert.notEqual(ring.color,ring.border)
   await page.keyboard.press('Tab')
   assert.ok(await fields.nth(2).locator('input').evaluate(el=>el.matches(':focus-visible')))
   console.log('FIELD FOCUS',mode,ring)
   await before.focus()
   await page.evaluate(()=>scrollTo(0,0))
   assert.deepEqual(samples.page,samples.planes.page)
   assert.equal(samples.backdrop[3],255)
   const stepper=await host.locator('.steppers .alma-input').evaluateAll(fields=>fields.map(field=>({
     status:field.dataset.validation,
     buttons:[...field.querySelectorAll('button')].map(button=>{
       const css=getComputedStyle(button)
       return {binding:button.dataset.buttonBinding,treatment:button.dataset.buttonTreatment,
         intent:button.dataset.buttonIntent,ink:css.color,fill:css.backgroundColor,edge:css.borderTopColor}
     })
   })))
   assert.deepEqual(stepper.map(row=>row.status),['none','invalid','warning','success','info'])
   assert.equal(stepper[0].buttons.length,2)
   for(const row of stepper){
     assert.deepEqual(row.buttons,stepper[0].buttons)
     for(const button of row.buttons){
       assert.equal(button.binding,'trigger')
       assert.equal(button.treatment,'solid')
       assert.equal(button.intent,undefined)
     }
   }
   console.log('STEPPERS',mode,JSON.stringify(stepper[0].buttons))
   assert.equal(samples.cards.length,162)
   assert.ok(samples.controls.some(row=>row.tag==='TEXTAREA'))
   assert.ok(samples.controls.some(row=>row.classes.includes('input-stepper')))
   assert.ok(samples.controls.some(row=>row.classes.includes('select__trigger')))
   assert.ok(samples.cards.some(row=>String(row.primary)!==String(row.low)))
   // Sample the flat area to the right of the title on the actual page.
   // Include all rows, even below the viewport, without changing focus.
   const png=await page.screenshot({fullPage:true,animations:'disabled',path:process.env.SHOTS?process.env.SHOTS+'/all-'+mode+'.png':undefined})
   const pixels=await page.evaluate(async data=>{
     const img=new Image()
     img.src='data:image/png;base64,'+data
     await img.decode()
     const canvas=document.createElement('canvas')
     canvas.width=img.width
     canvas.height=img.height
     const ctx=canvas.getContext('2d')
     ctx.drawImage(img,0,0)
     return Array.from(document.querySelectorAll('.cases .alma-interactive-card__surface'),el=>{
       const rect=el.getBoundingClientRect()
       return Array.from(ctx.getImageData(Math.floor(scrollX+rect.x+rect.width*.72),Math.floor(scrollY+rect.y+rect.height*.5),1,1).data)
     })
   },png.toString('base64'))
   samples.cards.forEach((row,i)=>{row.pixel=pixels[i]})
   console.log('SAMPLES',JSON.stringify(samples))
   for(const row of samples.cards){
     assert.deepEqual(row.primary,row.primaryToken,row.key+'fg')
     assert.deepEqual(row.low,row.lowToken,row.key+'fg-low')
     assert.deepEqual(row.fill,row.fillToken,row.key+'bg')
   }
   if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/consumers-'+mode+'.png'})
 }
 assert.deepEqual(errors,[])
} finally {await browser.close()}
